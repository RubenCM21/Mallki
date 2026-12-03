import {
  CALIFICACION_REVISION_DECIMAS, COMISION_PB, META_COBERTURA_SKU, OFERTAS_AMBAR, OFERTAS_VERDE,
  PLAZO_ALGEDONICO_S3_H, PLAZO_ALGEDONICO_UNIDAD_H, PLAZO_CONCENTRACION_S3_H, PLAZO_CONCENTRACION_U2_H,
  PLAZO_RECLAMO_U1_H, HORAS_PRIMERA_RESPUESTA, SEMANAS_CATEGORIA_ROJO, UMBRAL_ALGEDONICO_PB, UMBRAL_CONCENTRACION_PCT,
  zone,
} from '../src/shared/reglas.ts';
import { aplicarPuntosBasicos } from '../src/shared/dinero.ts';
import { all, catalog, dashboard, DAY, freshness, settings, valid } from './store.mjs';
import { accuracySummary } from './predictive.mjs';

export const q = (db, sql, ...args) => args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
export const HOUR = 3600;
export const ratio = (part, total) => total ? 100 * part / total : null;
const limaOffset = 5 * HOUR;

export function period(now) {
  const local = new Date((now - limaOffset) * 1000);
  const y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  const midnight = Date.UTC(y, m, d) / 1000 + limaOffset;
  const monthStart = Date.UTC(y, m, 1) / 1000 + limaOffset;
  const monday = new Date((midnight - (local.getUTCDay() + 6) % 7 * DAY - limaOffset) * 1000);
  const thursday = new Date(monday.getTime() + 3 * DAY * 1000);
  const weekYear = thursday.getUTCFullYear();
  const january = Date.UTC(weekYear, 0, 1);
  const weekNo = Math.ceil(((thursday.getTime() - january) / (DAY * 1000) + 1) / 7);
  return {
    y, m, midnight, monthStart,
    month: local.toISOString().slice(0, 7),
    previousMonth: new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 7),
    week: `${weekYear}-W${String(weekNo).padStart(2, '0')}`,
    monday: monday.toISOString().slice(0, 10),
    weekStart: monday.getTime() / 1000 + limaOffset,
  };
}

export async function applyCuration(db, now) {
  const scores = `SELECT supplier_id,AVG(score)*10 AS score FROM ratings WHERE created_at BETWEEN ? AND ? GROUP BY supplier_id`;
  await db.batch([
    q(db, `UPDATE suppliers SET rating=(SELECT ROUND(score) FROM (${scores}) WHERE supplier_id=suppliers.id)
      WHERE id IN (SELECT supplier_id FROM ratings WHERE created_at BETWEEN ? AND ?)`, now-30*DAY,now,now-30*DAY,now),
    q(db, `INSERT INTO supplier_events(supplier_id,from_status,to_status,reason,at)
      SELECT id,status,'en_revision','M2: calificación menor a 3.5 en 30 días',?
      FROM suppliers WHERE status='activo' AND id IN (SELECT supplier_id FROM (${scores}) WHERE score<?)`,
      now,now-30*DAY,now,CALIFICACION_REVISION_DECIMAS),
    q(db, `UPDATE suppliers SET status='en_revision',enabled=1,
      review_note='M2: calificación menor a 3.5 en 30 días', reviewed_at=?
      WHERE status='activo' AND id IN (SELECT supplier_id FROM (${scores}) WHERE score<?)`,
      now,now-30*DAY,now,CALIFICACION_REVISION_DECIMAS),
  ]);
}

