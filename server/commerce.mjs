// La compra completa: carrito, confirmación, despacho con lote y vencimiento, verificación al recibir,
// pago directo al proveedor, reclamos y comisión de 2.5 % sobre lo entregado conforme.
import { aplicarPuntosBasicos } from '../src/shared/dinero.ts';
import {
  COMISION_PB, COMPENSACION_MAXIMA, DIAS_FALLAS, FALLAS_GRAVES_SUSPENDEN, HORAS_AUTOCONFORME, PLAZO_RECLAMO_U1_H,
  RECARGA_MINIMA, UMBRAL_RECLAMO_S3,
} from '../src/shared/reglas.ts';
import { fechaPrevista } from '../src/shared/entrega.ts';
import { all, cart, freshness, orders, valid } from './store.mjs';
import { clean, DAY, dayToSeconds, decodePhoto, HOUR, int, q, uid } from './http.mjs';

export const LOT_PROBLEMS = {
  vencido: 'Producto vencido', vida_corta: 'Menos vida útil que la mínima', danado: 'Empaque roto o dañado',
  distinto: 'No es el producto pedido', faltante: 'Cantidad incompleta',
};

export async function balance(db, supplierId) {
  const row = await q(db, 'SELECT COALESCE(SUM(amount),0) AS n FROM commission_ledger WHERE supplier_id=?', supplierId).first();
  return row.n;
}

export async function ledger(db, supplierId) {
  const rows = await all(q(db, 'SELECT * FROM commission_ledger WHERE supplier_id=? ORDER BY at DESC,id LIMIT 100', supplierId));
  return { balance: await balance(db, supplierId), rows, minimum: RECARGA_MINIMA };
}

/** Cierra la recepción: aceptados, comisión y cargo al saldo. */
function closeReception(db, orderId, supplierId, now) {
  return [
    q(db, `UPDATE order_suppliers SET commission=(SELECT CAST((COALESCE(SUM(unit_price*accepted_qty),0)*?+5000)/10000 AS INTEGER) FROM order_items i
        WHERE i.order_id=order_suppliers.order_id AND i.supplier_id=order_suppliers.supplier_id)
      WHERE order_id=? AND supplier_id=? AND received_at IS NOT NULL`, COMISION_PB, orderId, supplierId),
    q(db, `INSERT OR IGNORE INTO commission_ledger(id,supplier_id,kind,amount,order_id,at,note)
      SELECT 'cargo:'||order_id||':'||supplier_id,supplier_id,'cargo',-commission,order_id,?,'Comisión 2.5 % sobre lo entregado conforme'
      FROM order_suppliers WHERE order_id=? AND supplier_id=? AND commission>0`, now, orderId, supplierId),
  ];
}

/** Sin objeción en 48 h desde la entrega, la recepción queda conforme. */
export async function autoConform(db, now) {
  const due = await all(q(db, `SELECT order_id,supplier_id FROM order_suppliers g
    WHERE status=3 AND received_at IS NULL AND cancelled_at IS NULL AND delivered_at IS NOT NULL AND delivered_at<=?
      AND NOT EXISTS(SELECT 1 FROM claims c WHERE c.order_id=g.order_id AND c.supplier_id=g.supplier_id AND c.closed_at IS NULL)`,
    now - HORAS_AUTOCONFORME * HOUR));
  for (const { order_id: orderId, supplier_id: supplierId } of due) {
    await db.batch([
      q(db, 'UPDATE order_items SET accepted_qty=quantity WHERE order_id=? AND supplier_id=?', orderId, supplierId),
      q(db, `UPDATE order_suppliers SET received_at=delivered_at+?,reception='conforme',auto_conform=1
        WHERE order_id=? AND supplier_id=? AND received_at IS NULL`, HORAS_AUTOCONFORME * HOUR, orderId, supplierId),
      ...closeReception(db, orderId, supplierId, now),
    ]);
  }
  return due.length;
}

