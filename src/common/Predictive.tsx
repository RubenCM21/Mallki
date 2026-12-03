// Plan Predictivo: negocio, precios, mercado nacional y mundial, riesgos y plan de acción.
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, CloudRain, Cpu, ExternalLink, Factory, Gavel, Globe2, Landmark, MapPin, Radio, ShoppingBasket, Truck, Users, WifiOff, type LucideIcon } from 'lucide-react';
import type { Forecast, PredictiveBase, Recommendation, Serie, Signal, Source } from '../types';
import { Anillo, Badge, Card, Chips, Meter, Nota, Seccion, Tabs, cx, type Tono } from '../ui/kit';
import { COLOR_SERIE, LineChart, Sparkline } from '../ui/charts';
import { fecha, fechaHora, hace, pct, plural, soles } from '../ui/format';

export const TIPO_SENAL: Record<string, { texto: string; icono: LucideIcon }> = {
  clima: { texto: 'Clima y ambiente', icono: CloudRain }, economia: { texto: 'Economía', icono: Banknote }, mercado: { texto: 'Mercado', icono: ShoppingBasket },
  transporte: { texto: 'Transporte', icono: Truck }, politica: { texto: 'Política', icono: Landmark }, regulacion: { texto: 'Regulación', icono: Gavel },
  consumo: { texto: 'Consumo y clientes', icono: Users }, tecnologia: { texto: 'Tecnología', icono: Cpu }, sector: { texto: 'Sector gastronómico', icono: Factory },
};
const PRIORIDAD: Record<Recommendation['priority'], { texto: string; tono: Tono }> = { alta: { texto: 'Prioridad alta', tono: 'rojo' }, media: { texto: 'Prioridad media', tono: 'ambar' }, baja: { texto: 'Cuando puedas', tono: 'gris' } };

export type PestanaPredictivo = 'hoy' | 'negocio' | 'precios' | 'mercado' | 'riesgos';

export function Predictivo({ data, negocio, etiquetaNegocio }: { data: PredictiveBase; negocio: ReactNode; etiquetaNegocio: string }) {
  const [tab, setTab] = useState<PestanaPredictivo>('hoy');
  const ir = (link: string) => {
    if (link === '#riesgos') setTab('riesgos');
    else if (link === '#precios') setTab('precios');
    else if (link === '#mercado' || link === '#senales') setTab('mercado');
    else if (link === '#negocio') setTab('negocio');
  };
  const vivas = data.sources.filter((s) => s.ok === 1).length;
  return <div>
    <section className="mb-5 grid gap-5 rounded-[18px] bg-mallki-900 p-5 text-blanco sm:p-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
      <div className="flex items-center gap-4">
        <div className="rounded-full bg-blanco p-2 text-tinta"><Anillo value={data.health} size={118} label="Índice de salud" nota="de 100" /></div>
        <div className="lg:hidden"><p className="font-titulo text-[17px] font-semibold">Salud de tu {data.role === 'supplier' ? 'negocio' : 'abastecimiento'}</p></div>
      </div>
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {data.factors.map((f) => <div key={f.id}>
          <p className="flex justify-between gap-2 text-[13px] font-semibold"><span>{f.label}</span><span className="cifra">{f.value}</span></p>
          <div className="my-1 h-1.5 overflow-hidden rounded-full bg-blanco/15"><div className={cx('h-full rounded-full transition-[width] duration-700', f.value >= 75 ? 'bg-[#86EFAC]' : f.value >= 55 ? 'bg-maiz-300' : 'bg-[#FCA5A5]')} style={{ width: `${f.value}%` }} /></div>
          <p className="text-[12px] text-mallki-200">{f.detail}</p>
        </div>)}
      </div>
    </section>
    <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-piedra">
      <span>Actualizado {fechaHora(data.generated_at)}</span>
      <span className="flex items-center gap-1">{vivas ? <><Radio size={13} className="text-verde" aria-hidden />{plural(vivas, 'fuente')} en vivo conectada{vivas > 1 ? 's' : ''}</> : <><WifiOff size={13} aria-hidden />Trabajando con los últimos datos publicados</>}</span>
      {data.accuracy.hit !== null && <span>Acierto histórico del pronóstico: <strong>{pct(data.accuracy.hit, 1)}</strong> en {data.accuracy.tests} pruebas</span>}
    </p>
    <Tabs value={tab} onChange={setTab} items={[
      { id: 'hoy', label: 'Qué hacer', count: data.recommendations.filter((r) => r.priority === 'alta').length },
      { id: 'negocio', label: etiquetaNegocio },
      { id: 'precios', label: 'Precios y pronóstico' },
      { id: 'mercado', label: 'Mercado y entorno' },
      { id: 'riesgos', label: 'Riesgos y plan de 30 días' },
    ]} />
    {tab === 'hoy' && <Recomendaciones lista={data.recommendations} onAncla={ir} />}
    {tab === 'negocio' && negocio}
    {tab === 'precios' && <Pronosticos forecasts={data.forecasts} />}
    {tab === 'mercado' && <Mercado signals={data.signals} series={data.series} sources={data.sources} />}
    {tab === 'riesgos' && <Riesgos data={data} />}
    <p className="mt-6 text-[12px] text-piedra">Los pronósticos son estimaciones calculadas con la historia de precios y las señales publicadas; no garantizan resultados. Los datos de compras y precios de este prototipo son de demostración.</p>
  </div>;
}

