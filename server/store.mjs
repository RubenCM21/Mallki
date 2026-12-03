// Lecturas del catálogo, el carrito, los pedidos y el tablero.
import { aplicarPuntosBasicos } from '../src/shared/dinero.ts';
import { COMISION_PB, PLAZO_DESCARGO_U2_H, PLAZO_RECLAMO_U1_H, VIGENCIA_DIAS } from '../src/shared/reglas.ts';
import { faltaParaEnvioGratis, faltaParaMinimo, fechaPrevista, flete } from '../src/shared/entrega.ts';
import { ordenar } from '../src/shared/ranking.ts';
import { ficha } from '../src/shared/catalogo.ts';

export const DAY = 86400;
export const vigenciaSql = `86400*COALESCE((SELECT CAST(value AS INTEGER) FROM settings WHERE key='vigencia_dias'),${VIGENCIA_DIAS})`;
/** Oferta visible: habilitada, proveedor habilitado y precio confirmado dentro de la vigencia. */
export const valid = `o.enabled=1 AND s.enabled=1 AND o.confirmed_at>?-${vigenciaSql} AND o.confirmed_at<=?`;
export const freshness = (now) => [now, now];
export const all = async (query) => (await query.all()).results;

export async function settings(db) {
  const rows = await all(db.prepare('SELECT key,value FROM settings'));
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const vigencia = Number(map.vigencia_dias) || VIGENCIA_DIAS;
  return { vigencia, nino: vigencia < VIGENCIA_DIAS };
}

export const TERM_FIELDS = `t.delivery_days,t.window_text,t.cutoff_hour,t.freight,t.free_from,t.min_order,t.delivery_mode,
  t.zones,t.district,t.address,t.payment_methods,t.returns_policy,t.sanitary_registry,t.packing_note,t.response_hours`;
const termKeys = TERM_FIELDS.split(',').map((f) => f.trim().slice(2));

export const offerFields = `o.id,o.product_id,o.price,o.delivery_hours,o.confirmed_at,o.enabled,o.brand,o.origin,o.description,
  o.stock,o.min_qty,o.lot_code,o.lot_expiry,o.raw_name,
  EXISTS(SELECT 1 FROM offer_photos ph WHERE ph.offer_id=o.id) AS has_photo,
  s.name AS supplier,s.id AS supplier_id,s.rating,s.status AS supplier_status,s.ruc,s.weekly_capacity,
  p.name AS product,p.pack,p.eco,p.category,p.sku,p.package,p.weight_kg,p.min_shelf_days,p.content,p.unit,
  ${TERM_FIELDS}`;
export const offerJoin = `offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
  LEFT JOIN supplier_terms t ON t.supplier_id=s.id`;

export function lima(now) {
  const date = new Date((now - 18000) * 1000);
  const monday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - (date.getUTCDay() + 6) % 7) / 1000 + 18000;
  return { monday };
}

/** Historial de cumplimiento de cada proveedor, usado en «¿Por qué aparece aquí?». */
export async function supplierStats(db, now) {
  const [deliveries, claims, ratings] = (await db.batch([
    db.prepare(`SELECT g.supplier_id,COUNT(*) AS received,
        COUNT(CASE WHEN g.reception='conforme' THEN 1 END) AS conform,
        COUNT(CASE WHEN g.promised_at IS NOT NULL AND g.delivered_at IS NOT NULL THEN 1 END) AS timed,
        COUNT(CASE WHEN g.promised_at IS NOT NULL AND g.delivered_at<=g.promised_at THEN 1 END) AS on_time
      FROM order_suppliers g WHERE g.received_at IS NOT NULL AND g.received_at>? GROUP BY g.supplier_id`).bind(now - 180 * DAY),
    db.prepare(`SELECT supplier_id,COUNT(*) AS claims,COUNT(CASE WHEN closed_at IS NULL THEN 1 END) AS open
      FROM claims WHERE opened_at>? GROUP BY supplier_id`).bind(now - 90 * DAY),
    db.prepare('SELECT supplier_id,COUNT(*) AS n,AVG(score) AS average FROM ratings GROUP BY supplier_id'),
  ])).map((r) => r.results);
  const stats = {};
  const entry = (id) => (stats[id] ??= { received: 0, conform_pct: null, on_time_pct: null, claims90: 0, open_claims: 0, ratings: 0, average: null });
  for (const row of deliveries) {
    const s = entry(row.supplier_id);
    s.received = row.received;
    s.conform_pct = row.received ? Math.round((100 * row.conform) / row.received) : null;
    s.on_time_pct = row.timed ? Math.round((100 * row.on_time) / row.timed) : null;
  }
  for (const row of claims) Object.assign(entry(row.supplier_id), { claims90: row.claims, open_claims: row.open });
  for (const row of ratings) Object.assign(entry(row.supplier_id), { ratings: row.n, average: Math.round(row.average * 10) / 10 });
  return stats;
}