/** Tres entregas con falla grave en 30 días suspenden al proveedor (curaduría). */
export async function suspendForFailures(db, supplierId, now) {
  const row = await q(db, `SELECT COUNT(*) AS n FROM order_suppliers g WHERE g.supplier_id=? AND g.received_at>? AND (
      g.reception='rechazado' OR EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=g.order_id AND i.supplier_id=g.supplier_id
        AND i.issue IN ('vencido','vida_corta','distinto')))`, supplierId, now - DIAS_FALLAS * DAY).first();
  if (row.n < FALLAS_GRAVES_SUSPENDEN) return false;
  const reason = `M3: ${row.n} entregas con falla grave en ${DIAS_FALLAS} días`;
  await db.batch([
    q(db, `INSERT INTO supplier_events(supplier_id,from_status,to_status,reason,at)
      SELECT id,status,'suspendido',?,? FROM suppliers WHERE id=? AND status IN ('activo','en_revision')`, reason, now, supplierId),
    q(db, `UPDATE suppliers SET status='suspendido',enabled=0,review_note=?,reviewed_at=?
      WHERE id=? AND status IN ('activo','en_revision')`, reason, now, supplierId),
  ]);
  return true;
}

async function claimStatements(db, { orderId, supplierId, description, reason, amount, photo, now, automatic }) {
  const claimId = uid();
  const statements = [
    q(db, `INSERT INTO claims(id,order_id,supplier_id,description,opened_at,amount,reason,automatic)
      VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(order_id,supplier_id) DO NOTHING`,
    claimId, orderId, supplierId, description, now, amount, reason, automatic ? 1 : 0),
    q(db, 'UPDATE claims SET escalated_at=? WHERE id=? AND amount>?', now, claimId, UMBRAL_RECLAMO_S3),
  ];
  if (photo) statements.push(q(db, 'INSERT INTO claim_photos(claim_id,jpeg) SELECT id,? FROM claims WHERE id=?', photo, claimId));
  return statements;
}

async function group(db, need, account, orderId, supplierId) {
  const row = await q(db, `SELECT g.*,o.buyer_id FROM order_suppliers g JOIN orders o ON o.id=g.order_id
    WHERE g.order_id=? AND g.supplier_id=? AND o.buyer_id=?`, orderId, supplierId, account.id).first();
  need(row, 404, 'No se encontró ese despacho.');
  return row;
}

async function checkout(db, account, body, now, need, fail) {
  const key = clean(body.key, 80);
  need(key && int(body.version, 0, Number.MAX_SAFE_INTEGER), 400, 'El carrito necesita actualizarse.');
  const findOrder = () => q(db, 'SELECT id FROM orders WHERE buyer_id=? AND checkout_key=?', account.id, key).first();
  const previous = await findOrder();
  if (previous) return { status: 200, data: previous };
  const address = clean(body.address, 200);
  need(address.length >= 5, 400, 'Escribe la dirección de entrega.');
  const receiver = clean(body.receiver, 80);
  need(receiver.length >= 2, 400, 'Indica quién recibe el pedido.');
  const current = await cart(db, account.id, now);
  need(!current.groups.some((g) => g.min_gap > 0), 409, 'Un proveedor no llega a su pedido mínimo. Completa o quita esos productos.');
  need(!current.items.some((i) => i.short || i.no_stock), 409, 'Revisa las cantidades: hay un producto bajo el mínimo o sin stock suficiente.');
  let order;
  try {
    const statements = [
      q(db, `INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES(?,?,?,?) RETURNING id`, account.id, now, key, body.version),
      q(db, `UPDATE orders SET address=?,receiver=?,phone=?,window_text=?,payment_method=?,notes=? WHERE buyer_id=? AND checkout_key=?`,
        address, receiver, clean(body.phone, 30) || null, clean(body.window, 60) || null, clean(body.payment_method, 60) || null,
        clean(body.notes, 300) || null, account.id, key),
      q(db, 'INSERT INTO checkout_attempts(buyer_id,at,ok) VALUES(?,?,1)', account.id, now),
      ...current.groups.map((g) => q(db, `UPDATE order_suppliers SET promised_at=?
        WHERE order_id=(SELECT id FROM orders WHERE buyer_id=? AND checkout_key=?) AND supplier_id=?`,
      g.promised_at, account.id, key, g.supplier_id)),
      q(db, `INSERT INTO business_profiles(account_id,address,receiver,phone,window_text,updated_at) VALUES(?,?,?,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET address=excluded.address,receiver=excluded.receiver,
        phone=COALESCE(excluded.phone,business_profiles.phone),window_text=excluded.window_text,updated_at=excluded.updated_at`,
      account.id, address, receiver, clean(body.phone, 30) || null, clean(body.window, 60) || null, now),
    ];
    const [created] = await db.batch(statements);
    order = created.results[0];
  } catch (error) {
    const existing = await findOrder();
    if (existing) return { status: 200, data: existing };
    const reason = error.message.match(/cart_(?:offer_changed|version_changed|quantity|min_order)|empty_cart/)?.[0];
    if (reason) {
      await q(db, 'INSERT INTO checkout_attempts(buyer_id,at,ok,reason) VALUES(?,?,0,?)', account.id, now, reason).run();
      fail(409, reason === 'cart_min_order' ? 'Un proveedor no llega a su pedido mínimo.'
        : reason === 'cart_quantity' ? 'Revisa las cantidades y el stock disponible.'
          : 'El carrito cambió. Revisa las ofertas y vuelve a confirmar.');
    }
    throw error;
  }
  return { status: 201, data: order };
}