export async function suppliersAdmin(db, now) {
  await applyCuration(db, now);
  const [rows, events, checks, terms] = (await db.batch([
    q(db, `SELECT s.id,s.name,s.category,s.status,s.rating,s.ruc,s.phone,s.review_note,
      (SELECT COUNT(*) FROM offers o JOIN products p ON p.id=o.product_id
        WHERE o.supplier_id=s.id AND p.active=1 AND ${valid}) AS offers,
      (SELECT COALESCE(SUM(c.amount),0) FROM closed_lines c WHERE c.supplier_id=s.id AND c.closed_at BETWEEN ? AND ?) AS sales30,
      (SELECT COALESCE(SUM(l.amount),0) FROM commission_ledger l WHERE l.supplier_id=s.id) AS balance
      FROM suppliers s ORDER BY s.status='pendiente' DESC,s.name`, ...freshness(now),now-30*DAY,now),
    q(db, `SELECT e.*,a.name AS actor_name FROM supplier_events e
      LEFT JOIN accounts a ON a.id=e.actor ORDER BY e.at DESC,e.id DESC`),
    q(db, 'SELECT * FROM supplier_checks'),
    q(db, 'SELECT * FROM supplier_terms'),
  ])).map(result => result.results);
  return rows.map(row => ({
    ...row, events: events.filter(event => event.supplier_id === row.id),
    checks: checks.filter(check => check.supplier_id === row.id),
    terms: terms.find(term => term.supplier_id === row.id) ?? null,
  }));
}

export async function concentrations(db, now) {
  return all(q(db, `WITH sales AS (
    SELECT s.id,s.category,s.name,s.status,SUM(c.amount) AS sales
    FROM closed_lines c JOIN suppliers s ON s.id=c.supplier_id
    WHERE c.closed_at BETWEEN ? AND ? GROUP BY s.id
  ) SELECT *,100.0*sales/SUM(sales) OVER(PARTITION BY category) AS share FROM sales ORDER BY share DESC,id`,now-30*DAY,now));
}

export function alertTimeline(signal, now) {
  const first = signal === 1 ? PLAZO_ALGEDONICO_UNIDAD_H
    : signal === 2 ? PLAZO_CONCENTRACION_U2_H : signal === 6 ? 48 : null;
  const second = signal === 2 || signal === 6 ? PLAZO_CONCENTRACION_S3_H : PLAZO_ALGEDONICO_S3_H;
  const unit = ({1:'U3',2:'U2',3:'Pagos',4:'U2',5:'U3',6:'U1'})[signal];
  return {
    unit, unitDeadline: first === null ? null : now+first*HOUR,
    s3Deadline: first === null ? null : now+(first+second)*HOUR,
    level: first === null ? 'S5' : 'unidad',
  };
}

export function addAlert(db, signal, detail, now, fingerprint = null) {
  const { unit,unitDeadline,s3Deadline,level } = alertTimeline(signal, now);
  return q(db,`INSERT OR IGNORE INTO alerts(id,signal,kind,unit,detail,detected_at,unit_deadline,s3_deadline,level,fingerprint)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ? IS NULL OR NOT EXISTS(SELECT 1 FROM alerts WHERE fingerprint=?)`,
    crypto.randomUUID(),signal,signal === 6 ? 'placer' : 'dolor',unit,detail,now,unitDeadline,s3Deadline,level,fingerprint,fingerprint,fingerprint);
}

