// Plan Predictivo: estudia las compras o ventas del negocio, los precios, la demanda agregada y las
// señales del entorno. Cada recomendación explica por qué y con qué dato.
import { pronosticar, variacion } from '../src/shared/forecast.ts';
import { presionPorProducto, SERIE_NOMBRES } from '../src/shared/mercado.ts';
import { costo, ordenar } from '../src/shared/ranking.ts';
import { contar } from '../src/shared/texto.ts';
import { catalog, supplierStats } from './store.mjs';
import { all, DAY, q } from './http.mjs';
import { sourceStatus } from './market.mjs';

export async function marketContext(db) {
  const [signals, series, sources] = await Promise.all([
    all(q(db, 'SELECT * FROM market_signals WHERE active=1 ORDER BY probability*impact DESC,published_on DESC LIMIT 40')),
    all(q(db, 'SELECT * FROM market_series ORDER BY series,day')),
    sourceStatus(db),
  ]);
  const grouped = {};
  for (const row of series) (grouped[row.series] ??= []).push({ day: row.day, value: row.value, source: row.source, live: !!row.live });
  return {
    signals,
    series: Object.entries(grouped).map(([id, points]) => ({ id, name: SERIE_NOMBRES[id] || id, points: points.slice(-12) })),
    sources,
  };
}

async function histories(db) {
  const rows = await all(q(db, 'SELECT product_id,week,price,source FROM price_history ORDER BY product_id,week'));
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.product_id)) map.set(row.product_id, []);
    map.get(row.product_id).push({ week: row.week, price: row.price, source: row.source });
  }
  return map;
}

export function forecastFor(history, productId, signals, horizon = 8) {
  const values = history.map((h) => h.price);
  const pressure = presionPorProducto(signals, productId);
  const f = pronosticar(values, horizon, pressure.pct);
  const last = values.at(-1) ?? null;
  const change = (weeks) => last && f.puntos[weeks - 1] ? Math.round(((f.puntos[weeks - 1].valor - last) / last) * 1000) / 10 : null;
  return {
    history: history.slice(-26), forecast: f.puntos, last, change4w: change(4), change8w: change(8),
    past4w: variacion(values, 4), past12w: variacion(values, 12),
    accuracy: f.acierto, error: f.errorMedio, tests: f.pruebas, pressure,
  };
}

function average(list) {
  const values = list.filter((v) => v !== null && v !== undefined);
  return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
}

export async function accuracySummary(db) {
  const [map, signals] = await Promise.all([histories(db), all(q(db, 'SELECT * FROM market_signals WHERE active=1'))]);
  const results = [...map.entries()].map(([id, h]) => forecastFor(h, id, signals, 4));
  return {
    hit: average(results.map((r) => r.accuracy)), error: average(results.map((r) => r.error)),
    tests: results.reduce((a, r) => a + r.tests, 0), products: results.length,
  };
}

const score = (value) => Math.max(0, Math.min(100, Math.round(value)));
const money = (cents) => `S/ ${(cents / 100).toFixed(2)}`;

function risks(signals) {
  return signals.filter((s) => ['clima', 'politica', 'transporte', 'economia', 'mercado'].includes(s.kind))
    .map((s) => ({ id: s.id, title: s.title, kind: s.kind, probability: s.probability, impact: s.impact, action: s.action, score: s.probability * s.impact }))
    .sort((a, b) => b.score - a.score).slice(0, 8);
}

// Cuatro semanas: primero lo urgente, después lo importante, luego mejorar y al final revisar.
function plan30(recommendations, extra) {
  const weeks = [[], [], [], []];
  recommendations.forEach((r) => weeks[r.priority === 'alta' ? 0 : r.priority === 'media' ? 1 : 2].push(r.title));
  weeks[3].push('Revisa qué cambió: precios, entregas y alertas del mes.');
  extra.forEach((task, i) => weeks[[0, 2, 1, 3][i % 4]].push(task));
  const focus = ['Atender lo urgente', 'Comprar y abastecer mejor', 'Mejorar el negocio', 'Revisar y ajustar'];
  return weeks.map((tasks, i) => ({ week: i + 1, focus: focus[i], tasks: tasks.slice(0, 4) }));
}

