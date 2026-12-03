// Centro de alertas. Cada alerta se deriva de un registro real, dice qué pasa, qué hacer y adónde ir.
// Se calculan al consultarlas; solo se guarda cuáles leyó cada cuenta y si le sirvieron.
import { POR_VENCER_DIAS, SALDO_BAJO, HORAS_AUTOCONFORME, HORAS_PRIMERA_RESPUESTA, PLAZO_DESCARGO_U2_H, PLAZO_RECLAMO_U1_H, UMBRAL_RECLAMO_S3, SEMANAS_PLAN_B, alzaPlanB } from '../src/shared/reglas.ts';
import { ficha } from '../src/shared/catalogo.ts';
import { contar } from '../src/shared/texto.ts';
import { cart, orders, settings } from './store.mjs';
import { all, DAY, HOUR, q, secondsToDay } from './http.mjs';
import { balance } from './commerce.mjs';
import { detectAlerts, scorecard, operational } from './pilot.mjs';

export const LEVELS = ['critica', 'alta', 'media', 'info'];

export const ALERT_TYPES = {
  algedonica: 'Algedónica', vigencia: 'Vigencia', precio: 'Precio', entrega: 'Entrega', recepcion: 'Recepción y pago',
  reclamo: 'Reclamo', indicador: 'Indicador', saldo: 'Saldo', mancha: 'Compra en mancha', predictivo: 'Entorno',
  calificacion: 'Calificación', ayuda: 'Ayuda', gobierno: 'Gobierno', catalogo: 'Catálogo', aviso: 'Aviso',
};

export const SIGNAL_NAMES = [
  'Error masivo de precios', 'Salida de proveedor ancla', 'Fuga de datos',
  'Oferta que exige romper la neutralidad', 'Denuncia pública de sesgo', 'Gremio que llega en bloque',
];

const date = (seconds) => secondsToDay(seconds).split('-').reverse().slice(0, 2).join('/');
const money = (cents) => `S/ ${(cents / 100).toFixed(2)}`;
const alert = (key, level, type, title, detail, link, at, extra = {}) => ({ key, level, type, title, detail, link, at, ...extra });

async function helpAlerts(db, account, now, base) {
  const [replies, complaints, notices] = await Promise.all([
    all(q(db, `SELECT r.id,MAX(m.at) AS at FROM support_messages m JOIN assistance_requests r ON r.id=m.request_id
      WHERE r.buyer_id=? AND m.author='equipo' AND m.at>? GROUP BY r.id`, account.id, now - 7 * DAY)),
    all(q(db, `SELECT id,subject,responded_at FROM complaints WHERE account_id=? AND responded_at>?`, account.id, now - 14 * DAY)),
    all(q(db, `SELECT * FROM announcements WHERE audience IN ('todos',?) AND created_at<=? AND (expires_at IS NULL OR expires_at>?)`, account.role, now, now)),
  ]);
  for (const r of replies) base.push(alert(`ayuda:${r.id}:${r.at}`, 'info', 'ayuda', 'El equipo respondió tu consulta', 'Abre la conversación para leer la respuesta.', '/ayuda', r.at));
  for (const c of complaints) base.push(alert(`queja:${c.id}`, 'info', 'ayuda', `Respondimos: ${c.subject}`, 'Tu queja o sugerencia ya tiene respuesta.', '/ayuda', c.responded_at));
  for (const n of notices) base.push(alert(`aviso:${n.id}`, 'info', 'aviso', n.title, n.body, '/alertas', n.created_at));
}

async function environmentAlerts(db, now, out, link) {
  const [signals, protocol] = await Promise.all([
    all(q(db, `SELECT * FROM market_signals WHERE active=1 AND probability*impact>=16 ORDER BY probability*impact DESC,published_on DESC LIMIT 2`)),
    q(db, `SELECT * FROM protocols WHERE id='nino' AND status='activo'`).first(),
  ]);
  if (protocol) {
    out.push(alert(`protocolo:nino:${protocol.activated_at}`, 'alta', 'predictivo', 'Protocolo El Niño activo',
      'Los precios se confirman cada 3 días. Revisa alternativas antes de que se interrumpan las rutas.', link, protocol.activated_at || now));
  }
  for (const s of signals) {
    out.push(alert(`senal:${s.id}`, 'media', 'predictivo', s.title, s.action || s.summary, link, s.fetched_at));
  }
}

