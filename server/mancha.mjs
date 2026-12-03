// Compra en mancha: demanda → ofertas selladas → confirmación con precio tope → adjudicación.
import { adjudicar, precioPorVolumen, validarTramos } from '../src/shared/mancha.ts';
import { all, freshness, valid } from './store.mjs';
import { clean, DAY, HOUR, int, q, uid } from './http.mjs';
import { balance } from './commerce.mjs';

const OPEN_STAGES = ['demanda', 'ofertas', 'confirmacion'];

async function load(db, id) {
  const [manchas, demands, bids] = await Promise.all([
    all(id ? q(db, `SELECT m.*,p.name AS product,p.pack,p.category,p.sku FROM manchas m JOIN products p ON p.id=m.product_id WHERE m.id=?`, id)
      : q(db, `SELECT m.*,p.name AS product,p.pack,p.category,p.sku FROM manchas m JOIN products p ON p.id=m.product_id
          ORDER BY m.stage IN ('adjudicada','sin_oferta'),m.delivery_at DESC LIMIT 30`)),
    all(q(db, 'SELECT d.*,a.business FROM mancha_demands d JOIN accounts a ON a.id=d.buyer_id')),
    all(q(db, 'SELECT b.*,s.name AS supplier,s.rating FROM mancha_bids b JOIN suppliers s ON s.id=b.supplier_id')),
  ]);
  return manchas.map((m) => ({
    ...m,
    demands: demands.filter((d) => d.mancha_id === m.id),
    bids: bids.filter((b) => b.mancha_id === m.id).map((b) => ({ ...b, tiers: JSON.parse(b.tiers) })),
  }));
}

/** Precio más bajo publicado por tramo, sin decir de quién es. */
function bestTiers(bids) {
  const cuts = [...new Set(bids.flatMap((b) => b.tiers.map((t) => t.min)))].sort((a, b) => a - b);
  return cuts.map((min) => {
    const prices = bids.map((b) => precioPorVolumen(b.tiers, min)).filter((p) => p !== null);
    return prices.length ? { min, price: Math.min(...prices) } : null;
  }).filter(Boolean);
}

function summary(m) {
  const units = m.demands.reduce((sum, d) => sum + d.quantity, 0);
  const confirmed = m.demands.filter((d) => d.confirmed_at);
  return {
    id: m.id, product_id: m.product_id, product: m.product, pack: m.pack, category: m.category, sku: m.sku, zone: m.zone,
    stage: m.stage, demand_closes: m.demand_closes, bids_close: m.bids_close, confirm_closes: m.confirm_closes,
    delivery_at: m.delivery_at, reference_price: m.reference_price, final_price: m.final_price, final_units: m.final_units,
    note: m.note, kitchens: m.demands.length, units, confirmed_units: confirmed.reduce((s, d) => s + d.quantity, 0),
    confirmed_kitchens: confirmed.length, bid_count: m.bids.length,
    best: ['confirmacion', 'adjudicada'].includes(m.stage) ? bestTiers(m.bids) : null,
  };
}

async function referencePrice(db, productId, now) {
  const row = await q(db, `SELECT MIN(o.price) AS n FROM offers o JOIN suppliers s ON s.id=o.supplier_id
    WHERE o.product_id=? AND ${valid}`, productId, ...freshness(now)).first();
  return row?.n ?? null;
}