export function termsOf(row) {
  return Object.fromEntries(termKeys.map((key) => [key, row[key] ?? null]));
}

function decorate(row, stats, now) {
  return { ...row, promised_at: fechaPrevista(now, row.delivery_hours, row), stats: stats[row.supplier_id] || null };
}

export async function catalog(db, now) {
  const { monday } = lima(now);
  const [products, offers, changes] = await db.batch([
    db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id'),
    db.prepare(`SELECT ${offerFields},
        (SELECT COUNT(*) FROM order_suppliers g JOIN orders w ON w.id=g.order_id
          WHERE g.supplier_id=s.id AND g.cancelled_at IS NULL AND w.created_at BETWEEN ? AND ?) AS weekly_orders
      FROM ${offerJoin} WHERE p.active=1 AND ${valid}`).bind(monday, now, ...freshness(now)),
    db.prepare(`SELECT o.id AS offer_id,c.old_price,c.new_price,c.changed_at
      FROM price_changes c JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id
      JOIN products p ON p.id=o.product_id
      WHERE p.active=1 AND ${valid} AND c.id=(SELECT MAX(id) FROM price_changes WHERE offer_id=o.id)
        AND c.new_price>c.old_price AND c.new_price=o.price ORDER BY c.changed_at DESC,o.id`).bind(...freshness(now)),
  ]);
  const [stats, config] = await Promise.all([supplierStats(db, now), settings(db)]);
  const byProduct = new Map();
  for (const row of offers.results) {
    if (!byProduct.has(row.product_id)) byProduct.set(row.product_id, []);
    byProduct.get(row.product_id).push(row);
  }
  const ordered = [...byProduct.keys()].sort((a, b) => a - b)
    .flatMap((id) => ordenar(byProduct.get(id), 1)).map((row) => decorate(row, stats, now));
  return { products: products.results, offers: ordered, changes: changes.results, now, ...config };
}

export async function cart(db, accountId, now) {
  const [version, items] = await db.batch([
    db.prepare('SELECT cart_version FROM accounts WHERE id=?').bind(accountId),
    db.prepare(`SELECT ${offerFields},c.quantity,c.seen_price,c.seen_delivery,(p.active=1 AND ${valid}) AS available
      FROM ${offerJoin} JOIN cart_items c ON o.id=c.offer_id WHERE c.buyer_id=? ORDER BY s.name,p.id`)
      .bind(...freshness(now), accountId),
  ]);
  const rows = items.results.map((row) => ({
    ...row,
    promised_at: fechaPrevista(now, row.delivery_hours, row),
    changed: row.price !== row.seen_price || row.delivery_hours !== row.seen_delivery,
    short: row.quantity < (row.min_qty || 1),
    no_stock: row.stock != null && row.quantity > row.stock,
  }));
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.supplier_id)) groups.set(row.supplier_id, { supplier_id: row.supplier_id, supplier: row.supplier, terms: termsOf(row), items: [] });
    groups.get(row.supplier_id).items.push(row);
  }
  const list = [...groups.values()].map((group) => {
    const subtotal = group.items.reduce((sum, row) => sum + row.price * row.quantity, 0);
    const hours = Math.max(...group.items.map((row) => row.delivery_hours));
    const freight = flete(subtotal, group.terms);
    return {
      ...group, subtotal, freight, total: subtotal + freight,
      free_gap: faltaParaEnvioGratis(subtotal, group.terms), min_gap: faltaParaMinimo(subtotal, group.terms),
      delivery_hours: hours, promised_at: fechaPrevista(now, hours, group.terms),
      packages: group.items.reduce((sum, row) => sum + row.quantity, 0),
      weight_kg: Math.round(group.items.reduce((sum, row) => sum + (row.weight_kg ?? ficha(row.product_id)?.pesoKg ?? 0) * row.quantity, 0) * 10) / 10,
    };
  });
  const totals = list.reduce((acc, g) => ({ subtotal: acc.subtotal + g.subtotal, freight: acc.freight + g.freight, total: acc.total + g.total }),
    { subtotal: 0, freight: 0, total: 0 });
  return { version: version.results[0].cart_version, items: rows, groups: list, totals, now };
}

