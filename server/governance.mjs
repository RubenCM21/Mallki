// Metasistema visible: coordinación (S2), auditoría (S3*), futuro (S4), identidad (S5) y la Sala de mando.
import { applyCuration, campaigns, concentrations, coverage, detectAlerts, operational, period, q, ratio, scorecard } from './pilot.mjs';
import { all, catalog, DAY, freshness, settings, valid } from './store.mjs';
import { HOUR, uid } from './http.mjs';
import { aplicarPuntosBasicos } from '../src/shared/dinero.ts';
import { adjudicar } from '../src/shared/mancha.ts';
import { contar, plural } from '../src/shared/texto.ts';
import {
  CALIFICACION_REVISION_DECIMAS, COMISION_PB, CUPO_ASISTIDA_SEMANA, HORAS_PRIMERA_RESPUESTA, PLAZO_DESCARGO_U2_H, PLAZO_RECLAMO_U1_H,
  VIGENCIA_DIAS, VIGENCIA_NINO_DIAS,
} from '../src/shared/reglas.ts';
import { DIMENSIONES, FUNDADORES, MECANISMOS, SONDEOS } from '../src/shared/gobierno.ts';
import { accuracySummary, marketContext } from './predictive.mjs';

export const probes = SONDEOS;

// ---------------------------------------------------------------- S3*: sondeos cruzados

async function probePrices(db, now) {
  const { vigencia } = await settings(db);
  const [expired, mismatch] = await Promise.all([
    all(q(db,`SELECT p.name,s.name AS supplier FROM offers o JOIN products p ON p.id=o.product_id
      JOIN suppliers s ON s.id=o.supplier_id
      WHERE p.active=1 AND o.enabled=1 AND s.enabled=1 AND (o.confirmed_at IS NULL OR o.confirmed_at<=?) ORDER BY p.id LIMIT 30`,now-vigencia*DAY)),
    all(q(db,`SELECT w.id,i.product_name FROM order_items i JOIN orders w ON w.id=i.order_id
      JOIN offers offer ON offer.id=i.offer_id
      WHERE w.imported=0 AND i.unit_price<>COALESCE(
        (SELECT old_price FROM price_changes WHERE offer_id=i.offer_id AND changed_at>w.created_at ORDER BY changed_at,id LIMIT 1),
        (SELECT new_price FROM price_changes WHERE offer_id=i.offer_id AND changed_at<=w.created_at ORDER BY changed_at DESC,id DESC LIMIT 1),
        offer.price) LIMIT 30`)),
  ]);
  return [...expired.map(r=>`Oferta habilitada y vencida: ${r.name}, ${r.supplier}.`),
    ...mismatch.map(r=>`Precio histórico distinto en pedido ${r.id}, ${r.product_name}.`)].join(' ');
}