/** Rutas de compra del comprador. Devuelve null si la ruta no es de compra. */
export async function buyerCommerce(db, account, method, path, body, now, need, fail) {
  if (method === 'GET' && path === '/buyer/orders') {
    await autoConform(db, now);
    return { data: await orders(db, account) };
  }
  const detail = path.match(/^\/buyer\/orders\/(\d+)$/);
  if (method === 'GET' && detail) {
    await autoConform(db, now);
    const [order] = await orders(db, account, null, Number(detail[1]));
    need(order, 404, 'No se encontró ese pedido.');
    return { data: order };
  }
  if (method === 'GET' && path === '/buyer/cart') return { data: await cart(db, account.id, now) };
  if (method === 'POST' && path === '/buyer/cart') {
    const offer = clean(body.id, 100);
    const qty = body.quantity;
    need(offer && int(qty, 0, 99), 400, 'Ingresa una cantidad entre 1 y 99.');
    if (qty === 0) {
      await q(db, 'DELETE FROM cart_items WHERE buyer_id=? AND offer_id=?', account.id, offer).run();
    } else {
      const quantity = body.add === true ? 'MIN(cart_items.quantity+excluded.quantity,99)' : 'excluded.quantity';
      const result = await q(db, `INSERT INTO cart_items(buyer_id,offer_id,quantity,seen_price,seen_delivery)
        SELECT ?,o.id,MAX(?,o.min_qty),o.price,o.delivery_hours FROM offers o JOIN suppliers s ON s.id=o.supplier_id
        JOIN products p ON p.id=o.product_id WHERE o.id=? AND p.active=1 AND ${valid} AND o.price=? AND o.delivery_hours=?
        ON CONFLICT(buyer_id,offer_id) DO UPDATE SET quantity=${quantity},seen_price=excluded.seen_price,seen_delivery=excluded.seen_delivery`,
      account.id, qty, offer, ...freshness(now), body.price ?? -1, body.delivery_hours ?? -1).run();
      need(result.meta.changes, 409, 'La oferta cambió o venció. Revisa el precio y el plazo actual.');
    }
    return { data: await cart(db, account.id, now) };
  }
  if (method === 'POST' && path === '/buyer/cart/clear') {
    await q(db, 'DELETE FROM cart_items WHERE buyer_id=?', account.id).run();
    return { data: await cart(db, account.id, now) };
  }
  if (method === 'POST' && path === '/buyer/example') {
    const list = `'aceite-qhapaq','arroz-inti','taper-pacha'`;
    const added = await q(db, `INSERT INTO cart_items(buyer_id,offer_id,quantity,seen_price,seen_delivery)
      SELECT ?,o.id,CASE o.id WHEN 'aceite-qhapaq' THEN 2 WHEN 'taper-pacha' THEN 4 ELSE 1 END,o.price,o.delivery_hours
      FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE p.active=1 AND o.id IN (${list}) AND ${valid}
      AND 3=(SELECT COUNT(*) FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
        WHERE p.active=1 AND o.id IN (${list}) AND ${valid})
      ON CONFLICT(buyer_id,offer_id) DO UPDATE SET quantity=excluded.quantity,seen_price=excluded.seen_price,seen_delivery=excluded.seen_delivery
      RETURNING offer_id`, account.id, ...freshness(now), ...freshness(now)).all();
    need(added.results.length === 3, 409, 'Una oferta del ejemplo venció. Confirma el precio desde la cuenta del proveedor.');
    return { data: await cart(db, account.id, now) };
  }
  if (method === 'POST' && path === '/buyer/checkout') return checkout(db, account, body, now, need, fail);

  const action = path.match(/^\/buyer\/orders\/(\d+)\/(receive|pay|claim|rate|cancel|repeat)$/);
  if (method !== 'POST' || !action) return null;
  const orderId = Number(action[1]);
  const owned = await q(db, 'SELECT id FROM orders WHERE id=? AND buyer_id=?', orderId, account.id).first();
  need(owned, 404, 'No se encontró ese pedido.');
  const kind = action[2];

  if (kind === 'repeat') {
    const items = await all(q(db, `SELECT i.offer_id,i.quantity,o.price,o.delivery_hours,o.min_qty FROM order_items i
      JOIN offers o ON o.id=i.offer_id JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE i.order_id=? AND p.active=1 AND ${valid}`, orderId, ...freshness(now)));
    const total = await q(db, 'SELECT COUNT(*) AS n FROM order_items WHERE order_id=?', orderId).first();
    need(items.length, 409, 'Ninguna oferta de ese pedido sigue vigente.');
    await db.batch(items.map((i) => q(db, `INSERT INTO cart_items(buyer_id,offer_id,quantity,seen_price,seen_delivery) VALUES(?,?,?,?,?)
      ON CONFLICT(buyer_id,offer_id) DO UPDATE SET quantity=excluded.quantity,seen_price=excluded.seen_price,seen_delivery=excluded.seen_delivery`,
    account.id, i.offer_id, Math.max(i.quantity, i.min_qty), i.price, i.delivery_hours)));
    return { data: { added: items.length, missing: total.n - items.length } };
  }

  const supplierId = clean(body.supplier, 80);
  const current = await group(db, need, account, orderId, supplierId);
  need(!current.cancelled_at, 409, 'Ese despacho está cancelado.');

  if (kind === 'cancel') {
    need(!current.accepted_at, 409, 'El proveedor ya aceptó el pedido. Escríbele o abre un reclamo.');
    await db.batch([
      q(db, `UPDATE offers SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=? AND offer_id=offers.id)
        WHERE stock IS NOT NULL AND id IN (SELECT offer_id FROM order_items WHERE order_id=? AND supplier_id=?)`, orderId, orderId, supplierId),
      q(db, `UPDATE order_suppliers SET cancelled_at=?,cancel_reason=? WHERE order_id=? AND supplier_id=? AND accepted_at IS NULL`,
        now, clean(body.reason, 200) || 'Cancelado por el comprador', orderId, supplierId),
    ]);
    return { data: { ok: true } };
  }

  if (kind === 'receive') {
    need(!current.received_at, 409, 'La recepción ya se registró.');
    need(current.status >= 2, 409, 'El proveedor todavía no ha enviado este pedido.');
    const items = await all(q(db, `SELECT i.*,p.min_shelf_days FROM order_items i JOIN offers o ON o.id=i.offer_id
      JOIN products p ON p.id=o.product_id WHERE i.order_id=? AND i.supplier_id=?`, orderId, supplierId));
    const answers = new Map((Array.isArray(body.items) ? body.items : []).map((a) => [a?.offer_id, a]));
    need(items.every((i) => answers.has(i.offer_id)), 400, 'Revisa cada producto del despacho.');
    const issues = [];
    const writes = [];
    let mismatch = 0;
    let lost = 0;
    let accepted = 0;
    let total = 0;
    for (const item of items) {
      const answer = answers.get(item.offer_id);
      const seen = answer.expiry_seen ? dayToSeconds(answer.expiry_seen) : null;
      need(!answer.expiry_seen || seen, 400, 'Escribe la fecha de vencimiento con formato válido.');
      need(!item.min_shelf_days || seen || answer.problem === 'faltante' && answer.accepted_qty === 0, 400,
        `Lee en el empaque la fecha de vencimiento de ${item.product_name}.`);
      let qty = item.quantity;
      let issue = null;
      if (seen && seen < now) { qty = 0; issue = 'vencido'; }
      else if (seen && item.min_shelf_days && seen < now + item.min_shelf_days * DAY) { qty = 0; issue = 'vida_corta'; }
      else if (answer.problem) {
        need(LOT_PROBLEMS[answer.problem], 400, 'Selecciona el problema encontrado.');
        need(int(answer.accepted_qty ?? 0, 0, item.quantity), 400, 'La cantidad aceptada no puede superar la pedida.');
        qty = answer.accepted_qty ?? 0;
        issue = answer.problem;
      }
      if (seen && item.expiry && Math.abs(seen - item.expiry) > DAY) mismatch = 1;
      total += item.quantity * item.unit_price;
      accepted += qty * item.unit_price;
      if (qty < item.quantity) {
        lost += (item.quantity - qty) * item.unit_price;
        issues.push(`${item.product_name}: ${LOT_PROBLEMS[issue] || 'cantidad incompleta'} (${item.quantity - qty} de ${item.quantity})`);
      }
      writes.push(q(db, 'UPDATE order_items SET accepted_qty=?,seen_expiry=?,issue=? WHERE order_id=? AND offer_id=?', qty, seen, issue, orderId, item.offer_id));
    }
    const reception = accepted === total ? 'conforme' : accepted === 0 ? 'rechazado' : 'parcial';
    const note = clean(body.note, 300);
    writes.push(q(db, `UPDATE order_suppliers SET status=3,delivered_at=COALESCE(delivered_at,?),received_at=?,reception=?,reception_note=?,lot_mismatch=?
      WHERE order_id=? AND supplier_id=? AND received_at IS NULL`, now, now, reception, note || null, mismatch, orderId, supplierId));
    writes.push(...closeReception(db, orderId, supplierId, now));
    if (reception !== 'conforme') {
      const photo = body.photo ? decodePhoto(body.photo) : null;
      writes.push(...await claimStatements(db, {
        orderId, supplierId, now, photo, automatic: true, amount: lost,
        reason: 'recepcion', description: `Recepción ${reception}. ${issues.join('; ')}.${note ? ` ${note}` : ''}`.slice(0, 500),
      }));
    }
    await db.batch(writes);
    const suspended = await suspendForFailures(db, supplierId, now);
    return { data: { ok: true, reception, claim: reception !== 'conforme', lot_mismatch: !!mismatch, suspended } };
  }

  if (kind === 'pay') {
    need(current.received_at, 409, 'Primero verifica la entrega. Así no pagas productos vencidos o incompletos.');
    need(!current.paid_at, 409, 'Este despacho ya figura pagado.');
    const method_ = clean(body.method, 40) || 'Yape';
    const amount = await q(db, `SELECT COALESCE(SUM(unit_price*accepted_qty),0) AS n FROM order_items WHERE order_id=? AND supplier_id=?`, orderId, supplierId).first();
    const total = amount.n === 0 ? 0 : amount.n + current.freight;
    need(total > 0, 409, 'No hay nada que pagar: la entrega fue rechazada.');
    const reference = clean(body.reference, 40) || null;
    await db.batch([
      q(db, 'UPDATE order_suppliers SET paid_at=?,paid_method=?,paid_ref=? WHERE order_id=? AND supplier_id=? AND paid_at IS NULL',
        now, method_, reference, orderId, supplierId),
      q(db, `INSERT INTO payments(order_id,amount,paid_at,reference) VALUES(?,?,?,?)
        ON CONFLICT(order_id) DO UPDATE SET amount=payments.amount+excluded.amount,paid_at=excluded.paid_at`,
      orderId, total, now, `MK-${orderId}-${uid().slice(0, 8)}`),
    ]);
    return { data: { ok: true, amount: total, method: method_, reference } };
  }

  if (kind === 'rate') {
    need(int(body.score, 1, 5), 400, 'Elige entre una y cinco estrellas.');
    const rating = await q(db, `INSERT INTO ratings(order_id,supplier_id,score,comment,created_at)
      SELECT order_id,supplier_id,?,?,? FROM order_suppliers WHERE order_id=? AND supplier_id=? AND received_at IS NOT NULL
      ON CONFLICT(order_id,supplier_id) DO NOTHING`, body.score, clean(body.comment, 500) || null, now, orderId, supplierId).run();
    need(rating.meta.changes, 409, 'Primero verifica la entrega; solo se califica una vez.');
    return { data: { ok: true }, curate: true };
  }

  // Reclamo manual: entrega recibida o pedido atrasado.
  const description = clean(body.description, 500);
  need(description.length >= 5, 400, 'Describe el problema en al menos cinco caracteres.');
  const delayed = current.promised_at && !current.delivered_at && current.promised_at < now;
  need(current.status >= 2 || current.received_at || delayed, 409, 'Podrás reclamar cuando el pedido esté en camino o se atrase.');
  if (body.amount !== undefined) need(int(body.amount, 1, 1_000_000_000), 400, 'Ingresa un monto válido en céntimos.');
  const subtotal = await q(db, 'SELECT SUM(unit_price*quantity) AS n FROM order_items WHERE order_id=? AND supplier_id=?', orderId, supplierId).first();
  const photo = body.photo === undefined ? null : decodePhoto(body.photo);
  const statements = await claimStatements(db, {
    orderId, supplierId, now, photo, description, amount: body.amount ?? subtotal.n,
    reason: clean(body.reason, 30) || (delayed ? 'atraso' : 'otro'), automatic: false,
  });
  const [result] = await db.batch(statements);
  need(result.meta.changes, 409, 'Ya existe un reclamo para este despacho.');
  return { data: { ok: true } };
}