export function stage(group) {
  if (group.cancelled_at) return 'cancelado';
  if (group.paid_at) return 'pagado';
  if (group.received_at) return group.reception === 'rechazado' ? 'rechazado' : 'por_pagar';
  if (group.status === 3) return 'por_verificar';
  if (group.status === 2) return 'en_camino';
  if (group.status === 1) return 'listo';
  return group.accepted_at ? 'preparando' : 'por_aceptar';
}

export async function orders(db, account, supplierId = null, orderId = null) {
  const supplierMode = supplierId !== null;
  const admin = account?.role === 'admin' && !supplierMode;
  const where = supplierMode ? 'g.supplier_id=?' : admin ? '?=?' : 'o.buyer_id=?';
  const who = supplierMode ? [supplierId] : admin ? [1, 1] : [account.id];
  const filter = orderId === null ? '' : ` AND o.id=${Number(orderId) | 0}`;
  const [rows, claims, ratings] = await db.batch([
    db.prepare(`SELECT o.id,o.created_at,o.address,o.receiver,o.phone,o.window_text,o.payment_method,o.notes,o.mancha_id,
        pay.reference,pay.paid_at AS order_paid_at,g.*,b.business AS buyer,b.id AS buyer_id,
        i.offer_id,i.product_name,i.pack,i.eco,i.unit_price,i.quantity,i.lot_code,i.expiry,i.accepted_qty,i.seen_expiry,i.issue,
        p.id AS product_id,p.min_shelf_days,p.sku,o2.brand,t.payment_methods,t.delivery_mode,s.phone AS supplier_phone,
        o.created_at AS created
      FROM orders o JOIN accounts b ON b.id=o.buyer_id
      JOIN order_suppliers g ON g.order_id=o.id
      JOIN suppliers s ON s.id=g.supplier_id
      LEFT JOIN supplier_terms t ON t.supplier_id=g.supplier_id
      JOIN order_items i ON i.order_id=o.id AND i.supplier_id=g.supplier_id
      JOIN offers o2 ON o2.id=i.offer_id JOIN products p ON p.id=o2.product_id
      LEFT JOIN payments pay ON pay.order_id=o.id
      WHERE ${where}${filter} ORDER BY o.created_at DESC,o.id DESC,g.supplier_name,i.product_name`).bind(...who),
    db.prepare(`SELECT c.*,EXISTS(SELECT 1 FROM claim_photos p WHERE p.claim_id=c.id) AS has_photo
      FROM claims c JOIN orders o ON o.id=c.order_id
      JOIN order_suppliers g ON g.order_id=c.order_id AND g.supplier_id=c.supplier_id WHERE ${where}${filter}`).bind(...who),
    db.prepare(`SELECT r.order_id,r.supplier_id,r.score,r.comment FROM ratings r JOIN orders o ON o.id=r.order_id
      JOIN order_suppliers g ON g.order_id=r.order_id AND g.supplier_id=r.supplier_id WHERE ${where}${filter}`).bind(...who),
  ]);
  const claimByGroup = new Map(claims.results.map((c) => [`${c.order_id}:${c.supplier_id}`, {
    ...c, supplier_deadline: c.opened_at + PLAZO_DESCARGO_U2_H * 3600, buyer_deadline: c.opened_at + PLAZO_RECLAMO_U1_H * 3600,
  }]));
  const ratingByGroup = new Map(ratings.results.map((r) => [`${r.order_id}:${r.supplier_id}`, { score: r.score, comment: r.comment }]));
  const byId = new Map();
  for (const row of rows.results) {
    if (!byId.has(row.id)) byId.set(row.id, {
      id: row.id, created_at: row.created, reference: row.reference, paid_at: row.order_paid_at,
      buyer: row.buyer, buyer_id: row.buyer_id, address: row.address, receiver: row.receiver, phone: row.phone,
      window_text: row.window_text, payment_method: row.payment_method, notes: row.notes, mancha_id: row.mancha_id,
      groups: {},
    });
    const order = byId.get(row.id);
    order.groups[row.supplier_id] ??= {
      id: row.supplier_id, name: row.supplier_name, delivery_hours: row.delivery_hours, status: row.status,
      freight: row.freight, promised_at: row.promised_at, accepted_at: row.accepted_at, ready_at: row.ready_at,
      dispatched_at: row.dispatched_at, delivered_at: row.delivered_at, received_at: row.received_at,
      reception: row.reception, reception_note: row.reception_note, auto_conform: row.auto_conform,
      lot_mismatch: row.lot_mismatch, paid_at: row.paid_at, paid_method: row.paid_method, paid_ref: row.paid_ref,
      charged: row.commission, cancelled_at: row.cancelled_at, cancel_reason: row.cancel_reason,
      payment_methods: row.payment_methods, delivery_mode: row.delivery_mode, supplier_phone: row.supplier_phone,
      items: [], subtotal: 0, accepted: 0, payout_held: row.payout_held,
      claim: claimByGroup.get(`${row.id}:${row.supplier_id}`) ?? null,
      rating: ratingByGroup.get(`${row.id}:${row.supplier_id}`) ?? null,
    };
    const group = order.groups[row.supplier_id];
    group.items.push({
      id: row.offer_id, product_id: row.product_id, product: row.product_name, pack: row.pack, sku: row.sku, brand: row.brand,
      price: row.unit_price, quantity: row.quantity, eco: row.eco, lot_code: row.lot_code, expiry: row.expiry,
      accepted_qty: row.accepted_qty, seen_expiry: row.seen_expiry, issue: row.issue, min_shelf_days: row.min_shelf_days,
    });
    group.subtotal += row.unit_price * row.quantity;
    group.accepted += row.unit_price * (row.accepted_qty ?? row.quantity);
  }
  return Array.from(byId.values(), (order) => {
    let total = 0;
    let freight = 0;
    let commission = 0;
    order.groups = Object.values(order.groups).map((group) => {
      const estimated = aplicarPuntosBasicos(group.accepted, COMISION_PB);
      const payable = group.cancelled_at || group.reception === 'rechazado' ? 0 : group.accepted + group.freight;
      if (!group.cancelled_at) {
        total += group.subtotal;
        freight += group.freight;
        commission += group.charged ?? estimated;
      }
      return { ...group, stage: stage(group), payable, commission: group.charged ?? estimated, net: group.accepted - (group.charged ?? estimated) };
    });
    return { ...order, total, freight, grand_total: total + freight, commission };
  });
}

