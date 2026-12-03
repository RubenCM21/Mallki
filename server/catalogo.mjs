// Catálogo del proveedor: homologación automática, publicación con ficha, condiciones de entrega,
// ficha de producto y perfil público.
import { homologar } from '../src/shared/homologa.ts';
import { ficha } from '../src/shared/catalogo.ts';
import { aBase, EMPAQUES, mencionaFicha, mismaFicha } from '../src/shared/propuesta.ts';
import { all, catalog, freshness, settings, supplierStats, termsOf, TERM_FIELDS, valid } from './store.mjs';
import { clean, DAY, dayToSeconds, decodePhoto, int, jpegResponse, q, uid } from './http.mjs';

export async function productDetail(db, id, now) {
  const product = await q(db, 'SELECT * FROM products WHERE id=?', id).first();
  if (!product) return null;
  const data = await catalog(db, now);
  const offers = data.offers.filter((o) => o.product_id === id);
  const [history, changes] = await Promise.all([
    all(q(db, 'SELECT week,price,source FROM price_history WHERE product_id=? ORDER BY week', id)),
    all(q(db, `SELECT c.old_price,c.new_price,c.changed_at,s.name AS supplier FROM price_changes c
      JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id WHERE o.product_id=? ORDER BY c.changed_at DESC LIMIT 12`, id)),
  ]);
  const similar = data.products.filter((p) => p.id !== id && p.subcategory && p.subcategory === product.subcategory)
    .map((p) => ({ id: p.id, name: p.name, pack: p.pack, eco: p.eco }));
  return { product, offers, history, changes, similar, now, vigencia: data.vigencia };
}

export async function supplierProfile(db, id, now) {
  const supplier = await q(db, `SELECT s.id,s.name,s.category,s.rating,s.status,s.ruc,s.applied_at,s.reviewed_at,s.weekly_capacity,
      t.description,${TERM_FIELDS} FROM suppliers s LEFT JOIN supplier_terms t ON t.supplier_id=s.id WHERE s.id=? AND s.enabled=1`, id).first();
  if (!supplier) return { supplier: null, offers: [] };
  const [offers, stats, ratings, checks] = await Promise.all([
    all(q(db, `SELECT p.id,p.name,p.pack,p.sku,o.id AS offer_id,o.price,o.delivery_hours,o.brand,o.confirmed_at,
        EXISTS(SELECT 1 FROM offer_photos ph WHERE ph.offer_id=o.id) AS has_photo
      FROM offers o JOIN suppliers s ON s.id=o.supplier_id JOIN products p ON p.id=o.product_id
      WHERE s.id=? AND p.active=1 AND ${valid} ORDER BY p.id`, id, ...freshness(now))),
    supplierStats(db, now),
    all(q(db, 'SELECT score,comment,created_at FROM ratings WHERE supplier_id=? ORDER BY created_at DESC LIMIT 8', id)),
    all(q(db, 'SELECT item,ok,at FROM supplier_checks WHERE supplier_id=?', id)),
  ]);
  return {
    supplier: { ...supplier, terms: termsOf(supplier) }, offers, ratings, checks,
    stats: stats[id] || { received: 0, claims90: 0, conform_pct: null, on_time_pct: null, ratings: 0 },
    now,
  };
}

export async function offerPhoto(db, offerId) {
  const row = await q(db, 'SELECT jpeg FROM offer_photos WHERE offer_id=?', offerId).first();
  return row ? jpegResponse(row.jpeg) : null;
}

const TERMS_COLUMNS = ['delivery_days', 'window_text', 'cutoff_hour', 'freight', 'free_from', 'min_order', 'delivery_mode',
  'zones', 'district', 'address', 'payment_methods', 'returns_policy', 'sanitary_registry', 'packing_note', 'references_text', 'description'];