async function probeOrder(db, now) {
  const [actual, expected] = await Promise.all([
    catalog(db,now),
    all(q(db,`SELECT o.id,o.product_id,o.delivery_hours,o.confirmed_at,o.stock,
        o.price+CASE WHEN t.delivery_mode='recojo' THEN 0 WHEN t.free_from IS NOT NULL AND o.price>=t.free_from THEN 0
          ELSE COALESCE(t.freight,0) END AS landed
      FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      LEFT JOIN supplier_terms t ON t.supplier_id=s.id WHERE p.active=1 AND ${valid}`,...freshness(now))),
  ]);
  const out = (row) => Number(row.stock !== null && row.stock < 1);
  expected.sort((a,b)=>a.product_id-b.product_id || out(a)-out(b) || a.landed-b.landed || a.delivery_hours-b.delivery_hours ||
    b.confirmed_at-a.confirmed_at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return actual.offers.map(o=>o.id).join(',') === expected.map(o=>o.id).join(',') ? ''
    : 'El comparador devuelve un orden distinto del esperado.';
}

async function probeOnboarding(db, now) {
  const row = await q(db,`SELECT COUNT(*) AS n FROM accounts a WHERE a.role='buyer'
    AND a.assistance=1 AND a.created_at<=? AND NOT EXISTS (
      SELECT 1 FROM assistance_requests r WHERE r.buyer_id=a.id AND r.attended_at IS NOT NULL
        AND r.attended_at<=a.created_at+?
    )`,now-7*DAY,7*DAY).first();
  return row.n ? `${row.n} compradores con vía asistida quedaron sin atención en siete días.` : '';
}

async function probeReconciliation(db) {
  const [payments, expected, charges] = (await db.batch([
    q(db,'SELECT order_id,amount FROM payments ORDER BY paid_at DESC'),
    q(db,`SELECT g.order_id,SUM(g.freight+(SELECT COALESCE(SUM(i.unit_price*i.accepted_qty),0) FROM order_items i
        WHERE i.order_id=g.order_id AND i.supplier_id=g.supplier_id)) AS amount
      FROM order_suppliers g WHERE g.paid_at IS NOT NULL GROUP BY g.order_id`),
    q(db,`SELECT g.order_id,g.supplier_id,g.commission,
        (SELECT COALESCE(SUM(i.unit_price*i.accepted_qty),0) FROM order_items i WHERE i.order_id=g.order_id AND i.supplier_id=g.supplier_id) AS accepted,
        (SELECT -SUM(l.amount) FROM commission_ledger l WHERE l.order_id=g.order_id AND l.supplier_id=g.supplier_id AND l.kind='cargo') AS charged
      FROM order_suppliers g WHERE g.received_at IS NOT NULL AND g.cancelled_at IS NULL`),
  ])).map(result=>result.results);
  const byOrder = new Map(expected.map(row=>[row.order_id,row.amount]));
  const badPayments = payments.filter(p=>byOrder.get(p.order_id)!==p.amount).map(p=>p.order_id);
  const badCommission = charges.filter(g=>g.commission!==aplicarPuntosBasicos(g.accepted,COMISION_PB) || (g.charged??0)!==g.commission)
    .map(g=>g.order_id);
  return [
    badPayments.length ? `Pagos que no concilian: ${badPayments.join(', ')}.` : '',
    badCommission.length ? `Comisión que no cuadra con lo aceptado: pedidos ${[...new Set(badCommission)].join(', ')}.` : '',
  ].filter(Boolean).join(' ');
}

async function probeLots(db, now) {
  const rows = await all(q(db,`SELECT i.order_id,i.product_name,i.lot_code,i.seen_expiry,i.accepted_qty,p.min_shelf_days,g.received_at,g.lot_mismatch,g.auto_conform,g.supplier_name
    FROM order_items i JOIN order_suppliers g ON g.order_id=i.order_id AND g.supplier_id=i.supplier_id
    JOIN offers o ON o.id=i.offer_id JOIN products p ON p.id=o.product_id
    WHERE g.received_at>? AND g.cancelled_at IS NULL AND COALESCE(g.paid_method,'')<>'Pago de prueba' AND p.min_shelf_days>0`,now-30*DAY));
  const findings = [];
  const short = rows.filter(r=>r.accepted_qty>0 && r.seen_expiry && r.seen_expiry<r.received_at+r.min_shelf_days*DAY);
  if (short.length) findings.push(`Se aceptó producto con menos vida útil que la mínima en pedidos ${[...new Set(short.map(r=>r.order_id))].join(', ')}.`);
  const mismatch = rows.filter(r=>r.lot_mismatch);
  if (mismatch.length) findings.push(`El vencimiento declarado no coincide con el empaque: ${[...new Set(mismatch.map(r=>`N.° ${r.order_id} (${r.supplier_name})`))].join(', ')}.`);
  const noLot = rows.filter(r=>!r.lot_code);
  if (noLot.length) findings.push(`${contar(noLot.length, 'línea recibida', 'líneas recibidas')} sin lote registrado.`);
  const unchecked = rows.filter(r=>r.auto_conform);
  if (unchecked.length*2>rows.length && rows.length>=4) findings.push('Más de la mitad de las recepciones se cerraron sin verificación del comprador.');
  return findings.join(' ');
}

async function probeSealed(db, now) {
  const rounds = await all(q(db,`SELECT * FROM manchas WHERE stage IN ('adjudicada','sin_oferta') AND closed_at>?`,now-60*DAY));
  const findings = [];
  for (const round of rounds) {
    const [bids, demands] = await Promise.all([
      all(q(db,'SELECT * FROM mancha_bids WHERE mancha_id=?',round.id)),
      all(q(db,'SELECT * FROM mancha_demands WHERE mancha_id=?',round.id)),
    ]);
    if (bids.some(b=>b.created_at>round.bids_close)) findings.push(`Ronda ${round.id}: una oferta entró fuera de plazo.`);
    if (round.stage!=='adjudicada') continue;
    const expected = adjudicar(bids.map(b=>({...b,tiers:JSON.parse(b.tiers)})),demands)[0];
    if (!expected || expected.puja.id!==round.winner_bid || expected.precio!==round.final_price) {
      findings.push(`Ronda ${round.id}: el ganador o el precio no corresponden a la regla pública.`);
    }
  }
  return findings.join(' ');
}

async function probeSupport(db, now) {
  const row = await q(db,`SELECT COUNT(*) AS n FROM assistance_requests WHERE status<>'en_espera' AND created_at BETWEEN ? AND ?
    AND COALESCE(first_reply_at,?)-created_at>?`,now-30*DAY,now,now,HORAS_PRIMERA_RESPUESTA*HOUR).first();
  return row.n ? `${contar(row.n, 'consulta', 'consultas')} sin primera respuesta dentro de ${HORAS_PRIMERA_RESPUESTA} horas.` : '';
}

const RUNNERS = { 1: probePrices, 2: probeOrder, 3: probeOnboarding, 4: probeReconciliation, 5: probeLots, 6: probeSealed, 7: probeSupport };

export async function runProbe(db, probe, now) {
  const { founder,target } = SONDEOS[probe-1];
  const finding = await RUNNERS[probe](db,now);
  const record = { id:uid(),probe,founder_no:founder,target,result:finding ? 'hallazgo' : 'ok',finding:finding || null,created_at:now };
  await q(db,`INSERT INTO audits(id,probe,founder_no,target,result,finding,created_at) VALUES(?,?,?,?,?,?,?)`,...Object.values(record)).run();
  return record;
}

// ---------------------------------------------------------------- S4: inteligencia y propuestas

const scenarios = [
  ['E1','Paso a paso','Mercado abierto y adopción lenta. Priorizar la vía asistida y la captación de oferta.'],
  ['E2','Viento a favor','Mercado abierto y adopción acelerada. Evaluar P2, P3 y P7 cuando se cumplan sus condiciones.'],
  ['E3','Cuesta arriba','Entrante con capacidad logística y adopción lenta. Reforzar la neutralidad y vigilar proveedores ancla.'],
  ['E4','Carrera','Entrante y adopción acelerada. Adelantar captación en Lima Centro y evaluar P4 con límites de concentración.'],
];

export async function s4Overview(db, now, saveReview = false) {
  if (saveReview) await applyCuration(db,now);
  const times = period(now);
  const [panel, prices, shares, signals, proposals, votes, weekly, accuracy] = await Promise.all([
    scorecard(db,now),
    all(q(db,`SELECT p.category,AVG(100.0*(c.new_price-c.old_price)/c.old_price) AS change
      FROM price_changes c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
      WHERE c.changed_at BETWEEN ? AND ? GROUP BY p.category ORDER BY p.category`,now-30*DAY,now)),
    concentrations(db,now), all(q(db,'SELECT * FROM s4_signals ORDER BY created_at DESC LIMIT 60')),
    all(q(db,'SELECT * FROM proposals ORDER BY id')), all(q(db,'SELECT * FROM votes ORDER BY founder_no')),
    Promise.all([
      q(db,`SELECT COUNT(DISTINCT c.order_id) AS total,COUNT(DISTINCT CASE WHEN a.business_category='panaderia' THEN c.order_id END) AS bakeries
        FROM closed_lines c JOIN accounts a ON a.id=c.buyer_id
        WHERE c.closed_at BETWEEN ? AND ? AND a.business_category IS NOT NULL`,times.weekStart,now).first(),
      all(q(db,`SELECT s.category,COUNT(DISTINCT s.id) AS active
        FROM suppliers s JOIN closed_lines c ON s.id=c.supplier_id
        WHERE s.enabled=1 AND c.closed_at BETWEEN ? AND ? GROUP BY s.category`,times.weekStart,now)),
      q(db,`SELECT COUNT(*) AS n FROM suppliers WHERE status='en_revision'`).first(),
    ]),
    accuracySummary(db),
  ]);
  const val = n => panel.indicators.find(row=>row.n===n)?.value ?? null;
  if (saveReview) await db.batch([
    q(db,`INSERT INTO strategy_reviews VALUES(?,?,?,?,?) ON CONFLICT(week) DO UPDATE SET
      bakery_pct=excluded.bakery_pct,active_groceries=excluded.active_groceries,
      active_packages=excluded.active_packages,curation_red=excluded.curation_red`,
      times.monday,ratio(weekly[0].bakeries,weekly[0].total),weekly[1].find(r=>r.category==='abarrotes')?.active??0,
      weekly[1].find(r=>r.category==='envases')?.active??0,Number(weekly[2].n>0)),
    q(db,`INSERT INTO adoption_reviews VALUES(?,?,?,?) ON CONFLICT(month) DO UPDATE SET
      activation=excluded.activation,repeat_pct=excluded.repeat_pct,interventions=excluded.interventions`,
      times.month,val(2),val(3),val(12)??0),
  ]);
  const [weeks,months,adoptionHistory] = (await db.batch([
    q(db,'SELECT * FROM strategy_reviews WHERE week>=? AND week<=? ORDER BY week DESC',
      new Date((times.weekStart-7*7*DAY)*1000).toISOString().slice(0,10),times.monday),
    q(db,'SELECT * FROM coverage_reviews WHERE month<=? ORDER BY month DESC LIMIT 3',times.month),
    q(db,'SELECT * FROM adoption_reviews WHERE month IN (?,?) ORDER BY month DESC',times.month,times.previousMonth),
  ])).map(row=>row.results);
  const earliest = new Date(Date.UTC(times.y,times.m-2,1)).toISOString().slice(0,7);
  const activation = val(2);
  const triggered = {
    P1: weeks.length===8 && weeks.every(w=>w.bakery_pct>30),
    P3: activation!==null && accuracy.hit!==null && activation>=40 && accuracy.hit>=60,
    P4: shares.length>0 && shares.every(r=>r.share<30),
    P6: weeks.length===8 && ['active_groceries','active_packages'].some(field=>weeks.every(w=>w[field]>50 && w.curation_red)),
    P7: months.length===3 && months[2].month===earliest && months.every(r=>r.covered>=17) &&
      adoptionHistory.length===2 && adoptionHistory.every(r=>r.activation>=40 && r.repeat_pct>=30) && val(12)<=1,
    P8: false,
  };
  const detail = {
    P3: `Activación ${activation===null?'sin datos':`${activation.toFixed(1)} %`} (meta ≥40 %); acierto del pronóstico ${accuracy.hit===null?'sin datos':`${accuracy.hit} %`} (meta ≥60 %).`,
    P4: shares.length ? `Mayor participación: ${shares[0].name} con ${shares[0].share.toFixed(1)} % (límite 30 %).` : null,
    P7: `${months.filter(r=>r.covered>=17).length} de 3 revisiones con cobertura. ${adoptionHistory.filter(r=>r.activation>=40 && r.repeat_pct>=30).length} de 2 meses de adopción sobre las metas.`,
  };
  return {
    scenarios, signals, now, accuracy,
    sensors: DIMENSIONES.map((dimension)=>{
      const { id, nombre, founder } = dimension;
      const value = ({
        D1:prices.length ? prices.map(p=>`${p.category}: ${p.change.toFixed(1)} % en los últimos 30 días`).join('; ') : null,
        D2:shares.length ? `${shares[0].name}: ${shares[0].share.toFixed(1)} % de ventas en ${shares[0].category}` : null,
        D4:activation===null ? null : `Activación ${activation.toFixed(1)} %; recompra ${val(3)?.toFixed(1)??'sin datos'}${val(3)===null?'':' %'}`,
      })[id] ?? signals.find(s=>s.dimension===id)?.event ?? null;
      return { id,name:nombre,founder,detail:value,state:id==='D2'&&shares[0]?.share>=25?'alerta':value?'observado':'sin_datos' };
    }),
    proposals: proposals.map(p=>({ ...p,trigger:triggered[p.id] ?? (p.evidence ? p.status==='disparador_cumplido' : null),
      triggerDetail:detail[p.id] ?? null, votes:votes.filter(v=>v.proposal_id===p.id) })),
  };
}

export async function castVote(db, proposal, founder, vote, now) {
  const eligible = ['P3','P5'].includes(proposal) ? 4 : 5;
  const results = await db.batch([
    q(db,`INSERT INTO votes(proposal_id,founder_no,vote,at)
      SELECT id,?,?,? FROM proposals WHERE id=? AND status NOT IN ('aprobada','descartada')
      ON CONFLICT(proposal_id,founder_no) DO NOTHING`,founder,vote,now,proposal),
    q(db,`UPDATE proposals SET status=CASE
      WHEN (SELECT COUNT(*) FROM votes WHERE proposal_id=? AND vote=1)>=4+touches_core THEN 'aprobada'
      WHEN ?-(SELECT COUNT(*) FROM votes WHERE proposal_id=? AND vote=0)<4+touches_core THEN 'descartada'
      ELSE 'votacion' END,updated_at=? WHERE id=? AND status NOT IN ('aprobada','descartada')`,proposal,eligible,proposal,now,proposal),
  ]);
  return results[0].meta.changes;
}

// ---------------------------------------------------------------- S5: protocolos

export async function listProtocols(db) {
  const [protocols, votes] = await Promise.all([
    all(q(db,'SELECT * FROM protocols ORDER BY id')), all(q(db,'SELECT * FROM protocol_votes ORDER BY founder_no')),
  ]);
  return protocols.map(p=>({ ...p, votes:votes.filter(v=>v.protocol_id===p.id) }));
}

function setValidity(db, days, now, actor) {
  return q(db,`INSERT INTO settings(key,value,updated_at,updated_by) VALUES('vigencia_dias',?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=excluded.updated_by`,String(days),now,actor);
}

export async function voteProtocol(db, id, founder, vote, now, actor) {
  const protocol = await q(db,'SELECT * FROM protocols WHERE id=?',id).first();
  if (!protocol || protocol.status==='activo') return null;
  if (protocol.status==='rechazado') {
    await db.batch([q(db,'DELETE FROM protocol_votes WHERE protocol_id=?',id), q(db,"UPDATE protocols SET status='inactivo' WHERE id=?",id)]);
  }
  const inserted = await q(db,`INSERT INTO protocol_votes(protocol_id,founder_no,vote,at) VALUES(?,?,?,?)
    ON CONFLICT(protocol_id,founder_no) DO NOTHING`,id,founder,vote,now).run();
  if (!inserted.meta.changes) return null;
  const count = await q(db,`SELECT COALESCE(SUM(vote=1),0) AS yes,COALESCE(SUM(vote=0),0) AS no FROM protocol_votes WHERE protocol_id=?`,id).first();
  const status = count.yes>=protocol.required ? 'activo' : 5-count.no<protocol.required ? 'rechazado' : 'inactivo';
  const writes = [q(db,'UPDATE protocols SET status=?,updated_at=?,activated_at=CASE WHEN ?=\'activo\' THEN ? ELSE activated_at END WHERE id=?',status,now,status,now,id)];
  if (status==='activo' && id==='nino') {
    writes.push(setValidity(db,VIGENCIA_NINO_DIAS,now,actor));
    writes.push(q(db,`INSERT INTO announcements(id,audience,title,body,created_at,expires_at,created_by) VALUES(?,'todos',?,?,?,?,?)`,
      uid(),'Protocolo El Niño activado',`Desde hoy los precios se confirman cada ${VIGENCIA_NINO_DIAS} días. Revisa alternativas y fechas de entrega antes de pedir.`,now,now+30*DAY,actor));
  }
  await db.batch(writes);
  return { status, yes:count.yes, no:count.no };
}

export async function deactivateProtocol(db, id, now, actor) {
  const protocol = await q(db,"SELECT * FROM protocols WHERE id=? AND status='activo'",id).first();
  if (!protocol) return false;
  const writes = [
    q(db,'DELETE FROM protocol_votes WHERE protocol_id=?',id),
    q(db,"UPDATE protocols SET status='inactivo',activated_at=NULL,updated_at=? WHERE id=?",now,id),
  ];
  if (id==='nino') writes.push(setValidity(db,VIGENCIA_DIAS,now,actor));
  await db.batch(writes);
  return true;
}

// ---------------------------------------------------------------- S2: oscilaciones, mecanismos y reunión

async function capacityLoad(db, now) {
  const { weekStart } = period(now);
  return all(q(db,`SELECT s.id,s.name,s.weekly_capacity,COUNT(g.order_id) AS orders FROM suppliers s
    LEFT JOIN order_suppliers g ON g.supplier_id=s.id AND g.cancelled_at IS NULL
      AND g.order_id IN (SELECT id FROM orders WHERE created_at BETWEEN ? AND ?)
    WHERE s.weekly_capacity IS NOT NULL AND s.enabled=1 GROUP BY s.id`,weekStart,now));
}

export async function detectOscillations(db, now) {
  const { week } = period(now);
  const { vigencia } = await settings(db);
  const [products, demanded, stale, review, load, waiting, claims] = await Promise.all([
    coverage(db,now),
    all(q(db,`SELECT DISTINCT o.product_id FROM closed_lines c JOIN offers o ON o.id=c.offer_id WHERE c.closed_at>?`,now-30*DAY)),
    all(q(db,`SELECT s.id,s.name,COUNT(*) AS n FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE o.enabled=1 AND s.enabled=1 AND p.active=1 AND (o.confirmed_at IS NULL OR o.confirmed_at<=?) GROUP BY s.id HAVING n>=3`,now-vigencia*DAY)),
    all(q(db,`SELECT id,name,reviewed_at FROM suppliers WHERE status='en_revision'`)),
    capacityLoad(db,now),
    q(db,`SELECT COUNT(*) AS n FROM assistance_requests WHERE week=? AND status='en_espera'`,week).first(),
    all(q(db,`SELECT c.id,c.order_id,s.name FROM claims c JOIN suppliers s ON s.id=c.supplier_id
      WHERE c.closed_at IS NULL AND c.responded_at IS NULL AND c.opened_at<=?`,now-PLAZO_DESCARGO_U2_H*HOUR)),
  ]);
  const wanted = new Set(demanded.map(r=>r.product_id));
  const found = [];
  for (const p of products.filter(p=>p.anchor && p.active && p.offers<2 && wanted.has(p.id))) {
    found.push(['M1','U1 y U2',`${p.name}: hay compradores pero solo ${contar(p.offers, 'oferta vigente', 'ofertas vigentes')}.`,`m1:${p.id}:${week}`]);
  }
  for (const s of review) found.push(['M2','U2',`${s.name} está en revisión de curaduría y sigue vendiendo.`,`m2:${s.id}:${s.reviewed_at}`]);
  for (const s of stale) found.push(['M3','U2 y U3',`${s.name} tiene ${s.n} ofertas vencidas que dejaron el comparador.`,`m3:${s.id}:${week}`]);
  for (const s of load.filter(s=>s.orders>s.weekly_capacity)) found.push(['M6','U3 y U2',`${s.name} recibió ${s.orders} pedidos y declaró capacidad para ${s.weekly_capacity}.`,`m6:${s.id}:${week}`]);
  if (waiting.n) found.push(['M7','U1 y servicios',`${contar(waiting.n, 'solicitud', 'solicitudes')} en lista de espera: se superó el cupo de ${CUPO_ASISTIDA_SEMANA}.`,`m7:${week}`]);
  for (const c of claims) found.push(['M8','U1 y U2',`El reclamo del pedido N.° ${c.order_id} espera el descargo de ${c.name} hace más de ${PLAZO_DESCARGO_U2_H} h.`,`m8:${c.id}`]);
  if (found.length) {
    await db.batch(found.map(([mechanism,units,description,fingerprint])=>q(db,`INSERT OR IGNORE INTO oscillations(id,mechanism,units,description,detected_at,fingerprint)
      VALUES(?,?,?,?,?,?)`,uid(),mechanism,units,description,now,fingerprint)));
  }
  return all(q(db,'SELECT * FROM oscillations ORDER BY resolved_at IS NOT NULL,detected_at DESC LIMIT 80'));
}

export async function mechanismStatus(db, now) {
  const times = period(now);
  const [products, review, fresh, changes, attempts, load, cupo, claims] = await Promise.all([
    coverage(db,now),
    q(db,`SELECT COUNT(*) AS n FROM suppliers WHERE status='en_revision' OR (status='activo' AND rating>0 AND rating<?)`,CALIFICACION_REVISION_DECIMAS).first(),
    q(db,`SELECT COUNT(*) AS total,COUNT(CASE WHEN ${valid} THEN 1 END) AS available FROM offers o JOIN suppliers s ON s.id=o.supplier_id
      JOIN products p ON p.id=o.product_id WHERE s.enabled=1 AND o.enabled=1 AND p.active=1`,...freshness(now)).first(),
    q(db,'SELECT COUNT(*) AS n,COUNT(CASE WHEN effective_at>? THEN 1 END) AS pending FROM ranking_changes',now).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN reason='cart_offer_changed' THEN 1 END) AS errors FROM checkout_attempts WHERE at BETWEEN ? AND ?`,times.monthStart,now).first(),
    capacityLoad(db,now),
    q(db,`SELECT COUNT(CASE WHEN status<>'en_espera' AND topic IN ('registro','primer_pedido') THEN 1 END) AS used,
      COUNT(CASE WHEN status='en_espera' THEN 1 END) AS waiting FROM assistance_requests WHERE week=?`,times.week).first(),
    q(db,`SELECT COUNT(*) AS n,COUNT(CASE WHEN ?-opened_at>? THEN 1 END) AS late FROM claims WHERE closed_at IS NULL`,now,PLAZO_RECLAMO_U1_H*HOUR).first(),
  ]);
  const red = products.filter(p=>p.anchor && p.active && p.offers<2).length;
  const green = products.filter(p=>p.anchor && p.active && p.offers>=3).length;
  const anchors = products.filter(p=>p.anchor && p.active).length;
  const freshPct = ratio(fresh.available,fresh.total);
  const errorPct = ratio(attempts.errors,attempts.n);
  const over = load.filter(s=>s.orders>s.weekly_capacity).length;
  const live = {
    M1: [`${green} de ${anchors} productos en verde y ${red} en rojo`, red===0],
    M2: [`${contar(review.n, 'proveedor', 'proveedores')} en revisión o bajo 3.5`, review.n===0],
    M3: [freshPct===null?'sin ofertas':`${freshPct.toFixed(0)} % de ofertas vigentes`, freshPct===null || freshPct>=90],
    M4: [`${contar(changes.n, 'cambio anunciado', 'cambios anunciados')}, ${changes.pending} por entrar en vigor`, true],
    M5: [errorPct===null?'Sin intentos de compra este mes':`${errorPct.toFixed(1)} % de intentos frenados por cambio de precio`, errorPct===null || errorPct<0.5],
    M6: [`${contar(over, 'proveedor', 'proveedores')} sobre su capacidad esta semana`, over===0],
    M7: [`${cupo.used} de ${CUPO_ASISTIDA_SEMANA} cupos usados, ${cupo.waiting} en espera`, cupo.waiting===0],
    M8: [`${contar(claims.n, 'reclamo abierto', 'reclamos abiertos')}, ${claims.late} fuera de plazo`, claims.late===0],
  };
  return MECANISMOS.map(m=>({ ...m, value:live[m.id][0], ok:live[m.id][1] }));
}

export async function listMeetings(db) {
  return all(q(db,'SELECT * FROM s2_meetings ORDER BY week DESC LIMIT 12'));
}

// ---------------------------------------------------------------- Sala de mando

const task = (label, count, link, urgent = false) => ({ label, count, link, urgent: urgent && count > 0 });

export async function commandRoom(db, account, now) {
  await campaigns(db,now);
  const alerts = await detectAlerts(db,now);
  const [panel, ops, mechanisms, oscillations, interventions, resources, audits, s4, market, protocols, founders, unit, money] = await Promise.all([
    scorecard(db,now), operational(db,now), mechanismStatus(db,now), detectOscillations(db,now),
    all(q(db,'SELECT * FROM interventions WHERE closed_at IS NULL ORDER BY created_at DESC LIMIT 20')),
    all(q(db,'SELECT * FROM resource_allocations ORDER BY id DESC LIMIT 40')),
    all(q(db,'SELECT * FROM audits ORDER BY created_at DESC,id DESC LIMIT 100')),
    s4Overview(db,now), marketContext(db), listProtocols(db),
    all(q(db,`SELECT founder_no,name FROM accounts WHERE role='admin' AND founder_no IS NOT NULL`)),
    q(db,`SELECT
      (SELECT COUNT(*) FROM claims WHERE closed_at IS NULL) AS claims,
      (SELECT COUNT(*) FROM assistance_requests WHERE closed_at IS NULL AND attended_at IS NULL AND status='pendiente') AS support,
      (SELECT COUNT(*) FROM complaints WHERE status='abierta') AS complaints,
      (SELECT COUNT(*) FROM suppliers WHERE status='pendiente') AS applications,
      (SELECT COUNT(*) FROM suppliers WHERE status='en_revision') AS review,
      (SELECT COUNT(*) FROM homologations WHERE result IN ('revision','no_reconocido') AND reviewed_at IS NULL) AS homologations,
      (SELECT COUNT(*) FROM campaigns WHERE status<>'cerrada') AS campaigns,
      (SELECT COUNT(*) FROM campaign_tasks WHERE done_at IS NULL) AS tasks,
      (SELECT COUNT(*) FROM manchas WHERE stage IN ('demanda','ofertas','confirmacion')) AS rounds,
      (SELECT COUNT(*) FROM invites WHERE status='nueva') AS invites`).first(),
    q(db,`SELECT
      (SELECT COALESCE(-SUM(amount),0) FROM commission_ledger WHERE kind IN ('cargo','devolucion') AND at>=?) AS commission,
      (SELECT COALESCE(SUM(amount),0) FROM commission_ledger WHERE kind='recarga' AND at>=?) AS recharges,
      (SELECT COALESCE(SUM(amount),0) FROM subscription_payments WHERE month=?) AS subscriptions,
      (SELECT COUNT(*) FROM (SELECT supplier_id FROM commission_ledger GROUP BY supplier_id HAVING SUM(amount)<=0)) AS empty`,
      period(now).monthStart,period(now).monthStart,period(now).month).first(),
  ]);
  const [taskRows, meetings] = await Promise.all([
    all(q(db,`SELECT t.founder_no,COUNT(*) AS n FROM campaign_tasks t WHERE t.done_at IS NULL GROUP BY t.founder_no`)),
    listMeetings(db),
  ]);
  const { week, month } = period(now);
  const openAlerts = alerts.filter(a=>a.status==='abierta');
  const latestProbe = SONDEOS.map(s=>({ ...s, last:audits.find(a=>a.probe===s.probe) ?? null }));
  const duePro = (founder) => latestProbe.filter(s=>s.founder===founder && (!s.last || now-s.last.created_at>14*DAY)).length;
  const openOscillations = oscillations.filter(o=>!o.resolved_at);
  const votable = s4.proposals.filter(p=>['disparador_cumplido','votacion'].includes(p.status));
  const unmet = (founder) => [...panel.indicators, ...ops].filter(i=>i.founder===founder && (i.zone==='accion' || i.zone==='alerta' || i.zone==='amenaza')).length;
  const campaignTasks = (founder) => taskRows.find(t=>t.founder_no===founder)?.n ?? 0;
  const meetingDone = meetings.some(m=>m.week===week);
  const resourceReview = await q(db,'SELECT month FROM coverage_reviews WHERE month=?',month).first();
  const specific = {
    1: [task('Reclamos por conducir (48 h)',unit.claims,'/gestion/reclamos',true), task('Consultas sin atender',unit.support,'/gestion/atencion',true),
      task('Quejas y sugerencias',unit.complaints,'/gestion/atencion'), task('Cocinas y proveedores invitados',unit.invites,'/gestion/campanas')],
    2: [task('Altas de proveedor por curar',unit.applications,'/gestion/proveedores',true), task('Proveedores en revisión',unit.review,'/gestion/proveedores'),
      task('Oscilaciones por resolver',openOscillations.length,'/gestion/coordinacion'), task('Rondas de mancha en curso',unit.rounds,'/gestion/manchas')],
    3: [task('Productos por homologar a mano',unit.homologations,'/gestion/catalogo',true), task('Fuentes del mercado sin actualizar',market.sources.filter(s=>!s.ok).length,'/gestion/entorno'),
      task('Propuestas con disparador cumplido',s4.proposals.filter(p=>p.trigger && !['aprobada','descartada'].includes(p.status)).length,'/gestion/entorno')],
    4: [task('Proveedores sin saldo',money.empty,'/gestion/finanzas'), task('Alertas de datos o plataforma',openAlerts.filter(a=>a.signal===3).length,'/gestion/algedonico',true)],
    5: [task('Intervenciones abiertas',interventions.length,'/gestion/recursos'), task('Revisión mensual de recursos pendiente',resourceReview?0:1,'/gestion/recursos'),
      task('Hallazgos sin corregir',audits.filter(a=>a.result==='hallazgo' && !a.corrected_at).length,'/gestion/sondeos')],
  };
  const founderCards = FUNDADORES.map(f=>{
    const tasks = [
      ...specific[f.n],
      task('Indicadores fuera de meta a tu cargo',unmet(f.n),'/gestion/indicadores'),
      task('Tareas de campaña asignadas',campaignTasks(f.n),'/gestion/campanas'),
      task('Sondeos que te toca ejecutar',duePro(f.n),'/gestion/sondeos'),
      ...(f.n<=3 ? [task('Reunión semanal del S2 sin registrar',meetingDone?0:1,'/gestion/coordinacion')] : []),
      task('Votaciones del S5 donde falta tu voto',
        votable.filter(p=>!p.votes.some(v=>v.founder_no===f.n) && !(f.n===3 && ['P3','P5'].includes(p.id))).length +
        protocols.filter(p=>p.status==='inactivo' && p.votes.length && !p.votes.some(v=>v.founder_no===f.n)).length,'/gestion/identidad',true),
    ];
    return { ...f, name:founders.find(x=>x.founder_no===f.n)?.name ?? `Fundador ${f.n}`, tasks,
      pending:tasks.reduce((sum,t)=>sum+t.count,0), urgent:tasks.filter(t=>t.urgent).length };
  });
  const zones = { meta:0, alerta:0, accion:0, amenaza:0, sin_datos:0 };
  for (const i of panel.indicators) zones[i.zone ?? 'sin_datos'] += 1;
  const latestResource = ['RA1','RA2','RA3','RA4'].map(r=>resources.find(x=>x.resource===r)).filter(Boolean);
  const units = [
    { id:'U1', founder:1, name:'Éxito del Comprador', open:[['Reclamos abiertos',unit.claims],['Campañas activas',unit.campaigns],['Consultas pendientes',unit.support]] },
    { id:'U2', founder:2, name:'Éxito del Proveedor', open:[['Altas pendientes',unit.applications],['En revisión',unit.review],['Rondas de mancha',unit.rounds]] },
    { id:'U3', founder:3, name:'Analítica y Riesgo de Mercado', open:[['Por homologar',unit.homologations],['Señales activas',market.signals.length],['Acierto del pronóstico',s4.accuracy.hit===null?'—':`${s4.accuracy.hit} %`]] },
  ].map(u=>({ ...u, indicators:[...panel.indicators,...ops].filter(i=>i.unit===u.id).map(({ n,id,name,display,zone:z,target })=>({ id:id ?? n,name,display,zone:z,target })),
    resources:latestResource.map(r=>({ resource:r.resource, pct:r[`${u.id.toLowerCase()}_pct`], commitment:r.commitment })) }));
  return {
    now, week, me:account.founder_no ?? null, founders:founderCards, units,
    shared:{ founder:4, commission:money.commission, recharges:money.recharges, subscriptions:money.subscriptions, empty:money.empty },
    s2:{ mechanisms, open:openOscillations.length, lastMeeting:meetings[0] ?? null, meetingDone },
    s3:{ zones, interventions:interventions.length, resources:latestResource, openAlerts:openAlerts.length },
    s3x:{ probes:latestProbe, findings:audits.filter(a=>a.result==='hallazgo' && !a.corrected_at).length },
    s4:{ signals:market.signals.slice(0,4), accuracy:s4.accuracy, sources:market.sources,
      proposals:s4.proposals.filter(p=>p.trigger || votable.includes(p)).map(({ id,title,status })=>({ id,title,status })) },
    s5:{ algedonic:openAlerts.filter(a=>a.level==='S5').length, protocols, votes:votable.length },
  };
}