export async function detectAlerts(db, now) {
  const { midnight,month } = period(now);
  const [attempts, shares] = await Promise.all([
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN reason='cart_offer_changed' THEN 1 END) AS errors
      FROM checkout_attempts WHERE at BETWEEN ? AND ?`,midnight,now).first(),
    concentrations(db,now),
  ]);
  const writes = [];
  if (attempts.n && attempts.errors*10_000 > attempts.n*UMBRAL_ALGEDONICO_PB) {
    writes.push(addAlert(db,1,`${attempts.errors} de ${attempts.n} intentos del día rechazados por cambio de oferta.`,now,`precio:${midnight}`));
  }
  const concentrated = shares.find(row => row.share >= UMBRAL_CONCENTRACION_PCT);
  if (concentrated) {
    const share = concentrated.share.toFixed(1);
    const detail = `${concentrated.name} concentra ${share} % de las ventas de ${concentrated.category} en 30 días (es proveedor ancla desde 30 %). Estado: ${concentrated.status.replaceAll('_',' ')}. U2 debe asegurar una segunda fuente fuerte.`;
    writes.push(addAlert(db,2,detail,now,`concentracion:${month}:${concentrated.id}:${concentrated.status}`));
  }
  writes.push(
    q(db,`INSERT OR IGNORE INTO interventions(id,channel,unit,cause,deadline,created_at,source)
      SELECT 'alert:'||id,'C3',unit,detail,s3_deadline,?,'alerta:'||signal FROM alerts
      WHERE status='abierta' AND level='unidad' AND unit_deadline<=?`,now,now),
    q(db,`UPDATE alerts SET level=CASE WHEN s3_deadline<=? THEN 'S5' ELSE 'S3' END
      WHERE status='abierta' AND ((level='unidad' AND unit_deadline<=?) OR (level='S3' AND s3_deadline<=?))`,now,now,now),
    q(db,`UPDATE claims SET escalated_at=? WHERE closed_at IS NULL AND escalated_at IS NULL AND opened_at+?<=?`,
      now,PLAZO_RECLAMO_U1_H*HOUR,now),
  );
  await db.batch(writes);
  return all(q(db,`SELECT * FROM alerts ORDER BY status='abierta' DESC, detected_at DESC,id`));
}

export async function coverage(db, now) {
  return all(q(db,`SELECT p.id,p.name,p.category,p.active,p.anchor,COUNT(DISTINCT CASE WHEN ${valid} THEN s.id END) AS offers
    FROM products p LEFT JOIN offers o ON o.product_id=p.id LEFT JOIN suppliers s ON s.id=o.supplier_id
    GROUP BY p.id ORDER BY p.id`,...freshness(now)));
}

export const campaignStatus = count => count >= OFERTAS_VERDE ? 'abierta' : 'postergada';
export const campaignReason = count => count >= OFERTAS_VERDE ? null : `Regla M1: hay ${count} proveedores con oferta vigente y se necesitan ${OFERTAS_VERDE}.`;

export async function campaigns(db, now) {
  const [products, rows] = await Promise.all([coverage(db,now), all(q(db,`SELECT c.*,p.name AS product
    FROM campaigns c JOIN products p ON p.id=c.product_id ORDER BY c.starts_at,c.id`))]);
  const available = new Map(products.map(p => [p.id,p]));
  const writes = [];
  for (const row of rows) {
    if (row.status === 'cerrada') continue;
    const product = available.get(row.product_id);
    const count = product.active ? product.offers : 0;
    const status = campaignStatus(count);
    const reason = product.active ? campaignReason(count) : 'La referencia salió del catálogo activo.';
    const redSince = product.active && count < OFERTAS_AMBAR ? row.red_since ?? now : null;
    if (row.status !== status || row.reason !== reason || row.red_since !== redSince) {
      writes.push(q(db,`UPDATE campaigns SET status=?,reason=?,red_since=? WHERE id=? AND status<>'cerrada'`,
        status,reason,redSince,row.id));
    }
    if (redSince !== null && now-redSince >= SEMANAS_CATEGORIA_ROJO*7*DAY) {
      writes.push(q(db,`INSERT OR IGNORE INTO interventions(id,channel,unit,cause,created_at,source)
        VALUES(?,'C4','U2',?,?,'M1')`,`campaign:${row.id}:${redSince}`,`Pedido de captación para ${row.name}`,now));
    }
    Object.assign(row,{ status,reason,red_since:redSince,offers:count });
  }
  if (writes.length) await db.batch(writes);
  return rows;
}

export async function currentRA1(db, now, review = false) {
  const { month,previousMonth } = period(now);
  const covered = (await coverage(db,now)).filter(p => p.anchor && p.active && p.offers >= OFERTAS_VERDE).length;
  if (review) await q(db,`INSERT INTO coverage_reviews(month,covered,reviewed_at) VALUES(?,?,?)
    ON CONFLICT(month) DO UPDATE SET covered=excluded.covered,reviewed_at=excluded.reviewed_at`,month,covered,now).run();
  const count = await q(db,'SELECT COUNT(*) AS n FROM coverage_reviews WHERE month IN (?,?) AND covered>=?',month,previousMonth,META_COBERTURA_SKU).first();
  const u2 = covered >= META_COBERTURA_SKU && count.n === 2 ? 40 : 60;
  await q(db,`INSERT INTO resource_allocations(resource,u1_pct,u2_pct,commitment,rule,valid_from)
    SELECT 'RA1',?,?,?,?,? WHERE COALESCE((SELECT u2_pct FROM resource_allocations WHERE resource='RA1' ORDER BY id DESC LIMIT 1),-1)<>?`,
    100-u2,u2,'Captación de compradores y proveedores',
    u2 === 40 ? 'Dos revisiones mensuales consecutivas con al menos 17 productos cubiertos.' : 'Priorizar oferta hasta confirmar dos revisiones mensuales con al menos 17 productos cubiertos.',
    now,u2).run();
  return { covered, allocations:await all(q(db,'SELECT * FROM resource_allocations ORDER BY id DESC LIMIT 40')) };
}

export async function adoption(db, now) {
  const rows = await all(q(db,`SELECT a.id,a.created_at,
    MIN(c.at) AS first,
    COUNT(CASE WHEN c.at BETWEEN ? AND ? THEN 1 END) AS recent,
    COUNT(CASE WHEN c.at BETWEEN ? AND ? THEN 1 END) AS previous
    FROM accounts a LEFT JOIN (
      SELECT buyer_id,order_id,MIN(closed_at) AS at FROM closed_lines GROUP BY buyer_id,order_id
    ) c ON c.buyer_id=a.id
    WHERE a.role='buyer' GROUP BY a.id`,now-30*DAY,now,now-60*DAY,now-30*DAY-1));
  const cohort = rows.filter(r => r.created_at !== null && r.created_at <= now);
  const eligible = rows.filter(r => r.recent+r.previous > 0);
  const old = rows.filter(r => r.previous > 0);
  const activated = cohort.filter(r => r.first !== null && r.first >= r.created_at && r.first-r.created_at <= 15*DAY).length;
  const repeated = eligible.filter(r => r.recent+r.previous >= 2).length;
  const lost = old.filter(r => !r.recent).length;
  return {
    active: rows.filter(r => r.recent > 0).length,
    activation: ratio(activated,cohort.length),
    repeat: ratio(repeated,eligible.length),
    churn: ratio(lost,old.length),
    counts: { activated, cohort: cohort.length, repeated, eligible: eligible.length, lost, old: old.length },
  };
}

/** Quién responde por cada indicador del equipo, cómo se calcula y qué se hace si no se cumple. */
export const INDICATOR_META = {
  1: { unit: 'U1', founder: 1, how: 'Cocinas con al menos una transacción cerrada en 30 días.', todo: 'U1 contacta a las cocinas inactivas y refuerza la vía asistida.' },
  2: { unit: 'U1', founder: 1, how: 'Cocinas que cerraron su primera compra en los 15 días desde que se registraron.', todo: 'Ofrecer acompañamiento al primer pedido.' },
  3: { unit: 'U1', founder: 1, how: 'Cocinas con 2 o más compras entre las que compraron en 60 días.', todo: 'Impulsar «Repetir pedido» y las alertas de reposición.' },
  4: { unit: 'U2', founder: 2, how: 'Proveedores con ventas en 30 días y al menos una oferta vigente.', todo: 'U2 adelanta la captación con el recurso RA1.' },
  5: { unit: 'U2', founder: 2, how: 'Productos ancla con 3 ofertas vigentes de proveedores distintos.', todo: 'Captar oferta en los productos en rojo (M1).' },
  6: { unit: 'U3', founder: 3, how: 'Ofertas activas con el precio confirmado dentro de la vigencia.', todo: 'Pedir confirmación a los proveedores (M3).' },
  7: { unit: 'U3', founder: 3, how: 'Alertas que quien las recibió marcó como útiles, en 90 días.', todo: 'Revisar umbrales y quitar alertas que sobran.' },
  8: { unit: 'U3', founder: 3, how: 'Intentos de pedido del mes frenados porque el precio cambió.', todo: 'Revisar la fuente única de precios (M5).' },
  9: { unit: 'U1', founder: 5, how: 'Valor aceptado en transacciones cerradas: últimos 30 días frente a los 30 anteriores.', todo: 'El S3 revisa activación y cobertura.' },
  10: { unit: 'U1', founder: 1, how: 'Cocinas que compraron hace 30 a 60 días y no volvieron.', todo: 'Llamar y preguntar qué faltó.' },
  11: { unit: 'U1', founder: 1, how: 'Respuestas semanales «cerré compras fuera de Mallki», en 8 semanas.', todo: 'Preguntar el motivo y reforzar lo que Mallki aporta.' },
  12: { unit: 'S3', founder: 5, how: 'Máximo de intervenciones directas del S3 sobre una unidad en el mes.', todo: 'Devolver la decisión a la unidad.' },
  13: { unit: 'S2', founder: 2, how: 'Oscilaciones resueltas entre unidades, sin subir al S3, en 90 días.', todo: 'Revisar la regla que no amortiguó.' },
  14: { unit: 'S3', founder: 5, how: 'Acuerdos de recursos cumplidos entre los ya revisados.', todo: 'Revisar el compromiso en la sesión mensual.' },
  15: { unit: 'S3*', founder: 5, how: 'Hallazgos de sondeo marcados como corregidos.', todo: 'Cerrar los hallazgos pendientes.' },
};

const decimal = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
export const asPercent = (value) => value === null || value === undefined ? 'sin datos' : `${decimal.format(value)} %`;
const asCount = (value) => value === null || value === undefined ? 'sin datos' : decimal.format(value);
const asMoney = (cents) => `S/ ${new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)}`;

export async function scorecard(db, now) {
  const { y,m,monthStart,previousMonth } = period(now);
  // GMV en ventanas móviles de 30 días: así un mes recién empezado no parece una caída.
  const windows = { periodStart: now-90*DAY, previousStart: now-60*DAY, currentStart: now-30*DAY };
  const monthBefore = Date.UTC(y,m-1,1) / 1000 + limaOffset;
  const [alerts, base, adoptionData, definitions, fresh, attempts, sales, interventions, resources, audits, claims, usefulness, outside, absorbed] = await Promise.all([
    detectAlerts(db,now),dashboard(db,now),adoption(db,now),all(q(db,'SELECT * FROM indicators ORDER BY n')),
    q(db,`SELECT COUNT(*) AS total,COUNT(CASE WHEN ${valid} THEN 1 END) AS available
      FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE s.enabled=1 AND o.enabled=1 AND p.active=1`,...freshness(now)).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN reason='cart_offer_changed' THEN 1 END) AS errors
      FROM checkout_attempts WHERE at BETWEEN ? AND ?`,monthStart,now).first(),
    q(db,`SELECT SUM(CASE WHEN closed_at<? THEN amount ELSE 0 END) AS oldest,
      SUM(CASE WHEN closed_at>=? AND closed_at<? THEN amount ELSE 0 END) AS previous,
      SUM(CASE WHEN closed_at>=? THEN amount ELSE 0 END) AS current FROM closed_lines WHERE closed_at BETWEEN ? AND ?`,
      windows.previousStart,windows.previousStart,windows.currentStart,windows.currentStart,windows.periodStart,now).first(),
    all(q(db,`SELECT unit,SUM(created_at>=?) AS recent,SUM(created_at<?) AS previous FROM interventions
      WHERE channel='C3' AND created_at BETWEEN ? AND ? GROUP BY unit`,monthStart,monthStart,monthBefore,now)),
    q(db,`SELECT COUNT(fulfilled) AS n,COUNT(CASE WHEN fulfilled=1 THEN 1 END) AS good FROM resource_allocations`).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN corrected_at IS NOT NULL THEN 1 END) AS good FROM audits WHERE result='hallazgo'`).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN COALESCE(closed_at,?)-opened_at>? THEN 1 END) AS late FROM claims
      WHERE opened_at BETWEEN ? AND ?`,now,PLAZO_RECLAMO_U1_H*HOUR,monthStart,now).first(),
    q(db,`SELECT COUNT(*) AS n,COALESCE(SUM(useful),0) AS good FROM alert_feedback WHERE at BETWEEN ? AND ?`,now-90*DAY,now).first(),
    q(db,`SELECT COUNT(*) AS n,COALESCE(SUM(outside),0) AS good FROM offplatform_reports WHERE at BETWEEN ? AND ?`,now-56*DAY,now).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN level='S2' THEN 1 END) AS good FROM oscillations WHERE resolved_at BETWEEN ? AND ?`,now-90*DAY,now).first(),
  ]);
  const activeSignals = new Set(alerts.filter(a => a.status === 'abierta').map(a => a.signal));
  const threatByIndicator = {4:[2],5:[2],6:[1],8:[1],9:[2]};
  const trend = [sales.oldest??0,sales.previous??0,sales.current??0];
  const growth = trend[1] ? 100*(trend[2]-trend[1])/trend[1] : trend[2] ? 100 : null;
  const covered = base.coverage.filter(p=>p.offers>=OFERTAS_VERDE).length;
  const values = [adoptionData.active,adoptionData.activation,adoptionData.repeat,base.suppliers,
    ratio(covered,base.coverage.length),ratio(fresh.available,fresh.total),
    ratio(usefulness.good,usefulness.n),ratio(attempts.errors,attempts.n),growth,adoptionData.churn,ratio(outside.good,outside.n),
    Math.max(0,...interventions.map(i=>i.recent)),ratio(absorbed.good,absorbed.n),ratio(resources.good,resources.n),ratio(audits.good,audits.n)];
  const c = adoptionData.counts;
  const samples = {
    1: `${adoptionData.active} cocinas`, 2: `${c.activated} de ${c.cohort} cocinas registradas`, 3: `${c.repeated} de ${c.eligible} cocinas`,
    4: `${base.suppliers} proveedores`, 5: `${covered} de ${base.coverage.length} productos ancla`, 6: `${fresh.available} de ${fresh.total} ofertas`,
    7: `${usefulness.good} de ${usefulness.n} calificaciones`, 8: `${attempts.errors} de ${attempts.n} intentos del mes`,
    9: `Últimos 30 días ${asMoney(trend[2])} ; anteriores ${asMoney(trend[1])}`, 10: `${c.lost} de ${c.old} cocinas`,
    11: `${outside.good} de ${outside.n} respuestas`, 12: `${Math.max(0,...interventions.map(i=>i.recent))} en la unidad más intervenida`,
    13: `${absorbed.good} de ${absorbed.n} oscilaciones`, 14: `${resources.good} de ${resources.n} acuerdos revisados`, 15: `${audits.good} de ${audits.n} hallazgos`,
  };
  return {
    now, previousMonth, openAlerts:alerts.filter(a=>a.status==='abierta').length,
    lossOfAutonomy: interventions.filter(i => i.recent>2 && i.previous>2).map(i=>i.unit),
    lateClaims: ratio(claims.late,claims.n),
    indicators: definitions.map(ind => {
      const value = values[ind.n-1];
      return {
        ...ind, value, ...INDICATOR_META[ind.n], sample: samples[ind.n],
        display: ind.n === 9 ? (value === null ? 'sin datos' : `${value >= 0 ? '+' : ''}${decimal.format(value)} %`)
          : [1,4,12].includes(ind.n) ? asCount(value) : asPercent(value),
        zone: zone(value,ind,threatByIndicator[ind.n]?.some(signal=>activeSignals.has(signal))),
        threat: threatByIndicator[ind.n]?.filter(signal=>activeSignals.has(signal)) ?? [],
        ...(ind.n === 9 ? { trend } : {}),
      };
    }),
  };
}

/** Indicadores de la operación diaria: lo que el comprador y el proveedor viven en cada pedido. */
export async function operational(db, now) {
  const [deliveries, claims, support, items, rounds, accuracy] = await Promise.all([
    q(db,`SELECT COUNT(*) AS received,COUNT(CASE WHEN reception='conforme' THEN 1 END) AS conform,
      COUNT(CASE WHEN promised_at IS NOT NULL AND delivered_at IS NOT NULL THEN 1 END) AS timed,
      COUNT(CASE WHEN promised_at IS NOT NULL AND delivered_at<=promised_at THEN 1 END) AS on_time
      FROM order_suppliers WHERE received_at BETWEEN ? AND ?`,now-90*DAY,now).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN closed_at IS NOT NULL AND closed_at-opened_at<=? THEN 1 END) AS good
      FROM claims WHERE opened_at BETWEEN ? AND ? AND (closed_at IS NOT NULL OR ?-opened_at>?)`,
      PLAZO_RECLAMO_U1_H*HOUR,now-90*DAY,now,now,PLAZO_RECLAMO_U1_H*HOUR).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN first_reply_at IS NOT NULL AND first_reply_at-created_at<=? THEN 1 END) AS good
      FROM assistance_requests WHERE status<>'en_espera' AND created_at BETWEEN ? AND ? AND (first_reply_at IS NOT NULL OR ?-created_at>?)`,
      HORAS_PRIMERA_RESPUESTA*HOUR,now-30*DAY,now,now,HORAS_PRIMERA_RESPUESTA*HOUR).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN i.issue IN ('vencido','vida_corta') THEN 1 END) AS bad
      FROM order_items i JOIN order_suppliers g ON g.order_id=i.order_id AND g.supplier_id=i.supplier_id
      WHERE g.received_at BETWEEN ? AND ?`,now-90*DAY,now).first(),
    all(q(db,`SELECT m.reference_price,m.final_price,m.stage,(SELECT COUNT(*) FROM mancha_bids b WHERE b.mancha_id=m.id) AS bids
      FROM manchas m WHERE m.stage IN ('adjudicada','sin_oferta') AND m.closed_at BETWEEN ? AND ?`,now-90*DAY,now)),
    accuracySummary(db),
  ]);
  const savings = rounds.filter(r=>r.stage==='adjudicada' && r.reference_price && r.final_price)
    .map(r=>100*(r.reference_price-r.final_price)/r.reference_price).sort((a,b)=>a-b);
  const middle = savings.length ? (savings[Math.floor((savings.length-1)/2)] + savings[Math.ceil((savings.length-1)/2)]) / 2 : null;
  const competitive = rounds.filter(r=>r.bids>=2).length;
  const rows = [
    ['o1','Entregas a tiempo',95,90,'up',ratio(deliveries.on_time,deliveries.timed),`${deliveries.on_time} de ${deliveries.timed} entregas`,'≥95 %','U2',2,'Entregado dentro de la fecha prometida (90 días).','U2 revisa plazos y días de reparto con el proveedor.'],
    ['o2','Entregas conformes',95,90,'up',ratio(deliveries.conform,deliveries.received),`${deliveries.conform} de ${deliveries.received} recepciones`,'≥95 %','U2',2,'Recibido completo, sin daño y con vencimiento válido (90 días).','Aplicar curaduría al proveedor con fallas.'],
    ['o3','Reclamos cerrados en 48 h',95,90,'up',ratio(claims.good,claims.n),`${claims.good} de ${claims.n} reclamos`,'≥95 %','U1',1,'Reclamos con plazo cumplido (90 días).','Asignar dueño y descargo en 24 h (M8).'],
    ['o4','Primera respuesta en 4 h',90,80,'up',ratio(support.good,support.n),`${support.good} de ${support.n} consultas`,'≥90 %','U1',1,'Consultas respondidas por una persona en 4 h (30 días).','Reforzar el turno de atención.'],
    ['o5','Productos rechazados por vencimiento',1,2,'down',ratio(items.bad,items.n),`${items.bad} de ${items.n} líneas`,'≤1 %','U2',2,'Líneas rechazadas al recibir por vencidas o con vida corta (90 días).','Pedir control de lote antes de despachar.'],
    ['o6','Rondas de mancha con competencia',70,50,'up',ratio(competitive,rounds.length),`${competitive} de ${rounds.length} rondas`,'≥70 %','U2',2,'Rondas cerradas con 2 o más ofertas selladas.','Invitar más proveedores de la categoría.'],
    ['o7','Ahorro mediano en mancha',3,1,'up',middle,`${savings.length} rondas adjudicadas`,'≥3 %','U1',1,'Mediana frente al mejor precio individual al abrir la ronda.','Revisar zonas, volumen y plazos de la ronda.'],
    ['o8','Acierto del pronóstico',60,50,'up',accuracy.hit,`${accuracy.tests} pruebas en ${accuracy.products} productos`,'≥60 %','U3',3,'Dirección y rango acertados al probar el modelo con semanas pasadas.','Ajustar el modelo antes de decidir P3.'],
  ];
  return rows.map(([id,name,goal,alert,direction,value,sample,target,unit,founder,how,todo])=>({
    id,name,goal,alert,direction,value,sample,target,unit,founder,how,todo,
    display: asPercent(value), zone: zone(value,{goal,alert,direction}),
  }));
}