function readTerms(body, need) {
  const values = {
    delivery_days: clean(body.delivery_days, 7).replace(/[^1-7]/g, ''),
    window_text: clean(body.window_text, 40),
    cutoff_hour: body.cutoff_hour,
    freight: body.freight,
    free_from: body.free_from ?? null,
    min_order: body.min_order ?? 0,
    delivery_mode: body.delivery_mode,
    zones: clean(body.zones, 160),
    district: clean(body.district, 60),
    address: clean(body.address, 160),
    payment_methods: clean(body.payment_methods, 160),
    returns_policy: clean(body.returns_policy, 300),
    sanitary_registry: clean(body.sanitary_registry, 60),
    packing_note: clean(body.packing_note, 200),
    references_text: clean(body.references_text, 300),
    description: clean(body.description, 400),
  };
  need(values.delivery_days.length > 0, 400, 'Elige al menos un día de reparto.');
  need(int(values.cutoff_hour, 1, 23), 400, 'La hora de corte debe estar entre 1 y 23.');
  need(int(values.freight, 0, 100_000) && int(values.min_order, 0, 10_000_000) && (values.free_from === null || int(values.free_from, 0, 10_000_000)),
    400, 'Revisa el flete, el monto de envío gratis y el pedido mínimo.');
  need(['reparto_propio', 'courier', 'recojo'].includes(values.delivery_mode), 400, 'Selecciona la forma de entrega.');
  need(values.window_text && values.payment_methods && values.zones, 400, 'Completa la ventana de entrega, las zonas y los medios de pago.');
  return values;
}

function readOffer(body, need, now, dbMinDays) {
  need(int(body.product_id, 1, Number.MAX_SAFE_INTEGER) && int(body.price, 1, 10_000_000) && int(body.delivery_hours, 1, 336),
    400, 'Revisa el producto, el precio y el plazo de entrega.');
  const stock = body.stock === undefined || body.stock === null ? null : body.stock;
  const minQty = body.min_qty ?? 1;
  need(stock === null || int(stock, 0, 100_000), 400, 'El stock debe ser un número entero.');
  need(int(minQty, 1, 99), 400, 'La cantidad mínima va de 1 a 99.');
  const expiry = body.lot_expiry ? dayToSeconds(body.lot_expiry) : null;
  need(!body.lot_expiry || expiry, 400, 'La fecha de vencimiento no es válida.');
  const minDays = dbMinDays || ficha(body.product_id)?.vidaMinimaDias || 0;
  need(!expiry || expiry >= now + minDays * DAY, 409, `El lote vence antes de los ${minDays} días mínimos exigidos para este producto.`);
  return {
    stock, minQty, expiry,
    brand: clean(body.brand, 60) || null, origin: clean(body.origin, 60) || null,
    description: clean(body.description, 300) || null, lot: clean(body.lot_code, 30) || null,
    raw: clean(body.raw_name, 160) || null,
  };
}