/** Despachos del proveedor con control de lote y vencimiento, y su saldo de comisión. */
export async function supplierCommerce(db, supplier, account, method, path, body, now, need) {
  if (method === 'GET' && path === '/supplier/orders') {
    await autoConform(db, now);
    return { data: await orders(db, account, supplier.id) };
  }
  if (method === 'GET' && path === '/supplier/balance') return { data: await ledger(db, supplier.id) };
  if (method === 'POST' && path === '/supplier/balance/recharge') {
    need(int(body.amount, RECARGA_MINIMA, 1_000_000), 400, 'La recarga mínima es de S/ 50.');
    await q(db, `INSERT INTO commission_ledger(id,supplier_id,kind,amount,at,note) VALUES(?,?,'recarga',?,?,?)`,
      uid(), supplier.id, body.amount, now, `Recarga de prueba (${clean(body.method, 30) || 'Yape'})`).run();
    return { data: await ledger(db, supplier.id) };
  }
  const match = path.match(/^\/supplier\/orders\/(\d+)\/(accept|reject|status|claim|promise)$/);
  if (method !== 'POST' || !match) return null;
  const orderId = Number(match[1]);
  const action = match[2];
  const current = await q(db, 'SELECT * FROM order_suppliers WHERE order_id=? AND supplier_id=?', orderId, supplier.id).first();
  need(current, 404, 'No se encontró ese pedido.');
  if (action === 'claim') {
    const response = clean(body.response, 500);
    need(response.length >= 5, 400, 'Escribe una respuesta de al menos cinco caracteres.');
    const proposal = ['reposicion', 'reembolso', 'sin_fundamento'].includes(body.proposal) ? body.proposal : null;
    const result = await q(db, `UPDATE claims SET response=?,responded_at=?,resolution=COALESCE(?,resolution)
      WHERE order_id=? AND supplier_id=? AND closed_at IS NULL`, response, now, proposal, orderId, supplier.id).run();
    need(result.meta.changes, 404, 'No se encontró un reclamo abierto.');
    return { data: { ok: true } };
  }
  need(!current.cancelled_at, 409, 'El pedido está cancelado.');
  if (action === 'accept') {
    const result = await q(db, 'UPDATE order_suppliers SET accepted_at=? WHERE order_id=? AND supplier_id=? AND accepted_at IS NULL AND status=0',
      now, orderId, supplier.id).run();
    need(result.meta.changes, 409, 'El pedido ya fue aceptado.');
    return { data: { ok: true } };
  }
  if (action === 'reject') {
    const reason = clean(body.reason, 200);
    need(reason.length >= 5, 400, 'Explica por qué no puedes atenderlo.');
    need(!current.accepted_at, 409, 'Ya aceptaste el pedido.');
    await db.batch([
      q(db, `UPDATE offers SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=? AND offer_id=offers.id)
        WHERE stock IS NOT NULL AND id IN (SELECT offer_id FROM order_items WHERE order_id=? AND supplier_id=?)`, orderId, orderId, supplier.id),
      q(db, 'UPDATE order_suppliers SET cancelled_at=?,cancel_reason=? WHERE order_id=? AND supplier_id=?', now, `Rechazado por el proveedor: ${reason}`, orderId, supplier.id),
    ]);
    return { data: { ok: true } };
  }
  if (action === 'promise') {
    const date = dayToSeconds(body.date);
    need(date && date > now, 400, 'Indica una nueva fecha de entrega.');
    await q(db, 'UPDATE order_suppliers SET promised_at=? WHERE order_id=? AND supplier_id=? AND delivered_at IS NULL', date - 6 * HOUR, orderId, supplier.id).run();
    return { data: { ok: true } };
  }
  need(int(body.status, 1, 3), 400, 'Estado de despacho no válido.');
  need(current.status === body.status - 1, 409, 'El despacho cambió. Actualiza la lista.');
  need(current.accepted_at, 409, 'Primero acepta el pedido.');
  const writes = [];
  if (body.status === 1) {
    const items = await all(q(db, `SELECT i.*,p.min_shelf_days FROM order_items i JOIN offers o ON o.id=i.offer_id
      JOIN products p ON p.id=o.product_id WHERE i.order_id=? AND i.supplier_id=?`, orderId, supplier.id));
    const lots = new Map((Array.isArray(body.lots) ? body.lots : []).map((l) => [l?.offer_id, l]));
    for (const item of items) {
      const lot = lots.get(item.offer_id) || {};
      const code = clean(lot.lot_code, 30);
      need(code.length >= 2, 400, `Anota el lote de ${item.product_name}.`);
      let expiry = null;
      if (item.min_shelf_days) {
        expiry = dayToSeconds(lot.expiry);
        need(expiry, 400, `Anota la fecha de vencimiento de ${item.product_name}.`);
        need(expiry >= now + item.min_shelf_days * DAY, 409,
          `${item.product_name} vence antes de los ${item.min_shelf_days} días mínimos: despacha otro lote.`);
      }
      writes.push(q(db, 'UPDATE order_items SET lot_code=?,expiry=? WHERE order_id=? AND offer_id=?', code, expiry, orderId, item.offer_id));
    }
    writes.push(q(db, 'UPDATE order_suppliers SET status=1,ready_at=? WHERE order_id=? AND supplier_id=? AND status=0', now, orderId, supplier.id));
  } else if (body.status === 2) {
    writes.push(q(db, 'UPDATE order_suppliers SET status=2,dispatched_at=? WHERE order_id=? AND supplier_id=? AND status=1', now, orderId, supplier.id));
  } else {
    writes.push(q(db, 'UPDATE order_suppliers SET status=3,delivered_at=? WHERE order_id=? AND supplier_id=? AND status=2', now, orderId, supplier.id));
  }
  await db.batch(writes);
  return { data: { ok: true } };
}