async function buyerAlerts(db, account, now) {
  const out = [];
  const [list, current, config, rises, manchas, history] = await Promise.all([
    orders(db, account), cart(db, account.id, now), settings(db),
    all(q(db, `SELECT c.id,c.old_price,c.new_price,c.changed_at,p.name,s.name AS supplier,p.id AS product_id
      FROM price_changes c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id JOIN suppliers s ON s.id=o.supplier_id
      WHERE c.new_price>c.old_price AND c.changed_at>? AND c.changed_at<=? AND p.id IN (
        SELECT o2.product_id FROM closed_lines l JOIN offers o2 ON o2.id=l.offer_id WHERE l.buyer_id=? AND l.closed_at>?
      ) ORDER BY c.changed_at DESC LIMIT 6`, now - 7 * DAY, now, account.id, now - 90 * DAY)),
    all(q(db, `SELECT m.*,p.name AS product,d.confirmed_at,d.outcome FROM manchas m JOIN products p ON p.id=m.product_id
      JOIN mancha_demands d ON d.mancha_id=m.id AND d.buyer_id=? WHERE m.stage IN ('demanda','ofertas','confirmacion') OR m.closed_at>?`,
    account.id, now - 3 * DAY)),
    // Precio de hoy y de hace 13 semanas de lo que la cocina compra o tiene en el carrito.
    all(q(db, `SELECT h.product_id,h.week,h.price,p.name FROM price_history h JOIN products p ON p.id=h.product_id
      WHERE h.product_id IN (
        SELECT o2.product_id FROM closed_lines l JOIN offers o2 ON o2.id=l.offer_id WHERE l.buyer_id=? AND l.closed_at>?
        UNION SELECT o3.product_id FROM cart_items c JOIN offers o3 ON o3.id=c.offer_id WHERE c.buyer_id=?
      ) AND h.week IN (
        (SELECT MAX(week) FROM price_history WHERE product_id=h.product_id),
        (SELECT MAX(week) FROM price_history WHERE product_id=h.product_id)-?
      ) ORDER BY h.product_id,h.week`, account.id, now - 90 * DAY, account.id, SEMANAS_PLAN_B)),
  ]);

  for (const productId of new Set(history.map((h) => h.product_id))) {
    const points = history.filter((h) => h.product_id === productId);
    const pct = alzaPlanB(points);
    if (pct === null) continue;
    const last = points.at(-1);
    out.push(alert(`planb:${productId}:${last.week}`, 'alta', 'precio', `Plan B: ${last.name} subió ${pct} % en 3 meses`,
      'Ten un respaldo antes de que falte: compara otros proveedores de este producto.', `/catalogo/${productId}`, now));
  }

  for (const row of current.items) {
    const left = row.confirmed_at ? row.confirmed_at + config.vigencia * DAY - now : 0;
    if (!row.available) {
      out.push(alert(`carrito:vencida:${row.id}`, 'alta', 'vigencia', `La oferta de ${row.product} ya no está vigente`, `${row.supplier} no confirmó su precio. Elige otra oferta antes de confirmar.`, '/carrito', now));
    } else if (row.changed) {
      out.push(alert(`carrito:cambio:${row.id}:${row.price}`, 'alta', 'precio', `Cambió el precio o plazo de ${row.product}`, `Antes ${money(row.seen_price)}, ahora ${money(row.price)}. Revisa tu carrito.`, '/carrito', now));
    } else if (left <= POR_VENCER_DIAS * DAY) {
      out.push(alert(`carrito:porvencer:${row.id}:${row.confirmed_at}`, 'media', 'vigencia', `El precio de ${row.product} vence pronto`, `${row.supplier} debe confirmarlo antes del ${date(row.confirmed_at + config.vigencia * DAY)}.`, '/carrito', now));
    }
  }
  for (const r of rises) {
    const pct = Math.round(((r.new_price - r.old_price) / r.old_price) * 1000) / 10;
    out.push(alert(`alza:${r.id}`, pct >= 5 ? 'alta' : 'media', 'precio', `Subió ${r.name}: +${pct} %`, `${r.supplier} pasó de ${money(r.old_price)} a ${money(r.new_price)}. Compara alternativas.`, `/catalogo/${r.product_id}`, r.changed_at));
  }

  for (const order of list) {
    for (const g of order.groups) {
      const link = `/pedidos/${order.id}`;
      const base = `pedido:${order.id}:${g.id}`;
      const late = g.promised_at && !g.delivered_at && !g.cancelled_at && g.promised_at < now;
      if (late) out.push(alert(`${base}:atraso`, 'critica', 'entrega', `Pedido N.° ${order.id} atrasado`, `${g.name} prometió entregar el ${date(g.promised_at)}. Puedes abrir un reclamo.`, link, g.promised_at));
      else if (g.stage === 'en_camino') out.push(alert(`${base}:camino`, 'info', 'entrega', `Pedido N.° ${order.id} en camino`, `${g.name} entrega ${g.promised_at ? `hasta el ${date(g.promised_at)}` : 'pronto'}. Ten a la mano el celular para verificar.`, link, g.dispatched_at || order.created_at));
      if (g.stage === 'por_verificar') out.push(alert(`${base}:verificar`, 'alta', 'recepcion', `Verifica la entrega del pedido N.° ${order.id}`, `Revisa lote, vencimiento y cantidad. Si no respondes en ${HORAS_AUTOCONFORME} h queda como conforme.`, link, g.delivered_at));
      if (g.stage === 'por_pagar') out.push(alert(`${base}:pagar`, 'media', 'recepcion', `Paga a ${g.name}: ${money(g.payable)}`, 'Pagas directo al proveedor solo por lo que aceptaste.', link, g.received_at));
      if (g.cancelled_at && now - g.cancelled_at < 7 * DAY) out.push(alert(`${base}:cancelado`, 'alta', 'entrega', `Se canceló parte del pedido N.° ${order.id}`, g.cancel_reason || `${g.name} no atenderá el despacho.`, link, g.cancelled_at));
      if (g.received_at && !g.rating && g.reception !== 'rechazado' && now - g.received_at < 14 * DAY) out.push(alert(`${base}:calificar`, 'info', 'calificacion', `Califica a ${g.name}`, 'Tu calificación activa la curaduría de proveedores.', link, g.received_at));
      const c = g.claim;
      if (c && !c.closed_at) {
        if (now > c.buyer_deadline) out.push(alert(`reclamo:${c.id}:tarde`, 'critica', 'reclamo', `Tu reclamo del pedido N.° ${order.id} superó las ${PLAZO_RECLAMO_U1_H} h`, 'Subió a Mallki como excepción. Puedes escribirnos.', link, c.buyer_deadline));
        else out.push(alert(`reclamo:${c.id}:abierto`, 'media', 'reclamo', c.responded_at ? `${g.name} respondió tu reclamo` : `Reclamo abierto: pedido N.° ${order.id}`, c.responded_at ? c.response : `Mallki lo cierra antes del ${date(c.buyer_deadline)}.`, link, c.responded_at || c.opened_at));
      } else if (c?.closed_at && now - c.closed_at < 7 * DAY) {
        out.push(alert(`reclamo:${c.id}:cerrado`, 'info', 'reclamo', `Cerramos tu reclamo del pedido N.° ${order.id}`, c.resolution_note || 'Revisa la resolución.', link, c.closed_at));
      }
    }
  }

  for (const m of manchas) {
    const base = `mancha:${m.id}`;
    if (m.stage === 'confirmacion' && !m.confirmed_at) out.push(alert(`${base}:confirmar`, 'alta', 'mancha', `Confirma tu precio tope: ${m.product}`, `La ronda cierra el ${date(m.confirm_closes)}. Si no confirmas, no quedas obligado.`, '/mancha', m.bids_close));
    if (m.stage === 'adjudicada') out.push(alert(`${base}:resultado`, 'info', 'mancha', m.outcome === 'adjudicada' ? `Mancha adjudicada: ${m.product}` : `Mancha cerrada sin tu pedido: ${m.product}`, m.outcome === 'adjudicada' ? `Precio final ${money(m.final_price)}. Ya está en tus pedidos.` : 'No quedas obligado a comprar.', '/mancha', m.closed_at));
    if (m.stage === 'sin_oferta') out.push(alert(`${base}:sinoferta`, 'info', 'mancha', `Ronda sin adjudicación: ${m.product}`, m.note || 'Nadie queda obligado.', '/mancha', m.closed_at));
  }

  await environmentAlerts(db, now, out, '/predictivo');
  await helpAlerts(db, account, now, out);
  return out;
}