export async function buyerPredictive(db, account, now) {
  const [context, map, data, lines, profile, manchas, habituals, deliveries] = await Promise.all([
    marketContext(db), histories(db), catalog(db, now),
    all(q(db, `SELECT c.*,o.product_id,s.name AS supplier,p.name AS product,p.category FROM closed_lines c
      JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=c.supplier_id JOIN products p ON p.id=o.product_id
      WHERE c.buyer_id=? AND c.closed_at>? ORDER BY c.closed_at`, account.id, now - 150 * DAY)),
    q(db, 'SELECT * FROM business_profiles WHERE account_id=?', account.id).first(),
    all(q(db, `SELECT m.id,m.product_id,p.name FROM manchas m JOIN products p ON p.id=m.product_id WHERE m.stage='demanda' AND m.demand_closes>?`, now)),
    all(q(db, 'SELECT * FROM habitual_prices WHERE buyer_id=?', account.id)),
    q(db, `SELECT COUNT(*) AS n,COUNT(CASE WHEN g.reception='conforme' THEN 1 END) AS good,
        COUNT(CASE WHEN g.freight>0 THEN 1 END) AS paid_freight,SUM(g.freight) AS freight
      FROM order_suppliers g JOIN orders o ON o.id=g.order_id WHERE o.buyer_id=? AND g.received_at IS NOT NULL AND g.received_at>?`,
    account.id, now - 90 * DAY).first(),
  ]);

  const recent = lines.filter((l) => l.closed_at > now - 30 * DAY);
  const previous = lines.filter((l) => l.closed_at <= now - 30 * DAY && l.closed_at > now - 60 * DAY);
  const total = (list) => list.reduce((a, l) => a + l.amount, 0);
  const spend90 = lines.filter((l) => l.closed_at > now - 90 * DAY);
  const bySupplier = new Map();
  const byProduct = new Map();
  for (const line of spend90) {
    bySupplier.set(line.supplier, (bySupplier.get(line.supplier) || 0) + line.amount);
    if (!byProduct.has(line.product_id)) byProduct.set(line.product_id, { id: line.product_id, name: line.product, category: line.category, amount: 0, units: 0, days: [], suppliers: new Set(), lastPrice: 0, lastQty: 1 });
    const p = byProduct.get(line.product_id);
    p.amount += line.amount;
    p.units += line.quantity;
    p.days.push(Math.floor(line.closed_at / DAY));
    p.suppliers.add(line.supplier);
    p.lastPrice = line.unit_price;
    p.lastQty = line.quantity;
  }
  const spendTotal = total(spend90);
  const suppliers = [...bySupplier.entries()].map(([name, amount]) => ({ name, amount, share: spendTotal ? Math.round((100 * amount) / spendTotal) : 0 }))
    .sort((a, b) => b.amount - a.amount);

  const top = [...byProduct.values()].sort((a, b) => b.amount - a.amount);
  const products = top.slice(0, 6).map((p) => {
    const offers = ordenar(data.offers.filter((o) => o.product_id === p.id), p.lastQty);
    const best = offers[0] ? costo(offers[0], p.lastQty) : null;
    const unit = best ? Math.round(best.total / p.lastQty) : null;
    const days = [...new Set(p.days)].sort((a, b) => a - b);
    const gap = days.length > 1 ? Math.round((days.at(-1) - days[0]) / (days.length - 1)) : null;
    const nextDay = gap ? days.at(-1) + gap : null;
    return {
      id: p.id, name: p.name, amount: p.amount, units: p.units, suppliers: [...p.suppliers], offers: offers.length,
      paid: p.lastPrice, best_unit: unit, best_supplier: offers[0]?.supplier ?? null,
      difference: unit === null ? null : Math.round(((p.lastPrice - unit) / unit) * 1000) / 10,
      every_days: gap, next_purchase: nextDay ? nextDay * DAY + 18 * 3600 : null,
      forecast: forecastFor(map.get(p.id) || [], p.id, context.signals),
    };
  });
  // Sin historial todavía: pronosticar los productos más usados de la categoría ancla.
  const watch = products.length ? products : [1, 2, 3].map((id) => ({
    id, name: data.products.find((p) => p.id === id)?.name, offers: data.offers.filter((o) => o.product_id === id).length,
    suppliers: [], every_days: null, next_purchase: null, difference: null, forecast: forecastFor(map.get(id) || [], id, context.signals),
  }));

  const overpay = average(products.map((p) => p.difference === null ? null : Math.max(0, p.difference)));
  const covered = products.filter((p) => p.offers >= 2).length;
  const conform = deliveries.n ? Math.round((100 * deliveries.good) / deliveries.n) : null;
  const overdue = products.filter((p) => p.next_purchase && p.next_purchase < now + 3 * DAY).length;
  const factors = [
    { id: 'precio', label: 'Precio que pagas frente al mercado', value: overpay === null ? null : score(100 - overpay * 8),
      detail: overpay === null ? 'Aún sin compras registradas.' : overpay ? `En promedio ${overpay} % sobre la mejor oferta vigente.` : 'Pagas igual o menos que la mejor oferta vigente.' },
    { id: 'respaldo', label: 'Respaldo de proveedores', value: products.length ? score((100 * covered) / products.length) : null,
      detail: products.length ? `${covered} de ${products.length} productos principales tienen 2 o más ofertas.` : 'Sin datos.' },
    { id: 'concentracion', label: 'Dependencia de un solo proveedor', value: suppliers.length ? score(100 - Math.max(0, suppliers[0].share - 40) * 1.5) : null,
      detail: suppliers.length ? `${suppliers[0].name} concentra ${suppliers[0].share} % de tu gasto en 90 días.` : 'Sin datos.' },
    { id: 'entregas', label: 'Entregas conformes', value: conform, detail: conform === null ? 'Aún sin recepciones.' : `${deliveries.good} de ${deliveries.n} despachos llegaron conformes.` },
    { id: 'reposicion', label: 'Reposición a tiempo', value: products.some((p) => p.every_days) ? score(100 - overdue * 20) : null,
      detail: overdue ? `${contar(overdue, 'producto', 'productos')} por reponer en los próximos 3 días.` : 'Sin reposiciones urgentes.' },
  ];
  const health = average(factors.map((f) => f.value));

  const recommendations = [];
  const add = (priority, kind, title, why, link, label, impact = null) => recommendations.push({ priority, kind, title, why, link, label, impact });
  for (const p of watch) {
    const change = p.forecast.change4w;
    if (change !== null && change >= 1.5) {
      const saving = p.units ? Math.round((p.forecast.last * change / 100) * Math.max(1, Math.round(p.units / 3))) : null;
      add(change >= 3 ? 'alta' : 'media', 'anticipar', `Adelanta tu próxima compra de ${p.name.toLowerCase()}`,
        `El pronóstico a 4 semanas es +${change} %${p.forecast.pressure.razones.length ? `. Pesan: ${p.forecast.pressure.razones.slice(0, 2).map((r) => r.replace(/^[↑↓] /, '')).join('; ')}` : ''}.`,
        `/catalogo/${p.id}`, 'Ver ofertas', saving ? `Evitarías cerca de ${money(saving)}` : null);
    } else if (change !== null && change <= -1.5) {
      add('baja', 'esperar', `Compra ${p.name.toLowerCase()} por partes`, `El pronóstico a 4 semanas es ${change} %: no conviene acumular stock.`, `/catalogo/${p.id}`, 'Ver ofertas');
    }
  }
  for (const p of products) {
    if (p.difference !== null && p.difference >= 2) {
      add('alta', 'ahorro', `Puedes pagar menos por ${p.name.toLowerCase()}`,
        `Tu último precio fue ${money(p.paid)} y ${p.best_supplier} lo deja puesto en tu local a ${money(p.best_unit)}.`,
        `/catalogo/${p.id}`, 'Comparar', `${money((p.paid - p.best_unit) * Math.max(1, Math.round(p.units / 3)))} al mes aprox.`);
    }
    if (p.next_purchase && p.next_purchase < now + 4 * DAY) {
      add('media', 'reponer', `Repón ${p.name.toLowerCase()} esta semana`, `Sueles comprarlo cada ${p.every_days} días.`, `/catalogo/${p.id}`, 'Pedir');
    }
  }
  if (suppliers.length && suppliers[0].share >= 60) {
    add('media', 'respaldo', 'Prueba un segundo proveedor', `${suppliers[0].share} % de tu gasto está en ${suppliers[0].name}. Si falla, te quedas sin stock.`, '/conviene', '¿Te conviene?');
  }
  for (const m of manchas.filter((m) => !products.length || products.some((p) => p.id === m.product_id))) {
    add('media', 'mancha', `Súmate a la mancha de ${m.name.toLowerCase()}`, 'Juntar volumen con otras cocinas puede bajar el precio sin pagar por encima de tu tope.', '/mancha', 'Ver ronda');
  }
  if ((profile?.delivery_share || 0) >= 30) {
    add('baja', 'tendencia', 'Mejora el empaque de tu delivery', `El ${profile.delivery_share} % de tus ventas sale por delivery; el empaque es parte del producto.`, '/catalogo?categoria=envases', 'Ver envases');
  }
  if (/eco|ambient|biodegrad/i.test(`${profile?.wants || ''} ${profile?.goal || ''}`)) {
    add('baja', 'tendencia', 'Ofrece envases ecológicos', 'Tus clientes lo piden y el tecnopor para alimentos está prohibido.', '/catalogo?eco=1', 'Ver ecológicos');
  }
  for (const p of products.filter((p) => p.offers < 2)) {
    add('media', 'respaldo', `Consigue respaldo para ${p.name.toLowerCase()}`, `Hoy solo hay ${p.offers} oferta vigente.`, `/catalogo/${p.id}`, 'Ver');
  }
  const habitualFails = habituals.filter((h) => h.fails).length;
  if (habitualFails) add('media', 'respaldo', 'Guarda un plan B para tu proveedor habitual', `Marcaste que te falla en ${contar(habitualFails, 'producto', 'productos')}.`, '/conviene', 'Revisar');
  const topRisk = risks(context.signals)[0];
  if (topRisk) add('alta', 'riesgo', `Prepárate: ${topRisk.title}`, topRisk.action, '#riesgos', 'Ver riesgos');
  const order = { alta: 0, media: 1, baja: 2 };
  recommendations.sort((a, b) => order[a.priority] - order[b.priority]);

  return {
    role: 'buyer', beta: true, free: true, generated_at: now, health, factors,
    recommendations: recommendations.slice(0, 9),
    business: {
      spend30: total(recent), spend_prev30: total(previous), spend90: spendTotal, orders90: new Set(spend90.map((l) => l.order_id)).size,
      suppliers, products, freight90: deliveries.freight || 0, paid_freight: deliveries.paid_freight,
      profile, categories: ['abarrotes', 'envases'].map((c) => ({ name: c, amount: total(spend90.filter((l) => l.category === c)) })),
    },
    forecasts: watch.map((p) => ({ id: p.id, name: p.name, ...p.forecast })),
    signals: context.signals, series: context.series, sources: context.sources, risks: risks(context.signals),
    plan: plan30(recommendations, ['Confirma tu precio habitual en «¿Te conviene?».', 'Calcula el costo de tus tres platos más vendidos con los precios nuevos.', 'Registra al recibir: lote, vencimiento y estado.']),
    accuracy: await accuracySummary(db),
  };
}