export function Recomendaciones({ lista, onAncla }: { lista: Recommendation[]; onAncla?: (link: string) => void }) {
  if (!lista.length) return <Card><p className="text-piedra">Todavía no hay recomendaciones. Con más actividad aparecerán aquí.</p></Card>;
  return <ul className="grid gap-3 lg:grid-cols-2">
    {lista.map((r, i) => <li key={`${r.title}-${i}`} className="tarjeta flex flex-col p-4">
      <div className="flex flex-wrap items-center gap-2"><Badge tono={PRIORIDAD[r.priority].tono}>{PRIORIDAD[r.priority].texto}</Badge>{r.impact && <Badge tono="verde">{r.impact}</Badge>}</div>
      <h3 className="mt-2">{r.title}</h3>
      <p className="mt-1 text-[13.5px] text-piedra">{r.why}</p>
      {r.link && <div className="mt-auto pt-3">{r.link.startsWith('#')
        ? <button type="button" className="btn-suave btn-chico" onClick={() => onAncla?.(r.link!)}>{r.label ?? 'Ver'}</button>
        : <Link className="btn-suave btn-chico" to={r.link}>{r.label ?? 'Ver'}</Link>}</div>}
    </li>)}
  </ul>;
}

export function GraficoPronostico({ f }: { f: Forecast }) {
  const n = f.history.length;
  const ultima = f.history[n - 1]?.week ?? 0;
  const etiquetas = [...f.history.map((h) => fecha(h.week * 7 * 86400)), ...f.forecast.map((_, i) => fecha((ultima + i + 1) * 7 * 86400))];
  const relleno = Array(n - 1).fill(null);
  return <LineChart titulo={`Precio observado y pronosticado de ${f.name}`} etiquetas={etiquetas} formato={(v) => soles(v)} alto={250}
    series={[
      { nombre: 'Observado', color: COLOR_SERIE.observado, valores: [...f.history.map((h) => h.price), ...f.forecast.map(() => null)] },
      { nombre: 'Pronóstico', color: COLOR_SERIE.pronostico, punteada: true, valores: [...relleno, f.history[n - 1]?.price ?? null, ...f.forecast.map((p) => p.valor)] },
    ]}
    banda={{ nombre: 'Rango probable', bajo: [...relleno, f.history[n - 1]?.price ?? null, ...f.forecast.map((p) => p.bajo)], alto: [...relleno, f.history[n - 1]?.price ?? null, ...f.forecast.map((p) => p.alto)] }} />;
}