async function award(db, m, now) {
  const results = adjudicar(m.bids, m.demands);
  const winner = results[0];
  if (!winner) {
    await q(db, `UPDATE manchas SET stage='sin_oferta',closed_at=?,note=? WHERE id=? AND stage='confirmacion'`,
      now, m.bids.length ? 'Ninguna oferta alcanzó su mínimo con las cocinas confirmadas. Nadie queda obligado.' : 'No llegaron ofertas.', m.id).run();
    return;
  }
  const supplier = await q(db, 'SELECT * FROM suppliers WHERE id=?', winner.puja.supplier_id).first();
  const product = await q(db, 'SELECT * FROM products WHERE id=?', m.product_id).first();
  const offerId = `producto-${m.product_id}-${supplier.id}`;
  await q(db, `INSERT OR IGNORE INTO offers(id,supplier_id,product_id,price,delivery_hours,confirmed_at,enabled)
    VALUES(?,?,?,?,?,?,0)`, offerId, supplier.id, m.product_id, winner.precio, winner.puja.delivery_hours, now).run();
  const offer = await q(db, 'SELECT id FROM offers WHERE supplier_id=? AND product_id=?', supplier.id, m.product_id).first();
  const claimed = await q(db, `UPDATE manchas SET stage='adjudicada',winner_bid=?,second_bid=?,final_price=?,final_units=?,closed_at=?
    WHERE id=? AND stage='confirmacion'`, winner.puja.id, results[1]?.puja.id ?? null, winner.precio, winner.unidades, now, m.id).run();
  if (!claimed.meta.changes) return;
  const writes = [];
  for (const demand of m.demands) {
    const inside = winner.participantes.includes(demand.buyer_id);
    const outcome = inside ? 'adjudicada' : !demand.confirmed_at ? 'sin_confirmar'
      : winner.fueraPorTope.includes(demand.buyer_id) ? 'sobre_tope' : 'sin_cupo';
    writes.push(q(db, 'UPDATE mancha_demands SET outcome=? WHERE mancha_id=? AND buyer_id=?', outcome, m.id, demand.buyer_id));
    if (!inside) continue;
    const key = `mancha:${m.id}`;
    const find = '(SELECT id FROM orders WHERE buyer_id=? AND checkout_key=?)';
    writes.push(
      q(db, `INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version,imported,mancha_id,address,receiver,phone,window_text,payment_method)
        SELECT ?,?,?,0,1,?,p.address,p.receiver,p.phone,p.window_text,'Al verificar la entrega'
        FROM accounts a LEFT JOIN business_profiles p ON p.account_id=a.id WHERE a.id=?
        ON CONFLICT(buyer_id,checkout_key) DO NOTHING`, demand.buyer_id, now, key, m.id, demand.buyer_id),
      q(db, `INSERT OR IGNORE INTO order_suppliers(order_id,supplier_id,supplier_name,delivery_hours,promised_at)
        SELECT id,?,?,?,? FROM orders WHERE buyer_id=? AND checkout_key=?`, supplier.id, supplier.name, winner.puja.delivery_hours, m.delivery_at, demand.buyer_id, key),
      q(db, `INSERT OR IGNORE INTO order_items(order_id,supplier_id,offer_id,product_name,pack,eco,unit_price,quantity)
        VALUES(${find},?,?,?,?,?,?,?)`, demand.buyer_id, key, supplier.id, offer.id, product.name, product.pack, product.eco, winner.precio, demand.quantity),
      q(db, `UPDATE mancha_demands SET order_id=${find} WHERE mancha_id=? AND buyer_id=?`, demand.buyer_id, key, m.id, demand.buyer_id),
    );
  }
  await db.batch(writes);
}

/** Avanza las rondas cuyo plazo ya venció. */
export async function advanceManchas(db, now) {
  const due = await all(q(db, `SELECT id FROM manchas WHERE (stage='demanda' AND demand_closes<=?)
    OR (stage='ofertas' AND bids_close<=?) OR (stage='confirmacion' AND confirm_closes<=?)`, now, now, now));
  for (const { id } of due) {
    for (let i = 0; i < 3; i += 1) {
      const [m] = await load(db, id);
      const limit = { demanda: m.demand_closes, ofertas: m.bids_close, confirmacion: m.confirm_closes }[m.stage];
      if (!limit || limit > now) break;
      await step(db, m, now);
    }
  }
}

async function step(db, m, now) {
  if (m.stage === 'demanda') {
    await q(db, "UPDATE manchas SET stage='ofertas' WHERE id=? AND stage='demanda'", m.id).run();
  } else if (m.stage === 'ofertas') {
    if (!m.bids.length) {
      await q(db, "UPDATE manchas SET stage='sin_oferta',closed_at=?,note='No llegaron ofertas. Nadie queda obligado.' WHERE id=?", now, m.id).run();
    } else {
      await q(db, "UPDATE manchas SET stage='confirmacion' WHERE id=? AND stage='ofertas'", m.id).run();
    }
  } else if (m.stage === 'confirmacion') {
    await award(db, m, now);
  }
}

export async function buyerMancha(db, account, method, path, body, now, need) {
  if (method === 'GET' && path === '/buyer/manchas') {
    await advanceManchas(db, now);
    const rounds = await load(db);
    return { data: rounds.map((m) => {
      const mine = m.demands.find((d) => d.buyer_id === account.id) || null;
      return { ...summary(m), mine, winner: m.stage === 'adjudicada' ? m.bids.find((b) => b.id === m.winner_bid)?.supplier ?? null : null };
    }) };
  }
  const action = path.match(/^\/buyer\/manchas\/([\w-]+)\/(join|confirm|leave)$/);
  if (method !== 'POST' || !action) return null;
  await advanceManchas(db, now);
  const [m] = await load(db, action[1]);
  need(m, 404, 'No se encontró la ronda.');
  const mine = m.demands.find((d) => d.buyer_id === account.id);
  if (action[2] === 'join') {
    need(m.stage === 'demanda' && now < m.demand_closes, 409, 'La ronda ya no recibe pedidos.');
    need(int(body.quantity, 1, 99), 400, 'Indica una cantidad entre 1 y 99.');
    await q(db, `INSERT INTO mancha_demands(mancha_id,buyer_id,quantity,created_at) VALUES(?,?,?,?)
      ON CONFLICT(mancha_id,buyer_id) DO UPDATE SET quantity=excluded.quantity`, m.id, account.id, body.quantity, now).run();
  } else if (action[2] === 'confirm') {
    need(m.stage === 'confirmacion', 409, 'La confirmación todavía no está abierta.');
    need(mine, 409, 'Primero súmate a la ronda.');
    need(int(body.ceiling, 1, 10_000_000), 400, 'Indica tu precio tope por unidad.');
    await q(db, 'UPDATE mancha_demands SET ceiling=?,confirmed_at=COALESCE(confirmed_at,?) WHERE mancha_id=? AND buyer_id=?',
      body.ceiling, now, m.id, account.id).run();
  } else {
    need(OPEN_STAGES.includes(m.stage), 409, 'La ronda ya cerró.');
    await q(db, 'DELETE FROM mancha_demands WHERE mancha_id=? AND buyer_id=?', m.id, account.id).run();
  }
  return { data: { ok: true } };
}