async function supplierAlerts(db, account, now) {
  const supplier = await q(db, 'SELECT * FROM suppliers WHERE account_id=?', account.id).first();
  const out = [];
  if (!supplier) return out;
  const [offers, list, funds, config, terms, rounds, plan, reviews] = await Promise.all([
    all(q(db, `SELECT o.*,p.name,p.min_shelf_days FROM offers o JOIN products p ON p.id=o.product_id WHERE o.supplier_id=? AND o.enabled=1 AND p.active=1`, supplier.id)),
    orders(db, account, supplier.id), balance(db, supplier.id), settings(db),
    q(db, 'SELECT supplier_id FROM supplier_terms WHERE supplier_id=?', supplier.id).first(),
    all(q(db, `SELECT m.*,p.name AS product,(SELECT id FROM mancha_bids b WHERE b.mancha_id=m.id AND b.supplier_id=?) AS mine
      FROM manchas m JOIN products p ON p.id=m.product_id WHERE p.category=? AND (m.stage IN ('demanda','ofertas') OR m.closed_at>?)`,
    supplier.id, supplier.category, now - 3 * DAY)),
    q(db, 'SELECT plan_id FROM subscriptions WHERE supplier_id=?', supplier.id).first(),
    all(q(db, `SELECT * FROM homologations WHERE supplier_id=? AND reviewed_at>?`, supplier.id, now - 7 * DAY)),
  ]);

  if (supplier.status === 'pendiente') out.push(alert('alta:pendiente', 'info', 'catalogo', 'Tu solicitud está en revisión', 'Completa catálogo y condiciones de entrega para acelerar la aprobación.', '/proveedor/publicar', supplier.applied_at || now));
  if (supplier.status === 'en_revision') out.push(alert(`curaduria:${supplier.reviewed_at}`, 'critica', 'calificacion', 'Tu perfil está en revisión', supplier.review_note || 'Mejora tu cumplimiento para evitar la suspensión.', '/proveedor/desempeno', supplier.reviewed_at || now));
  if (supplier.status === 'suspendido') out.push(alert(`suspendido:${supplier.reviewed_at}`, 'critica', 'calificacion', 'Tu perfil está suspendido', supplier.review_note || 'Escríbenos para revisar tu caso.', '/ayuda', supplier.reviewed_at || now));
  if (!terms) out.push(alert('condiciones', 'alta', 'catalogo', 'Completa tus condiciones de entrega', 'El comprador necesita saber flete, días de reparto y medios de pago.', '/proveedor/condiciones', now));

  for (const o of offers) {
    const until = (o.confirmed_at || 0) + config.vigencia * DAY;
    if (until <= now) out.push(alert(`vencida:${o.id}:${o.confirmed_at}`, 'alta', 'vigencia', `${o.name} salió del comparador`, 'El precio venció. Confírmalo para volver a recibir pedidos.', '/proveedor/ofertas', until));
    else if (until - now <= POR_VENCER_DIAS * DAY) out.push(alert(`porvencer:${o.id}:${o.confirmed_at}`, 'media', 'vigencia', `Confirma el precio de ${o.name}`, `Vence el ${date(until)}.`, '/proveedor/ofertas', until - POR_VENCER_DIAS * DAY));
    if (o.stock === 0) out.push(alert(`stock:${o.id}`, 'alta', 'catalogo', `Sin stock: ${o.name}`, 'Actualiza tu stock o pausa la oferta.', '/proveedor/ofertas', now));
    const minDays = o.min_shelf_days || ficha(o.product_id)?.vidaMinimaDias || 0;
    if (o.lot_expiry && minDays && o.lot_expiry < now + (minDays + 15) * DAY) out.push(alert(`lote:${o.id}:${o.lot_expiry}`, 'media', 'vigencia', `Lote por vencer: ${o.name}`, `Vence el ${date(o.lot_expiry)} y se exige llegar con ${minDays} días como mínimo.`, '/proveedor/ofertas', now));
  }

  for (const order of list) {
    for (const g of order.groups) {
      const base = `despacho:${order.id}`;
      const link = '/proveedor/pedidos';
      if (g.stage === 'por_aceptar') out.push(alert(`${base}:nuevo`, 'alta', 'entrega', `Pedido nuevo N.° ${order.id}`, `${order.buyer}, ${money(g.subtotal)}. Acéptalo para confirmar la fecha.`, link, order.created_at));
      if (g.promised_at && !g.delivered_at && !g.cancelled_at && g.promised_at < now) out.push(alert(`${base}:atraso`, 'critica', 'entrega', `Entrega atrasada: N.° ${order.id}`, `Prometiste el ${date(g.promised_at)}. Avisa una nueva fecha.`, link, g.promised_at));
      else if (['preparando', 'listo'].includes(g.stage) && g.promised_at && g.promised_at - now < DAY) out.push(alert(`${base}:hoy`, 'media', 'entrega', `Despacha hoy el pedido N.° ${order.id}`, `Entrega prometida para el ${date(g.promised_at)}.`, link, now));
      if (g.reception && g.reception !== 'conforme' && now - g.received_at < 7 * DAY) out.push(alert(`${base}:recepcion`, 'alta', 'recepcion', `Entrega ${g.reception} en el pedido N.° ${order.id}`, g.reception_note || 'El comprador registró un problema.', link, g.received_at));
      if (g.paid_at && now - g.paid_at < 3 * DAY) out.push(alert(`${base}:pagado`, 'info', 'recepcion', `Te pagaron el pedido N.° ${order.id}`, `${g.paid_method}${g.paid_ref ? `, operación ${g.paid_ref}` : ''}.`, link, g.paid_at));
      const c = g.claim;
      if (c && !c.closed_at && !c.responded_at) out.push(alert(`reclamo:${c.id}:descargo`, now > c.supplier_deadline ? 'critica' : 'alta', 'reclamo', `Responde el reclamo del pedido N.° ${order.id}`, `Tienes ${PLAZO_DESCARGO_U2_H} h para tu descargo.`, link, c.opened_at));
      if (g.rating && g.rating.score <= 3) out.push(alert(`${base}:nota`, 'media', 'calificacion', `Recibiste ${g.rating.score} de 5`, g.rating.comment || 'Revisa qué mejorar.', '/proveedor/desempeno', g.received_at));
    }
  }

  if (funds <= 0) out.push(alert(`saldo:cero:${funds}`, 'critica', 'saldo', 'Saldo de comisión agotado', 'Recarga para seguir participando en rondas nuevas.', '/proveedor/saldo', now));
  else if (funds < SALDO_BAJO) out.push(alert(`saldo:bajo:${funds}`, 'alta', 'saldo', `Saldo bajo: ${money(funds)}`, 'La comisión de 2.5 % se descuenta de este saldo.', '/proveedor/saldo', now));

  for (const m of rounds) {
    if (['demanda', 'ofertas'].includes(m.stage) && !m.mine && m.bids_close > now) out.push(alert(`ronda:${m.id}:abierta`, 'media', 'mancha', `Ronda abierta: ${m.product}`, `Envía tu oferta sellada antes del ${date(m.bids_close)}.`, '/proveedor/manchas', m.demand_closes - 2 * DAY));
    if (m.stage === 'adjudicada' && m.mine && m.winner_bid === m.mine) out.push(alert(`ronda:${m.id}:ganada`, 'alta', 'mancha', `Ganaste la ronda de ${m.product}`, 'Los pedidos ya están en tu lista de despachos.', '/proveedor/pedidos', m.closed_at));
  }
  for (const r of reviews) out.push(alert(`homologacion:${r.id}`, 'info', 'catalogo', r.result === 'aprobado' ? 'Producto homologado por el equipo' : 'Producto no homologado', r.raw, '/proveedor/publicar', r.reviewed_at));
  if (plan?.plan_id === 'analitico') await environmentAlerts(db, now, out, '/proveedor/predictivo');
  await helpAlerts(db, account, now, out);
  return out;
}