/** Cierre de un reclamo por Mallki. Un reembolso devuelve la comisión de la parte reclamada. */
export async function closeClaim(db, id, body, actor, now, need) {
  const compensation = body.compensation ?? 0;
  need(int(compensation, 0, COMPENSACION_MAXIMA), 400, 'La compensación debe estar entre S/ 0 y S/ 550.');
  const resolution = ['reposicion', 'reembolso', 'rechazado'].includes(body.resolution) ? body.resolution : null;
  const claim = await q(db, 'SELECT * FROM claims WHERE id=? AND closed_at IS NULL', id).first();
  need(claim, 409, 'El estado cambió. Actualiza la pantalla antes de continuar.');
  const writes = [q(db, `UPDATE claims SET closed_at=?,compensation=?,resolution=COALESCE(?,resolution),resolution_note=? WHERE id=? AND closed_at IS NULL`,
    now, compensation, resolution, clean(body.note, 300) || null, id)];
  if (resolution === 'reembolso' && claim.reason !== 'recepcion') {
    const refund = aplicarPuntosBasicos(claim.amount || 0, COMISION_PB);
    writes.push(q(db, `INSERT INTO commission_ledger(id,supplier_id,kind,amount,order_id,at,note,actor)
      SELECT ?,?,'devolucion',MIN(?,commission),?,?,'Devolución de comisión por reclamo',? FROM order_suppliers
      WHERE order_id=? AND supplier_id=? AND commission>0`, uid(), claim.supplier_id, refund, claim.order_id, now, actor, claim.order_id, claim.supplier_id));
  }
  await db.batch(writes);
  return { ok: true, late: now - claim.opened_at > PLAZO_RECLAMO_U1_H * HOUR };
}

export function promisedFor(now, hours, terms) {
  return fechaPrevista(now, hours, terms);
}