export async function supplierInsights(db, supplierId, now) {
  const [{ offers },{ vigencia }] = await Promise.all([catalog(db,now), settings(db)]);
  const own = offers.filter(o=>o.supplier_id===supplierId);
  const [demand, repeat] = await Promise.all([
    all(q(db,`SELECT p.id,p.name,SUM(c.quantity) AS units,SUM(c.amount) AS sales
      FROM closed_lines c JOIN offers o ON o.id=c.offer_id
      JOIN products p ON p.id=o.product_id WHERE c.closed_at BETWEEN ? AND ?
      GROUP BY p.id ORDER BY sales DESC`,now-30*DAY,now)),
    q(db,`SELECT COUNT(*) AS n FROM (
       SELECT buyer_id FROM closed_lines WHERE supplier_id=? AND closed_at BETWEEN ? AND ?
       GROUP BY buyer_id HAVING COUNT(DISTINCT order_id)>=2
    )`,supplierId,now-30*DAY,now).first(),
  ]);
  return {
    positions:own.map(o=>{
      const options=offers.filter(candidate=>candidate.product_id===o.product_id);
      return { id:o.id,product:o.product,price:o.price,rank:options.findIndex(candidate=>candidate.id===o.id)+1,
        lowest:Math.min(...options.map(p=>p.price)),average:Math.round(options.reduce((sum,p)=>sum+p.price,0)/options.length),
        expires:o.confirmed_at+vigencia*DAY };
    }),
    demand, repeat:repeat.n, now,
  };
}

export async function adminRevenue(db, month) {
  const row = await q(db,'SELECT COALESCE(SUM(amount),0) AS n FROM subscription_payments WHERE month=?',month).first();
  return row.n;
}