/** Alertas del equipo, cada una con el fundador que debe atenderla. */
export async function adminAlerts(db, now) {
  const algedonic = await detectAlerts(db, now);
  const [panel, ops, claims, mismatches, oscillations, audits, support, signals, homologations, applications, complaints, funds, protocols, proposals] = await Promise.all([
    scorecard(db, now), operational(db, now),
    all(q(db, `SELECT c.*,s.name AS supplier FROM claims c JOIN suppliers s ON s.id=c.supplier_id WHERE c.closed_at IS NULL`)),
    all(q(db, `SELECT g.order_id,g.supplier_name,g.received_at FROM order_suppliers g WHERE g.lot_mismatch=1 AND g.received_at>?`, now - 14 * DAY)),
    all(q(db, 'SELECT * FROM oscillations WHERE resolved_at IS NULL ORDER BY detected_at DESC LIMIT 10')),
    q(db, `SELECT COUNT(*) AS n FROM audits WHERE result='hallazgo' AND corrected_at IS NULL`).first(),
    all(q(db, `SELECT r.*,a.business FROM assistance_requests r JOIN accounts a ON a.id=r.buyer_id
      WHERE r.status<>'en_espera' AND r.first_reply_at IS NULL AND r.closed_at IS NULL AND r.attended_at IS NULL`)),
    all(q(db, 'SELECT * FROM market_signals WHERE active=1 AND probability*impact>=16 ORDER BY probability*impact DESC LIMIT 3')),
    q(db, `SELECT COUNT(*) AS n FROM homologations WHERE result IN ('revision','no_reconocido') AND reviewed_at IS NULL`).first(),
    q(db, `SELECT COUNT(*) AS n FROM suppliers WHERE status='pendiente'`).first(),
    q(db, `SELECT COUNT(*) AS n FROM complaints WHERE status='abierta'`).first(),
    all(q(db, `SELECT s.id,s.name,COALESCE(SUM(l.amount),0) AS balance FROM suppliers s LEFT JOIN commission_ledger l ON l.supplier_id=s.id
      WHERE s.status IN ('activo','en_revision') GROUP BY s.id HAVING balance<=0`)),
    all(q(db, `SELECT * FROM protocols p WHERE status='inactivo' AND EXISTS(SELECT 1 FROM protocol_votes v WHERE v.protocol_id=p.id)`)),
    all(q(db, `SELECT id,title FROM proposals WHERE status IN ('votacion','disparador_cumplido')`)),
  ]);
  const out = [];
  for (const a of algedonic.filter((x) => x.status === 'abierta')) {
    const founder = a.level === 'S5' ? 0 : a.level === 'S3' ? 5 : { U1: 1, U2: 2, U3: 3, Pagos: 4 }[a.unit];
    out.push(alert(`algedonica:${a.id}:${a.level}`, 'critica', 'algedonica', `${a.signal}. ${SIGNAL_NAMES[a.signal - 1]} (en ${a.level === 'unidad' ? a.unit : a.level})`, a.detail, '/gestion/algedonico', a.detected_at, { founder }));
  }
  for (const i of panel.indicators) {
    if (i.zone === 'accion' || i.zone === 'alerta') out.push(alert(`indicador:${i.n}:${i.zone}`, i.zone === 'accion' ? 'alta' : 'media', 'indicador', `Indicador ${i.n} fuera de meta: ${i.name}`, `Valor ${i.display}. Meta ${i.target}. ${i.todo}`, '/gestion/indicadores', now, { founder: i.founder }));
  }
  for (const i of ops) {
    if (i.zone === 'accion' || i.zone === 'alerta') out.push(alert(`operativo:${i.id}:${i.zone}`, i.zone === 'accion' ? 'alta' : 'media', 'indicador', `Operación fuera de meta: ${i.name}`, `Valor ${i.display}. Meta ${i.target}. ${i.todo}`, '/gestion/indicadores', now, { founder: i.founder }));
  }
  for (const c of claims) {
    const late = now - c.opened_at > PLAZO_RECLAMO_U1_H * HOUR;
    const big = (c.amount || 0) > UMBRAL_RECLAMO_S3;
    out.push(alert(`reclamo-equipo:${c.id}:${late}`, late || big ? 'critica' : 'media', 'reclamo', big ? 'Reclamo sobre S/ 550: excepción del S3' : late ? 'Reclamo fuera de plazo' : 'Reclamo por cerrar', `Pedido N.° ${c.order_id}, ${c.supplier}: ${c.description}`, '/gestion/reclamos', c.opened_at, { founder: big ? 5 : 1 }));
  }
  for (const m of mismatches) out.push(alert(`lote:${m.order_id}:${m.supplier_name}`, 'alta', 'vigencia', `Fecha distinta a la declarada: pedido N.° ${m.order_id}`, `${m.supplier_name} declaró un vencimiento que no coincide con el empaque.`, '/gestion/pedidos', m.received_at, { founder: 2 }));
  for (const o of oscillations) out.push(alert(`oscilacion:${o.id}`, 'media', 'gobierno', `Oscilación sin resolver (${o.mechanism})`, o.description, '/gestion/coordinacion', o.detected_at, { founder: 2 }));
  if (audits.n) out.push(alert(`auditoria:${audits.n}`, 'media', 'gobierno', `${contar(audits.n, 'hallazgo', 'hallazgos')} de sondeo sin corregir`, 'El S3 da seguimiento (indicador 15).', '/gestion/sondeos', now, { founder: 5 }));
  for (const r of support) {
    const late = now - r.created_at > HORAS_PRIMERA_RESPUESTA * HOUR;
    out.push(alert(`soporte:${r.id}:${late}`, late ? 'alta' : 'media', 'ayuda', late ? `Sin respuesta hace más de ${HORAS_PRIMERA_RESPUESTA} h` : 'Consulta nueva', `${r.business} pide atención por ${r.channel}.`, '/gestion/atencion', r.created_at, { founder: 1 }));
  }
  for (const s of signals) out.push(alert(`entorno:${s.id}`, 'media', 'predictivo', s.title, s.action || s.summary, '/gestion/entorno', s.fetched_at, { founder: 3 }));
  if (homologations.n) out.push(alert(`homologar:${homologations.n}`, 'media', 'catalogo', `${contar(homologations.n, 'producto', 'productos')} por homologar a mano`, 'La homologación automática no tuvo certeza.', '/gestion/catalogo', now, { founder: 3 }));
  if (applications.n) out.push(alert(`altas:${applications.n}`, 'alta', 'catalogo', `${contar(applications.n, 'proveedor', 'proveedores')} esperando curaduría`, 'Verifica RUC, registro sanitario, referencias y entrega.', '/gestion/proveedores', now, { founder: 2 }));
  if (complaints.n) out.push(alert(`quejas:${complaints.n}`, 'media', 'reclamo', `${contar(complaints.n, 'queja o sugerencia', 'quejas o sugerencias')} sin responder`, 'Cada una tiene una unidad responsable.', '/gestion/atencion', now, { founder: 1 }));
  for (const s of funds) out.push(alert(`saldo-proveedor:${s.id}`, 'media', 'saldo', `${s.name} sin saldo de comisión`, 'No podrá participar en rondas hasta recargar.', '/gestion/finanzas', now, { founder: 4 }));
  for (const p of protocols) out.push(alert(`protocolo:${p.id}`, 'alta', 'gobierno', `Votación abierta: ${p.title}`, p.description, '/gestion/identidad', now, { founder: 0 }));
  for (const p of proposals) out.push(alert(`propuesta:${p.id}`, 'info', 'gobierno', `Propuesta ${p.id} para decidir: ${p.title}`, 'Revisa la evidencia y vota en el Sistema 5.', '/gestion/identidad', now, { founder: 0 }));
  return out;
}

export async function alertsFor(db, account, now) {
  const raw = account.role === 'buyer' ? await buyerAlerts(db, account, now)
    : account.role === 'supplier' ? await supplierAlerts(db, account, now)
      : await adminAlerts(db, now);
  const read = new Set((await all(q(db, 'SELECT alert_key FROM alert_reads WHERE account_id=?', account.id))).map((r) => r.alert_key));
  const feedback = new Map((await all(q(db, 'SELECT alert_key,useful FROM alert_feedback WHERE account_id=?', account.id))).map((r) => [r.alert_key, !!r.useful]));
  const unique = new Map();
  for (const item of raw) if (!unique.has(item.key)) unique.set(item.key, { ...item, read: read.has(item.key), useful: feedback.get(item.key) ?? null });
  const list = [...unique.values()].sort((a, b) => Number(a.read) - Number(b.read)
    || LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || (b.at || 0) - (a.at || 0));
  return {
    alerts: list, now, types: ALERT_TYPES,
    unread: list.filter((a) => !a.read).length,
    urgent: list.filter((a) => !a.read && (a.level === 'critica' || a.level === 'alta')).length,
  };
}