export async function dashboard(db, now) {
  const from = now - 30 * DAY;
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit' })
    .formatToParts(now * 1000);
  const monthStart = Date.UTC(Number(month.find((p) => p.type === 'year').value), Number(month.find((p) => p.type === 'month').value) - 1, 1, 5) / 1000;
  const results = await db.batch([
    db.prepare('SELECT COUNT(DISTINCT buyer_id) AS n FROM closed_lines WHERE closed_at BETWEEN ? AND ?').bind(from, now),
    db.prepare(`SELECT COUNT(DISTINCT c.supplier_id) AS n FROM closed_lines c WHERE c.closed_at BETWEEN ? AND ? AND EXISTS(
        SELECT 1 FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
        WHERE p.active=1 AND s.id=c.supplier_id AND ${valid})`).bind(from, now, ...freshness(now)),
    db.prepare(`SELECT p.id,p.name,p.category,COUNT(DISTINCT CASE WHEN p.active=1 AND ${valid} THEN s.id END) AS offers
      FROM products p LEFT JOIN offers o ON o.product_id=p.id LEFT JOIN suppliers s ON s.id=o.supplier_id
      WHERE p.anchor=1 GROUP BY p.id ORDER BY p.id`).bind(...freshness(now)),
    db.prepare(`SELECT o.id,s.name AS supplier,p.name AS product,o.confirmed_at FROM offers o
      JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE p.active=1 AND ${valid} AND o.confirmed_at<=?-${vigenciaSql}+172800 ORDER BY o.confirmed_at,o.id`).bind(...freshness(now), now),
    db.prepare('SELECT SUM(amount) AS subtotal FROM closed_lines WHERE closed_at>=? GROUP BY order_id,supplier_id').bind(monthStart),
    db.prepare(`SELECT c.*,s.name AS supplier,EXISTS(SELECT 1 FROM claim_photos p WHERE p.claim_id=c.id) AS has_photo
      FROM claims c JOIN suppliers s ON s.id=c.supplier_id ORDER BY c.closed_at IS NOT NULL,c.opened_at DESC LIMIT 50`),
  ]);
  const [buyers, suppliers, coverage, expiring, monthly, claims] = results.map((r) => r.results);
  return {
    buyers: buyers[0].n, suppliers: suppliers[0].n, coverage, expiring, claims, now,
    sales: monthly.reduce((sum, line) => sum + line.subtotal, 0),
    commission: monthly.reduce((sum, line) => sum + aplicarPuntosBasicos(line.subtotal, COMISION_PB), 0),
  };
}