export async function supplierCatalog(db, supplier, method, path, body, now, need, afterChange) {
  const canPublish = () => need(supplier.enabled || supplier.status === 'pendiente', 403, 'El estado del perfil impide publicar ofertas.');
  if (method === 'GET' && path === '/supplier/catalog') {
    const [products, offers, config, terms, pending, checks] = await Promise.all([
      all(q(db, 'SELECT * FROM products WHERE category=? AND active=1 ORDER BY id', supplier.category)),
      all(q(db, `SELECT o.*,p.name AS product,p.pack,p.eco,p.sku,p.min_shelf_days,p.content,p.unit,p.package,
          EXISTS(SELECT 1 FROM offer_photos ph WHERE ph.offer_id=o.id) AS has_photo
        FROM offers o JOIN products p ON p.id=o.product_id WHERE supplier_id=? AND p.active=1 ORDER BY product_id`, supplier.id)),
      settings(db),
      q(db, 'SELECT * FROM supplier_terms WHERE supplier_id=?', supplier.id).first(),
      all(q(db, `SELECT * FROM homologations WHERE supplier_id=? AND result IN ('revision','no_reconocido','rechazado','aprobado')
        ORDER BY created_at DESC LIMIT 20`, supplier.id)),
      all(q(db, 'SELECT item,ok,note,at FROM supplier_checks WHERE supplier_id=?', supplier.id)),
    ]);
    return { data: { products, offers, now, ...config, terms, reviews: pending, checks, supplier: {
      id: supplier.id, name: supplier.name, category: supplier.category, status: supplier.status,
      review_note: supplier.review_note, weekly_capacity: supplier.weekly_capacity,
    } } };
  }
  if (method === 'GET' && path === '/supplier/terms') {
    return { data: await q(db, 'SELECT * FROM supplier_terms WHERE supplier_id=?', supplier.id).first() };
  }
  if (method === 'POST' && path === '/supplier/terms') {
    canPublish();
    const values = readTerms(body, need);
    const columns = TERMS_COLUMNS.join(',');
    await q(db, `INSERT INTO supplier_terms(supplier_id,${columns},updated_at) VALUES(?,${TERMS_COLUMNS.map(() => '?').join(',')},?)
      ON CONFLICT(supplier_id) DO UPDATE SET ${TERMS_COLUMNS.map((c) => `${c}=excluded.${c}`).join(',')},updated_at=excluded.updated_at`,
    supplier.id, ...TERMS_COLUMNS.map((c) => values[c]), now).run();
    return { data: { ok: true } };
  }
  if (method === 'POST' && path === '/supplier/homologate') {
    canPublish();
    const lines = clean(body.text, 4000).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 40);
    need(lines.length, 400, 'Escribe al menos un producto.');
    const [products, offers] = await Promise.all([
      all(q(db, 'SELECT * FROM products WHERE active=1')),
      all(q(db, 'SELECT id,product_id,price,delivery_hours FROM offers WHERE supplier_id=?', supplier.id)),
    ]);
    const writes = [];
    const results = lines.map((line) => {
      const h = homologar(line);
      let product = h.n ? products.find((p) => p.id === h.n) : null;
      let result = h.resultado;
      let observations = [...h.observaciones];
      let checks = h.chequeos;
      // Las fichas creadas después no tienen regla automática: se sugieren y las confirma una persona.
      if (h.resultado !== 'automatico') {
        const added = products.find((p) => !ficha(p.id) && p.category === supplier.category && mencionaFicha(line, p));
        if (added) {
          product = added;
          checks = [];
          result = 'revision';
          observations = [`Se parece a «${product.name}, ${product.pack}». El equipo lo confirmará; también puedes publicarla desde la lista de abajo.`];
        }
      }
      if (product && product.category !== supplier.category) {
        result = 'revision';
        observations.push(`Es de la categoría ${product.category}; tu perfil es de ${supplier.category}.`);
      }
      if (h.n && !product) { result = 'revision'; observations.push('La referencia no está activa en el catálogo.'); }
      const id = uid();
      if (result !== 'automatico') {
        writes.push(q(db, `INSERT INTO homologations(id,supplier_id,raw,product_id,confidence,result,detail,offer,created_at)
          VALUES(?,?,?,?,?,?,?,?,?)`, id, supplier.id, line.slice(0, 200), product?.id ?? null, h.confianza, result,
        observations.join(' ') || 'Revisión manual', h.precio ? String(h.precio) : null, now));
      }
      return { ...h, chequeos: checks, resultado: result, observaciones: observations, product, review_id: result === 'automatico' ? null : id, offer: product ? offers.find((o) => o.product_id === product.id) || null : null };
    });
    if (writes.length) await db.batch(writes);
    return { data: { results } };
  }
  if (method === 'POST' && path === '/supplier/proposals') {
    canPublish();
    const name = clean(body.name, 80), pack = clean(body.pack, 100), brand = clean(body.brand, 60);
    const base = aBase(Number(body.content), body.measure);
    need(name.length >= 4 && pack.length >= 4, 400, 'Escribe el nombre del producto y su presentación.');
    need(EMPAQUES.some((e) => e.id === body.package) && base, 400, 'Elige el empaque e indica cuánto contiene.');
    const price = body.price ?? null;
    need(price === null || int(price, 1, 10_000_000), 400, 'Revisa el precio.');
    const proposal = { name, pack, package: body.package, content: base.contenido, unit: base.unidad, brand: brand || null };
    const [products, open] = await Promise.all([
      all(q(db, 'SELECT * FROM products WHERE category=?', supplier.category)),
      all(q(db, `SELECT id,proposal FROM homologations WHERE supplier_id=? AND reviewed_at IS NULL AND proposal IS NOT NULL`, supplier.id)),
    ]);
    const same = products.find((p) => mismaFicha(proposal, p));
    need(!same, 409, same?.active
      ? `Ya está en el catálogo como «${same.name}, ${same.pack}» (${same.sku}). Publica tu precio en esa ficha.`
      : `Esa referencia existe pero está oculta (${same?.sku}). Escríbenos desde Ayuda.`);
    need(!open.some((r) => mismaFicha(proposal, JSON.parse(r.proposal))), 409, 'Ya propusiste este producto y sigue en revisión.');
    need(open.length < 10, 409, 'Tienes 10 propuestas en revisión. Espera la respuesta antes de enviar otra.');
    const values = [`${name}, ${pack}`.slice(0, 200), 'Producto nuevo propuesto', price ? String(price) : null, JSON.stringify(proposal)];
    // Si viene de una línea que ya estaba en revisión, se completa esa misma fila.
    const updated = body.review_id ? await q(db, `UPDATE homologations SET raw=?,detail=?,offer=?,proposal=?,result='revision',product_id=NULL,confidence=0
      WHERE id=? AND supplier_id=? AND reviewed_at IS NULL`, ...values, String(body.review_id), supplier.id).run() : null;
    if (!updated?.meta.changes) {
      await q(db, `INSERT INTO homologations(id,supplier_id,raw,product_id,confidence,result,detail,offer,created_at,proposal)
        VALUES(?,?,?,NULL,0,'revision',?,?,?,?)`, uid(), supplier.id, values[0], values[1], values[2], now, values[3]).run();
    }
    return { data: { ok: true } };
  }
  if (method === 'POST' && path === '/supplier/catalog') {
    canPublish();
    const sheet = int(body.product_id, 1, Number.MAX_SAFE_INTEGER)
      ? await q(db, 'SELECT min_shelf_days FROM products WHERE id=?', body.product_id).first() : null;
    const extra = readOffer(body, need, now, sheet?.min_shelf_days);
    const id = `producto-${body.product_id}-${supplier.id}`;
    const photo = body.photo ? decodePhoto(body.photo) : null;
    const existing = await q(db, 'SELECT id FROM offers WHERE supplier_id=? AND product_id=?', supplier.id, body.product_id).first();
    const offerId = existing?.id || id;
    const result = await q(db, `INSERT INTO offers(id,supplier_id,product_id,price,delivery_hours,confirmed_at,enabled,brand,origin,description,stock,min_qty,lot_code,lot_expiry,raw_name)
      SELECT ?,?,id,?,?,?,1,?,?,?,?,?,?,?,? FROM products WHERE id=? AND category=? AND active=1
      ON CONFLICT(supplier_id,product_id) DO UPDATE SET price=excluded.price,delivery_hours=excluded.delivery_hours,
        confirmed_at=excluded.confirmed_at,enabled=1,brand=COALESCE(excluded.brand,offers.brand),origin=COALESCE(excluded.origin,offers.origin),
        description=COALESCE(excluded.description,offers.description),stock=COALESCE(excluded.stock,offers.stock),
        min_qty=excluded.min_qty,lot_code=COALESCE(excluded.lot_code,offers.lot_code),
        lot_expiry=COALESCE(excluded.lot_expiry,offers.lot_expiry),raw_name=COALESCE(excluded.raw_name,offers.raw_name)`,
    offerId, supplier.id, body.price, body.delivery_hours, now, extra.brand, extra.origin, extra.description, extra.stock,
    extra.minQty, extra.lot, extra.expiry, extra.raw, body.product_id, supplier.category).run();
    need(result.meta.changes, 400, 'El producto no pertenece a la categoría del proveedor.');
    if (photo) {
      await q(db, `INSERT INTO offer_photos(offer_id,jpeg,at) VALUES(?,?,?)
        ON CONFLICT(offer_id) DO UPDATE SET jpeg=excluded.jpeg,at=excluded.at`, offerId, photo, now).run();
    }
    await afterChange();
    return { data: { ok: true, id: offerId } };
  }
  const offer = path.match(/^\/supplier\/catalog\/([\w-]+)\/(confirm|pause|delete-photo)$/);
  if (method === 'POST' && offer) {
    canPublish();
    const [, id, op] = offer;
    let result;
    if (op === 'confirm') {
      const stock = body.stock;
      need(stock === undefined || int(stock, 0, 100_000), 400, 'El stock debe ser un número entero.');
      result = await q(db, `UPDATE offers SET confirmed_at=?,enabled=1,stock=COALESCE(?,stock) WHERE id=? AND supplier_id=?
        AND product_id IN (SELECT id FROM products WHERE active=1)`, now, stock ?? null, id, supplier.id).run();
    } else if (op === 'pause') {
      result = await q(db, 'UPDATE offers SET enabled=0 WHERE id=? AND supplier_id=?', id, supplier.id).run();
    } else {
      result = await q(db, 'DELETE FROM offer_photos WHERE offer_id IN (SELECT id FROM offers WHERE id=? AND supplier_id=?)', id, supplier.id).run();
    }
    need(result.meta.changes, 404, 'No se encontró esa oferta.');
    await afterChange();
    return { data: { ok: true } };
  }
  if (method === 'POST' && path === '/supplier/catalog/confirm-all') {
    canPublish();
    const result = await q(db, `UPDATE offers SET confirmed_at=? WHERE supplier_id=? AND enabled=1
      AND product_id IN (SELECT id FROM products WHERE active=1)`, now, supplier.id).run();
    await afterChange();
    return { data: { ok: true, count: result.meta.changes } };
  }
  return null;
}