const flecha = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('es-PE', { maximumFractionDigits: 1 })} %`);

export function Pronosticos({ forecasts }: { forecasts: Forecast[] }) {
  const orden = useMemo(() => [...forecasts].sort((a, b) => Math.abs(b.change4w ?? 0) - Math.abs(a.change4w ?? 0)), [forecasts]);
  const [id, setId] = useState<number | null>(null);
  const actual = orden.find((f) => f.id === id) ?? orden[0];
  if (!actual) return <Card><p className="text-piedra">No hay productos con historia suficiente.</p></Card>;
  return <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
    <Card className="!p-2">
      <p className="px-2 py-1 text-[12.5px] text-piedra">Ordenados por mayor cambio esperado en 4 semanas</p>
      <ul className="max-h-[420px] overflow-y-auto">
        {orden.map((f) => <li key={f.id}><button type="button" onClick={() => setId(f.id)} aria-pressed={f.id === actual.id}
          className={cx('flex w-full items-center gap-2 rounded-control px-2 py-2 text-left text-[13px]', f.id === actual.id ? 'bg-mallki-50 font-semibold' : 'hover:bg-papel')}>
          <span className="min-w-0 flex-1 truncate">{f.name}</span>
          <Sparkline valores={f.history.slice(-12).map((h) => h.price)} ancho={48} alto={20} label={`Tendencia de ${f.name}`} />
          <span className={cx('cifra w-14 text-right font-semibold', (f.change4w ?? 0) > 1 ? 'text-rojo' : (f.change4w ?? 0) < -1 ? 'text-verde' : 'text-piedra')}>{flecha(f.change4w)}</span>
        </button></li>)}
      </ul>
    </Card>
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2>{actual.name}</h2><p className="text-[13px] text-piedra">Precio actual {soles(actual.last)}</p></div>
        <Link to={`/catalogo/${actual.id}`} className="btn-secundario btn-chico">Ver ofertas</Link>
      </div>
      <dl className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[['Últimas 4 semanas', flecha(actual.past4w)], ['Próximas 4 semanas', flecha(actual.change4w)], ['Próximas 8 semanas', flecha(actual.change8w)], ['Acierto en pruebas', actual.accuracy === null ? '—' : pct(actual.accuracy, 1)]].map(([k, v]) => <div key={k} className="rounded-control bg-papel px-3 py-2">
          <dt className="text-[12px] text-piedra">{k}</dt><dd className="precio text-[18px]">{v}</dd>
        </div>)}
      </dl>
      <GraficoPronostico f={actual} />
      {actual.pressure.razones.length > 0 && <div className="mt-3 rounded-control bg-maiz-50 p-3 text-[13px]">
        <p className="font-semibold text-maiz-800">Señales que pesan en el pronóstico</p>
        <ul className="mt-1 space-y-0.5">{actual.pressure.razones.map((r) => <li key={r}>{r.startsWith('↑') ? 'Empuja al alza: ' : 'Empuja a la baja: '}{r.slice(2)}</li>)}</ul>
      </div>}
    </Card>
  </div>;
}

export function Mercado({ signals, series, sources }: { signals: Signal[]; series: Serie[]; sources: Source[] }) {
  const [alcance, setAlcance] = useState<'todas' | 'nacional' | 'mundial'>('todas');
  const [tipo, setTipo] = useState<string>('todos');
  const tipos = [...new Set(signals.map((s) => s.kind))];
  const visibles = signals.filter((s) => (alcance === 'todas' || s.scope === alcance) && (tipo === 'todos' || s.kind === tipo)).sort((a, b) => b.probability * b.impact - a.probability * a.impact);
  return <div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {series.map((s) => {
        const ult = s.points.at(-1);
        const ant = s.points.at(-2);
        const delta = ult && ant ? ult.value - ant.value : null;
        return <Card key={s.id}>
          <p className="text-[13px] text-piedra">{s.name}</p>
          <div className="flex items-end justify-between gap-2">
            <p className="precio text-[24px]">{ult ? ult.value.toLocaleString('es-PE', { maximumFractionDigits: 3 }) : '—'}</p>
            <Sparkline valores={s.points.map((p) => p.value)} label={s.name} />
          </div>
          <p className="text-[12px] text-piedra">{delta !== null ? `${delta >= 0 ? 'Subió' : 'Bajó'} ${Math.abs(delta).toLocaleString('es-PE', { maximumFractionDigits: 3 })}. ` : ''}{ult ? `${ult.source}, ${ult.day.split('-').reverse().join('/')}` : ''}</p>
        </Card>;
      })}
    </div>

    <Seccion titulo="Señales del entorno" nota="Cada señal cita su fuente. La probabilidad y el impacto van de 1 a 5.">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Chips label="Alcance" value={alcance} onChange={setAlcance} items={[{ id: 'todas', label: 'Todas' }, { id: 'nacional', label: <><MapPin size={13} className="mr-1 inline" aria-hidden />Perú</> }, { id: 'mundial', label: <><Globe2 size={13} className="mr-1 inline" aria-hidden />Mundo</> }]} />
        <select className="control w-auto" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de señal">
          <option value="todos">Todos los temas</option>
          {tipos.map((t) => <option key={t} value={t}>{TIPO_SENAL[t]?.texto ?? t}</option>)}
        </select>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">{visibles.map((s) => <Senal key={s.id} s={s} />)}</ul>
    </Seccion>

    <Seccion titulo="Fuentes que consulta Mallki" nota="Si una fuente no responde, se muestran los últimos datos guardados y se avisa.">
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[480px]"><thead><tr><th>Fuente</th><th>Estado</th><th>Última consulta</th></tr></thead>
          <tbody>{sources.map((s) => <tr key={s.id}>
            <td className="font-medium">{s.name}</td>
            <td><Badge tono={s.ok === 1 ? 'verde' : s.ok === 0 ? 'ambar' : 'gris'}>{s.ok === 1 ? 'En vivo' : s.ok === 0 ? 'Sin conexión' : 'Pendiente'}</Badge><span className="ml-2 text-[12px] text-piedra">{s.detail}</span></td>
            <td className="text-[13px] text-piedra">{s.at ? hace(s.at) : '—'}</td>
          </tr>)}</tbody>
        </table>
      </Card>
    </Seccion>
  </div>;
}

export function Senal({ s, extra }: { s: Signal; extra?: ReactNode }) {
  const t = TIPO_SENAL[s.kind] ?? TIPO_SENAL.sector;
  const nivel = s.probability * s.impact;
  return <li className="tarjeta p-4">
    <div className="flex flex-wrap items-center gap-2 text-[12px]">
      <Badge tono={nivel >= 16 ? 'rojo' : nivel >= 9 ? 'ambar' : 'gris'} icono={<t.icono size={12} aria-hidden />}>{t.texto}</Badge>
      <span className="text-piedra">{s.scope === 'mundial' ? 'Mundo' : 'Perú'}. Probabilidad {s.probability}/5, impacto {s.impact}/5</span>
      {s.live ? <Badge tono="verde">En vivo</Badge> : null}
    </div>
    <h3 className="mt-2">{s.title}</h3>
    <p className="mt-1 text-[13.5px] text-piedra">{s.summary}</p>
    <p className="mt-2 rounded-control bg-mallki-50 px-3 py-2 text-[13.5px]"><strong>Qué hacer: </strong>{s.action}</p>
    <p className="mt-2 flex flex-wrap items-center gap-1 text-[12px] text-piedra">
      Fuente: {s.url ? <a className="enlace inline-flex items-center gap-0.5" href={s.url} target="_blank" rel="noreferrer">{s.source}<ExternalLink size={11} aria-hidden /></a> : s.source}
      {s.published_on ? `, ${s.published_on.split('-').reverse().join('/')}` : ''}
    </p>
    {extra}
  </li>;
}

export function MatrizRiesgo({ riesgos, onElegir, elegido }: { riesgos: { id: string; title: string; probability: number; impact: number }[]; onElegir: (id: string) => void; elegido?: string }) {
  const celda = (p: number, i: number) => riesgos.filter((r) => r.probability === p && r.impact === i);
  const fondo = (p: number, i: number) => (p * i >= 16 ? 'bg-rojo-suave' : p * i >= 9 ? 'bg-ambar-suave' : 'bg-verde-suave');
  return <div className="flex gap-2">
    <p className="rotate-180 self-center text-[12px] text-piedra [writing-mode:vertical-rl]">Probabilidad</p>
    <div className="flex-1">
      <div className="grid grid-cols-5 gap-1">
        {[5, 4, 3, 2, 1].map((p) => [1, 2, 3, 4, 5].map((i) => {
          const dentro = celda(p, i);
          return <div key={`${p}-${i}`} className={cx('flex min-h-[44px] flex-wrap content-center justify-center gap-1 rounded-[6px] p-1', fondo(p, i))}>
            {dentro.map((r) => <button key={r.id} type="button" title={r.title} onClick={() => onElegir(r.id)}
              className={cx('grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold', elegido === r.id ? 'bg-mallki-900 text-blanco' : 'bg-blanco text-tinta shadow-tarjeta')}>{riesgos.indexOf(r) + 1}</button>)}
          </div>;
        }))}
      </div>
      <p className="mt-1 text-center text-[12px] text-piedra">Impacto, de menor a mayor</p>
    </div>
  </div>;
}

function Riesgos({ data }: { data: PredictiveBase }) {
  const [sel, setSel] = useState<string>(data.risks[0]?.id);
  const lista = data.risks.slice(0, 8);
  return <div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card><h2 className="mb-3">Mapa de riesgos que vienen</h2><MatrizRiesgo riesgos={lista} onElegir={setSel} elegido={sel} /></Card>
      <Card>
        <ol className="space-y-1">
          {lista.map((r, i) => <li key={r.id}>
            <button type="button" onClick={() => setSel(r.id)} aria-expanded={sel === r.id} className={cx('flex w-full gap-3 rounded-control p-2 text-left', sel === r.id ? 'bg-papel' : 'hover:bg-papel')}>
              <span className="precio grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mallki-100 text-[12px]">{i + 1}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{r.title}</span>
                {sel === r.id && <span className="mt-1 block text-[13px] text-piedra">{TIPO_SENAL[r.kind]?.texto}. Cómo anticiparte: {r.action}</span>}
              </span>
            </button>
          </li>)}
        </ol>
      </Card>
    </div>
    <Seccion titulo="Tu plan para los próximos 30 días">
      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {data.plan.map((s) => <li key={s.week} className="tarjeta p-4">
          <p className="text-[12.5px] text-piedra">Semana {s.week}</p>
          <h3>{s.focus}</h3>
          <ul className="mt-2 space-y-2">{s.tasks.map((t) => <li key={t} className="flex gap-2 text-[13px]"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-maiz-500" aria-hidden />{t}</li>)}</ul>
        </li>)}
      </ol>
    </Seccion>
  </div>;
}

export function ProximasFuentes() {
  return <Nota tono="azul" titulo="¿De dónde sale la información?">Fuentes oficiales (BCRP, SUNAT, INEI, ENFEN, FAO), clima en vivo cuando hay conexión y noticias curadas por Mallki. Cada señal muestra su origen y fecha.</Nota>;
}

export function ProductMeter({ label, value }: { label: string; value: number }) {
  return <div><p className="flex justify-between text-[13px]"><span>{label}</span><span className="cifra font-semibold">{value} %</span></p><Meter value={value} label={label} /></div>;
}