export async function supplierPredictive(db, supplier, now) {
  const plan = await q(db, 'SELECT plan_id FROM subscriptions WHERE supplier_id=?', supplier.id).first();
  const context = await marketContext(db);
  if (!supplier.enabled || plan?.plan_id !== 'analitico') {
    return { role: 'supplier', locked: true, signals: context.signals.slice(0, 3), sources: context.sources };
  }
  const [map, data, demandRows, funds, stats, manchas, offers] = await Promise.all([
    histories(db), catalog(db, now),
    all(q(db, `SELECT p.id,p.name,SUM(c.quantity) AS units,SUM(c.amount) AS sales,COUNT(DISTINCT c.buyer_id) AS buyers,
        CAST((?-c.closed_at)/2592000 AS INTEGER) AS months_ago
      FROM closed_lines c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
      WHERE p.category=? AND c.closed_at>? GROUP BY p.id,months_ago`, now, supplier.category, now - 90 * DAY)),
    q(db, 'SELECT COALESCE(SUM(amount),0) AS n FROM commission_ledger WHERE supplier_id=?', supplier.id).first(),
    supplierStats(db, now),
    all(q(db, `SELECT m.id,m.product_id,p.name,m.bids_close,(SELECT SUM(quantity) FROM mancha_demands d WHERE d.mancha_id=m.id) AS units
      FROM manchas m JOIN products p ON p.id=m.product_id WHERE p.category=? AND m.stage IN ('demanda','ofertas') AND m.bids_close>?`, supplier.category, now)),
    all(q(db, 'SELECT o.*,p.name FROM offers o JOIN products p ON p.id=o.product_id WHERE o.supplier_id=? AND o.enabled=1', supplier.id)),
  ]);

  const demand = new Map();
  for (const row of demandRows) {
    if (!demand.has(row.id)) demand.set(row.id, { id: row.id, name: row.name, months: [0, 0, 0], sales: 0, buyers: 0 });
    const item = demand.get(row.id);
    item.months[2 - Math.min(2, row.months_ago)] += row.units;
    item.sales += row.sales;
    item.buyers = Math.max(item.buyers, row.buyers);
  }
  const demandList = [...demand.values()].map((d) => {
    const [a, b, c] = d.months;
    const next = Math.max(0, Math.round((a + 2 * b + 3 * c) / 6 + (c - a) / 4));
    return { ...d, next_month: next, trend: c > b ? 'sube' : c < b ? 'baja' : 'estable', mine: offers.some((o) => o.product_id === d.id) };
  }).sort((x, y) => y.sales - x.sales);

  const positions = offers.map((o) => {
    const rivals = ordenar(data.offers.filter((x) => x.product_id === o.product_id), 2);
    const index = rivals.findIndex((x) => x.id === o.id);
    const mine = costo({ ...o, ...(rivals[index] || {}) }, 2);
    const best = rivals[0] ? costo(rivals[0], 2) : null;
    return {
      id: o.id, product_id: o.product_id, product: o.name, price: o.price, rank: index === -1 ? null : index + 1, rivals: rivals.length,
      visible: index !== -1, total2: mine.total, best2: best?.total ?? null,
      gap: best ? Math.round(((mine.total - best.total) / best.total) * 1000) / 10 : null,
      forecast: forecastFor(map.get(o.product_id) || [], o.product_id, context.signals),
    };
  });
  const gaps = data.products.filter((p) => p.category === supplier.category && p.anchor)
    .map((p) => ({ id: p.id, name: p.name, offers: data.offers.filter((o) => o.product_id === p.id).length, mine: offers.some((o) => o.product_id === p.id), demand: demand.get(p.id)?.months.reduce((a, b) => a + b, 0) || 0 }))
    .filter((p) => p.offers < 3 && !p.mine).sort((a, b) => b.demand - a.demand || a.offers - b.offers).slice(0, 5);

  const own = stats[supplier.id] || {};
  const ranked = positions.filter((p) => p.rank);
  const factors = [
    { id: 'orden', label: 'Competitividad de tus ofertas', value: ranked.length ? score((100 * ranked.filter((p) => p.rank === 1).length) / ranked.length * 0.6 + 40) : null,
      detail: ranked.length ? `${ranked.filter((p) => p.rank === 1).length} de ${ranked.length} en primer lugar (pedido de 2).` : 'Sin ofertas visibles.' },
    { id: 'vigencia', label: 'Precios vigentes', value: offers.length ? score((100 * positions.filter((p) => p.visible).length) / offers.length) : null,
      detail: `${contar(positions.filter((p) => !p.visible).length, 'oferta', 'ofertas')} fuera del comparador.` },
    { id: 'conforme', label: 'Entregas conformes', value: own.conform_pct ?? null, detail: own.received ? `${own.received} entregas en 6 meses.` : 'Aún sin entregas.' },
    { id: 'puntualidad', label: 'Puntualidad', value: own.on_time_pct ?? null, detail: own.on_time_pct === null || own.on_time_pct === undefined ? 'Sin datos.' : `${own.on_time_pct} % dentro de la fecha prometida.` },
    { id: 'saldo', label: 'Saldo de comisión', value: score(funds.n >= 5000 ? 100 : funds.n / 50), detail: `Saldo actual ${money(funds.n)}.` },
  ];

  const recommendations = [];
  const add = (priority, kind, title, why, link, label, impact = null) => recommendations.push({ priority, kind, title, why, link, label, impact });
  for (const p of positions.filter((p) => !p.visible)) add('alta', 'vigencia', `Vuelve a confirmar ${p.product.toLowerCase()}`, 'Está fuera del comparador y no recibe pedidos.', '/proveedor/ofertas', 'Confirmar');
  for (const p of positions.filter((p) => p.gap > 2).slice(0, 3)) {
    add('media', 'precio', `Revisa el precio o flete de ${p.product.toLowerCase()}`, `Puesto en cocina (2 unidades) queda ${p.gap} % sobre la primera oferta.`, '/proveedor/ofertas', 'Ajustar');
  }
  for (const p of positions.filter((p) => p.forecast.change4w >= 1.5).slice(0, 3)) {
    add('alta', 'abastecer', `Asegura stock de ${p.product.toLowerCase()}`, `Se espera +${p.forecast.change4w} % en 4 semanas${p.forecast.pressure.razones[0] ? ` (${p.forecast.pressure.razones[0]})` : ''}.`, '/proveedor/ofertas', 'Actualizar');
  }
  for (const g of gaps.slice(0, 2)) add('media', 'oportunidad', `Ofrece ${g.name.toLowerCase()}`, `Solo hay ${contar(g.offers, 'oferta vigente', 'ofertas vigentes')}${g.demand ? ` y ${g.demand} unidades vendidas en 90 días` : ''}.`, '/proveedor/publicar', 'Publicar');
  for (const m of manchas.slice(0, 2)) add('media', 'mancha', `Envía tu oferta sellada de ${m.name.toLowerCase()}`, `Hay ${m.units || 0} unidades juntas.`, '/proveedor/manchas', 'Ofertar');
  if (funds.n < 1500) add('alta', 'saldo', 'Recarga tu saldo de comisión', 'Sin saldo no podrás participar en rondas nuevas.', '/proveedor/saldo', 'Recargar');
  const topRisk = risks(context.signals)[0];
  if (topRisk) add('media', 'riesgo', `Prepárate: ${topRisk.title}`, topRisk.action, '#riesgos', 'Ver riesgos');
  const order = { alta: 0, media: 1, baja: 2 };
  recommendations.sort((a, b) => order[a.priority] - order[b.priority]);

  return {
    role: 'supplier', locked: false, generated_at: now, health: average(factors.map((f) => f.value)), factors,
    recommendations: recommendations.slice(0, 9), demand: demandList.slice(0, 10), positions, gaps, manchas,
    forecasts: positions.slice(0, 8).map((p) => ({ id: p.product_id, name: p.product, ...p.forecast })),
    signals: context.signals, series: context.series, sources: context.sources, risks: risks(context.signals),
    plan: plan30(recommendations, ['Confirma precios y stock cada semana.', 'Completa ficha y foto de tus productos más vistos.', 'Revisa lotes y fechas antes de despachar.']),
    accuracy: await accuracySummary(db),
  };
}
