// Fuentes en vivo del Plan Predictivo. Cada fuente es independiente: si una falla, se registra y se
// conserva lo último que se obtuvo. Las señales curadas con fuente y fecha siguen disponibles.
import { all, clean, q } from './http.mjs';

const MESES = { Ene: 1, Feb: 2, Mar: 3, Abr: 4, May: 5, Jun: 6, Jul: 7, Ago: 8, Set: 9, Sep: 9, Oct: 10, Nov: 11, Dic: 12 };
const iso = (seconds) => new Date((seconds - 18000) * 1000).toISOString().slice(0, 10);

async function getJson(fetcher, url) {
  const response = await fetcher(url, { signal: AbortSignal.timeout(7000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const upsertSeries = (db, series, day, value, source) => q(db, `INSERT INTO market_series(series,day,value,source,live) VALUES(?,?,?,?,1)
  ON CONFLICT(series,day) DO UPDATE SET value=excluded.value,source=excluded.source,live=1`, series, day, value, source);

function upsertSignal(db, signal, now) {
  return q(db, `INSERT INTO market_signals(id,kind,scope,title,summary,source,url,published_on,fetched_at,probability,impact,affects,action,live,active)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,1)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title,summary=excluded.summary,published_on=excluded.published_on,
    fetched_at=excluded.fetched_at,probability=excluded.probability,impact=excluded.impact`,
  signal.id, signal.kind, signal.scope, signal.title, signal.summary, signal.source, signal.url, signal.day, now,
  signal.probability, signal.impact, signal.affects || '', signal.action);
}

export const SOURCES = {
  bcrp: {
    name: 'BCRP: tipo de cambio',
    async run(db, fetcher, now) {
      const url = `https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04638PD/json/${iso(now - 20 * 86400)}/${iso(now)}`;
      const data = await getJson(fetcher, url);
      const writes = [];
      for (const period of data.periods || []) {
        const [d, m, y] = String(period.name).split('.');
        const value = Number(period.values?.[0]);
        if (!MESES[m] || !Number.isFinite(value)) continue;
        writes.push(upsertSeries(db, 'tipo_cambio', `20${y}-${String(MESES[m]).padStart(2, '0')}-${d.padStart(2, '0')}`, value, 'BCRP (en vivo)'));
      }
      if (!writes.length) throw new Error('Sin datos');
      await db.batch(writes);
      return `${writes.length} días`;
    },
  },
  clima: {
    name: 'Open-Meteo: lluvia y temperatura del mar',
    async run(db, fetcher, now) {
      const rain = async (lat, lon) => {
        const data = await getJson(fetcher, `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_sum&timezone=America%2FLima`);
        return (data.daily?.precipitation_sum || []).reduce((a, b) => a + (Number(b) || 0), 0);
      };
      const [piura, lima] = await Promise.all([rain(-5.19, -80.63), rain(-12.05, -77.04)]);
      const marine = await getJson(fetcher, 'https://marine-api.open-meteo.com/v1/marine?latitude=-6&longitude=-81.5&hourly=sea_surface_temperature&forecast_days=3');
      const temps = (marine.hourly?.sea_surface_temperature || []).map(Number).filter(Number.isFinite);
      const writes = [
        upsertSeries(db, 'lluvia_piura', iso(now), Math.round(piura * 10) / 10, 'Open-Meteo (en vivo)'),
        upsertSeries(db, 'lluvia_lima', iso(now), Math.round(lima * 10) / 10, 'Open-Meteo (en vivo)'),
      ];
      if (temps.length) writes.push(upsertSeries(db, 'mar_nino', iso(now), Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10, 'Open-Meteo Marine (en vivo)'));
      if (piura >= 20) {
        writes.push(upsertSignal(db, { id: 'vivo-lluvia-piura', kind: 'clima', scope: 'nacional', day: iso(now), probability: piura >= 60 ? 5 : 4, impact: 4,
          title: `Lluvia intensa prevista en Piura: ${Math.round(piura)} mm en 7 días`, summary: 'Puede afectar rutas y despachos desde el norte.',
          source: 'Open-Meteo', url: 'https://open-meteo.com/', affects: '2:0.1', action: 'Confirma fechas con tus proveedores y adelanta lo crítico.' }, now));
      }
      await db.batch(writes);
      return `Piura ${Math.round(piura)} mm, Lima ${Math.round(lima)} mm`;
    },
  },
  noticias: {
    name: 'GDELT: noticias de bloqueos y paros',
    async run(db, fetcher, now) {
      const query = encodeURIComponent('(paro OR bloqueo OR huelga) (transporte OR carretera) sourcecountry:PE');
      const data = await getJson(fetcher, `https://api.gdeltproject.org/api/v2/doc/doc?query=${query}&mode=artlist&maxrecords=8&timespan=7d&format=json`);
      const articles = (data.articles || []).filter((a) => a.url && a.title).slice(0, 5);
      const writes = articles.map((a, i) => upsertSignal(db, {
        id: `vivo-noticia-${i}`, kind: 'transporte', scope: 'nacional', day: `${a.seendate?.slice(0, 4)}-${a.seendate?.slice(4, 6)}-${a.seendate?.slice(6, 8)}`,
        probability: 3, impact: 3, title: clean(a.title, 180), summary: 'Noticia reciente sobre transporte. Revísala antes de programar entregas.',
        source: clean(a.domain, 80) || 'GDELT', url: clean(a.url, 400), affects: '', action: 'Verifica si afecta la ruta de tu proveedor.',
      }, now));
      if (writes.length) await db.batch(writes);
      return `${writes.length} noticias`;
    },
  },
};

export async function sourceStatus(db) {
  const rows = await all(q(db, 'SELECT * FROM market_refresh'));
  return Object.entries(SOURCES).map(([id, s]) => {
    const row = rows.find((r) => r.source === id);
    return { id, name: s.name, ok: row ? !!row.ok : null, detail: row?.detail ?? 'Todavía no se consultó', at: row?.at ?? null, last_ok: row?.last_ok ?? null };
  });
}

export async function refreshMarket(db, now, { force = false, fetcher = fetch } = {}) {
  const rows = await all(q(db, 'SELECT source,at FROM market_refresh'));
  const results = await Promise.all(Object.entries(SOURCES).map(async ([id, source]) => {
    const previous = rows.find((r) => r.source === id);
    if (!force && previous && now - previous.at < 6 * 3600) return { id, skipped: true };
    try {
      const detail = await source.run(db, fetcher, now);
      await q(db, `INSERT INTO market_refresh(source,ok,detail,at,last_ok) VALUES(?,1,?,?,?)
        ON CONFLICT(source) DO UPDATE SET ok=1,detail=excluded.detail,at=excluded.at,last_ok=excluded.last_ok`, id, detail, now, now).run();
      return { id, ok: true, detail };
    } catch (error) {
      console.warn(`Fuente ${id} sin respuesta: ${String(error.message)}`);
      const detail = 'Sin conexión con la fuente en este momento. Se mantienen los últimos datos guardados.';
      await q(db, `INSERT INTO market_refresh(source,ok,detail,at) VALUES(?,0,?,?)
        ON CONFLICT(source) DO UPDATE SET ok=0,detail=excluded.detail,at=excluded.at`, id, detail, now).run();
      return { id, ok: false, detail };
    }
  }));
  return results;
}