export async function supplierMancha(db, supplier, method, path, body, now, need) {
  if (method === 'GET' && path === '/supplier/manchas') {
    await advanceManchas(db, now);
    const rounds = (await load(db)).filter((m) => m.category === supplier.category);
    const funds = await balance(db, supplier.id);
    return { data: { balance: funds, rounds: rounds.map((m) => {
      const mine = m.bids.find((b) => b.supplier_id === supplier.id) || null;
      return { ...summary(m), mine, won: m.stage === 'adjudicada' && mine?.id === m.winner_bid,
        second: m.stage === 'adjudicada' && mine?.id === m.second_bid };
    }) } };
  }
  const action = path.match(/^\/supplier\/manchas\/([\w-]+)\/bid$/);
  if (method !== 'POST' || !action) return null;
  await advanceManchas(db, now);
  const [m] = await load(db, action[1]);
  need(m && m.category === supplier.category, 404, 'No se encontró la ronda.');
  need(supplier.enabled, 403, 'Tu perfil debe estar activo para ofertar.');
  need(await balance(db, supplier.id) > 0, 409, 'Recarga tu saldo de comisión para participar en rondas nuevas.');
  need(['demanda', 'ofertas'].includes(m.stage) && now < m.bids_close, 409, 'El plazo para enviar ofertas selladas terminó.');
  const tiers = validarTramos(body.tiers);
  need(tiers, 400, 'Usa de 1 a 3 tramos, con cantidades crecientes y precios que no suban.');
  need(int(body.capacity, tiers[0].min, 10_000), 400, 'Tu capacidad debe cubrir al menos el primer tramo.');
  need(int(body.delivery_hours, 1, 336), 400, 'Indica el plazo de entrega.');
  await q(db, `INSERT INTO mancha_bids(id,mancha_id,supplier_id,tiers,capacity,delivery_hours,created_at) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(mancha_id,supplier_id) DO UPDATE SET tiers=excluded.tiers,capacity=excluded.capacity,
    delivery_hours=excluded.delivery_hours,created_at=excluded.created_at`,
  uid(), m.id, supplier.id, JSON.stringify(tiers), body.capacity, body.delivery_hours, now).run();
  return { data: { ok: true } };
}

export async function adminMancha(db, account, method, path, body, now, need) {
  if (method === 'GET' && path === '/admin/manchas') {
    await advanceManchas(db, now);
    const rounds = await load(db);
    return { data: rounds.map((m) => ({
      ...summary(m),
      demands: m.demands.map(({ buyer_id, business, quantity, ceiling, confirmed_at, outcome }) => ({ buyer_id, business, quantity, ceiling: m.stage === 'adjudicada' ? ceiling : null, confirmed_at, outcome })),
      // Las ofertas quedan selladas hasta que termina el plazo, también para el equipo.
      bids: ['confirmacion', 'adjudicada', 'sin_oferta'].includes(m.stage) ? m.bids : null,
      winner: m.bids.find((b) => b.id === m.winner_bid)?.supplier ?? null,
    })) };
  }
  if (method === 'POST' && path === '/admin/manchas') {
    need(int(body.product_id, 1, 1000), 400, 'Selecciona el producto.');
    need(int(body.demand_hours, 1, 240) && int(body.bid_hours, 1, 240) && int(body.confirm_hours, 1, 240), 400, 'Revisa los plazos de cada etapa.');
    const id = uid();
    const demand = now + body.demand_hours * HOUR;
    const bids = demand + body.bid_hours * HOUR;
    const confirm = bids + body.confirm_hours * HOUR;
    await q(db, `INSERT INTO manchas(id,product_id,zone,stage,demand_closes,bids_close,confirm_closes,delivery_at,reference_price,created_at,created_by)
      VALUES(?,?,?,'demanda',?,?,?,?,?,?,?)`, id, body.product_id, clean(body.zone, 60) || 'Lima Centro', demand, bids, confirm,
    confirm + 2 * DAY, await referencePrice(db, body.product_id, now), now, account.id).run();
    return { data: { id } };
  }
  const action = path.match(/^\/admin\/manchas\/([\w-]+)\/advance$/);
  if (method !== 'POST' || !action) return null;
  const [m] = await load(db, action[1]);
  need(m && OPEN_STAGES.includes(m.stage), 409, 'La ronda ya terminó.');
  // Cierra la etapa actual ahora (útil para la demostración); queda registrado en la ronda.
  const column = { demanda: 'demand_closes', ofertas: 'bids_close', confirmacion: 'confirm_closes' }[m.stage];
  await q(db, `UPDATE manchas SET ${column}=? WHERE id=?`, now, m.id).run();
  await step(db, m, now);
  return { data: { ok: true } };
}
