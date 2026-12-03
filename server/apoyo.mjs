// Acompañamiento (chat o persona), quejas, «¿Te conviene?», invitaciones, perfil del negocio y avisos.
import { conviene } from '../src/shared/conviene.ts';
import { CUPO_ASISTIDA_SEMANA, HORAS_PRIMERA_RESPUESTA } from '../src/shared/reglas.ts';
import { catalog, orders, settings, stage } from './store.mjs';
import { period } from './pilot.mjs';
import { all, clean, int, q, secondsToDay, uid } from './http.mjs';
import { balance } from './commerce.mjs';

const topics = ['registro', 'primer_pedido', 'reclamo', 'otro'];
const channels = ['chat', 'whatsapp', 'llamada'];

export async function myRequests(db, accountId) {
  const [requests, messages] = await Promise.all([
    all(q(db, 'SELECT * FROM assistance_requests WHERE buyer_id=? ORDER BY created_at DESC,id DESC LIMIT 20', accountId)),
    all(q(db, `SELECT m.* FROM support_messages m JOIN assistance_requests r ON r.id=m.request_id WHERE r.buyer_id=? ORDER BY m.at,m.id`, accountId)),
  ]);
  return requests.map((r) => ({ ...r, messages: messages.filter((m) => m.request_id === r.id) }));
}

/** Registra una solicitud de atención humana. El cupo semanal aplica al acompañamiento de alta y primer pedido. */
export async function requestHelp(db, accountId, body, now, need) {
  need(topics.includes(body.topic), 400, 'Selecciona el motivo de tu solicitud.');
  const channel = channels.includes(body.channel) ? body.channel : 'llamada';
  const message = clean(body.message, 500);
  const { week } = period(now);
  const id = uid();
  const capped = body.topic === 'registro' || body.topic === 'primer_pedido';
  const writes = [capped
    ? q(db, `INSERT INTO assistance_requests(id,buyer_id,week,topic,status,created_at,channel,message) SELECT ?,?,?,?,
        CASE WHEN COUNT(*)>=? THEN 'en_espera' ELSE 'pendiente' END,?,?,? FROM assistance_requests
        WHERE week=? AND status<>'en_espera' AND topic IN ('registro','primer_pedido')`,
    id, accountId, week, body.topic, CUPO_ASISTIDA_SEMANA, now, channel, message || null, week)
    : q(db, `INSERT INTO assistance_requests(id,buyer_id,week,topic,status,created_at,channel,message) VALUES(?,?,?,?,'pendiente',?,?,?)`,
      id, accountId, week, body.topic, now, channel, message || null)];
  if (message) writes.push(q(db, `INSERT INTO support_messages(id,request_id,author,body,at) VALUES(?,?,'usuario',?,?)`, uid(), id, message, now));
  await db.batch(writes);
}

export async function supportContext(db, account, env, now) {
  const context = { rol: account.role, vigencia: (await settings(db)).vigencia };
  if (account.role === 'buyer') {
    const list = await orders(db, account);
    const groups = list.flatMap((o) => o.groups.map((g) => ({ o, g, stage: stage(g) })));
    const open = groups.find((x) => ['por_aceptar', 'preparando', 'listo', 'en_camino'].includes(x.stage));
    const names = { por_aceptar: 'por aceptar', preparando: 'en preparación', listo: 'listo para despacho', en_camino: 'en camino' };
    context.pedidoPendiente = open ? { id: open.o.id, estado: names[open.stage], fecha: open.g.promised_at ? secondsToDay(open.g.promised_at).split('-').reverse().join('/') : 'por confirmar' } : null;
    context.porVerificar = groups.filter((x) => x.stage === 'por_verificar').length;
  }
  if (account.role === 'supplier') {
    const supplier = await q(db, 'SELECT id FROM suppliers WHERE account_id=?', account.id).first();
    if (supplier) context.saldo = `S/ ${((await balance(db, supplier.id)) / 100).toFixed(2)}`;
  }
  const whatsapp = /^[1-9]\d{8,14}$/.test(env.WHATSAPP_MALLKI ?? '') ? env.WHATSAPP_MALLKI : null;
  return { context, whatsapp, hours: HORAS_PRIMERA_RESPUESTA, now };
}

/** Rutas comunes a cualquier cuenta con sesión. */
export async function accountSupport(db, env, account, method, path, body, now, need) {
  if (method === 'GET' && path === '/account/help') {
    const [requests, complaints, base, announcements] = await Promise.all([
      myRequests(db, account.id),
      all(q(db, 'SELECT * FROM complaints WHERE account_id=? ORDER BY created_at DESC LIMIT 30', account.id)),
      supportContext(db, account, env, now),
      all(q(db, `SELECT * FROM announcements WHERE audience IN ('todos',?) AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC`, account.role, now)),
    ]);
    return { data: { requests, complaints, announcements, ...base } };
  }
  if (method === 'POST' && path === '/account/help/request') {
    await requestHelp(db, account.id, body, now, need);
    return { data: await myRequests(db, account.id) };
  }
  const reply = path.match(/^\/account\/help\/([\w-]+)\/message$/);
  if (method === 'POST' && reply) {
    const request = await q(db, 'SELECT * FROM assistance_requests WHERE id=? AND buyer_id=?', reply[1], account.id).first();
    need(request && !request.closed_at, 404, 'La conversación ya se cerró. Abre una nueva.');
    const text = clean(body.body, 500);
    need(text.length >= 2, 400, 'Escribe tu mensaje.');
    await db.batch([
      q(db, `INSERT INTO support_messages(id,request_id,author,body,at) VALUES(?,?,'usuario',?,?)`, uid(), request.id, text, now),
      q(db, `UPDATE assistance_requests SET status='pendiente' WHERE id=? AND status='atendida'`, request.id),
    ]);
    return { data: await myRequests(db, account.id) };
  }
  if (method === 'POST' && path === '/account/complaint') {
    const subject = clean(body.subject, 100);
    const detail = clean(body.detail, 600);
    need(['queja', 'sugerencia'].includes(body.kind) && subject.length >= 3 && detail.length >= 10, 400, 'Escribe el asunto y cuéntanos con al menos diez caracteres.');
    const unit = account.role === 'supplier' ? 'U2' : /precio|mercado|analisis|pronost/i.test(`${subject} ${detail}`) ? 'U3' : 'U1';
    await q(db, 'INSERT INTO complaints(id,account_id,kind,subject,detail,unit,created_at) VALUES(?,?,?,?,?,?,?)',
      uid(), account.id, body.kind, subject, detail, unit, now).run();
    return { data: { ok: true, unit } };
  }
  if (method === 'POST' && path === '/account/alerts/read') {
    const keys = (Array.isArray(body.keys) ? body.keys : [body.key]).map((k) => clean(k, 120)).filter(Boolean).slice(0, 100);
    need(keys.length, 400, 'Indica la alerta.');
    await db.batch(keys.map((k) => q(db, 'INSERT OR IGNORE INTO alert_reads(account_id,alert_key,at) VALUES(?,?,?)', account.id, k, now)));
    return { data: { ok: true } };
  }
  if (method === 'POST' && path === '/account/alerts/feedback') {
    const key = clean(body.key, 120);
    need(key && typeof body.useful === 'boolean', 400, 'Indica si la alerta te sirvió.');
    await q(db, `INSERT INTO alert_feedback(alert_key,account_id,useful,at) VALUES(?,?,?,?)
      ON CONFLICT(alert_key,account_id) DO UPDATE SET useful=excluded.useful,at=excluded.at`, key, account.id, +body.useful, now).run();
    return { data: { ok: true } };
  }
  return null;
}

export async function buyerExtras(db, account, method, path, body, now, need) {
  if (path === '/buyer/profile' && method === 'GET') {
    return { data: await q(db, 'SELECT * FROM business_profiles WHERE account_id=?', account.id).first() };
  }
  if (path === '/buyer/profile' && method === 'POST') {
    const values = {
      district: clean(body.district, 60), address: clean(body.address, 200), phone: clean(body.phone, 30), receiver: clean(body.receiver, 80),
      window_text: clean(body.window_text, 60), specialty: clean(body.specialty, 80), wants: clean(body.wants, 200), goal: clean(body.goal, 200),
    };
    const daily = body.daily_orders === null || body.daily_orders === undefined ? null : body.daily_orders;
    const delivery = body.delivery_share === null || body.delivery_share === undefined ? null : body.delivery_share;
    need((daily === null || int(daily, 0, 10000)) && (delivery === null || int(delivery, 0, 100)), 400, 'Revisa las cifras de tu negocio.');
    await q(db, `INSERT INTO business_profiles(account_id,district,address,phone,receiver,window_text,specialty,wants,goal,daily_orders,delivery_share,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET district=excluded.district,address=excluded.address,
      phone=excluded.phone,receiver=excluded.receiver,window_text=excluded.window_text,specialty=excluded.specialty,wants=excluded.wants,
      goal=excluded.goal,daily_orders=excluded.daily_orders,delivery_share=excluded.delivery_share,updated_at=excluded.updated_at`,
    account.id, values.district, values.address, values.phone, values.receiver, values.window_text, values.specialty, values.wants, values.goal, daily, delivery, now).run();
    return { data: { ok: true } };
  }
  if (path === '/buyer/habituals' && method === 'GET') {
    const [rows, data, invites] = await Promise.all([
      all(q(db, `SELECT h.*,p.name AS product,p.pack FROM habitual_prices h JOIN products p ON p.id=h.product_id WHERE h.buyer_id=? ORDER BY p.id`, account.id)),
      catalog(db, now),
      all(q(db, 'SELECT * FROM invites WHERE buyer_id=? ORDER BY created_at DESC', account.id)),
    ]);
    const list = rows.map((row) => {
      const result = conviene(row, data.offers.filter((o) => o.product_id === row.product_id));
      return { ...row, result: { ...result, mejor: result.mejor ? { id: result.mejor.id, supplier: result.mejor.supplier, price: result.mejor.price, delivery_hours: result.mejor.delivery_hours } : null } };
    });
    return { data: { list, invites } };
  }
  if (path === '/buyer/habituals' && method === 'POST') {
    const supplier = clean(body.supplier_name, 80);
    need(int(body.product_id, 1, 1000) && supplier.length >= 2 && int(body.price, 1, 10_000_000) && int(body.freight ?? 0, 0, 100_000)
      && int(body.delivery_hours, 1, 336) && int(body.quantity, 1, 999), 400, 'Completa el producto, tu proveedor, lo que pagas y la cantidad.');
    await q(db, `INSERT INTO habitual_prices(buyer_id,product_id,supplier_name,price,freight,delivery_hours,monthly_qty,fails,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(buyer_id,product_id) DO UPDATE SET supplier_name=excluded.supplier_name,price=excluded.price,
      freight=excluded.freight,delivery_hours=excluded.delivery_hours,monthly_qty=excluded.monthly_qty,fails=excluded.fails,updated_at=excluded.updated_at`,
    account.id, body.product_id, supplier, body.price, body.freight ?? 0, body.delivery_hours, body.quantity, body.fails ? 1 : 0, now).run();
    return { data: { ok: true } };
  }
  const remove = path.match(/^\/buyer\/habituals\/(\d+)\/delete$/);
  if (remove && method === 'POST') {
    await q(db, 'DELETE FROM habitual_prices WHERE buyer_id=? AND product_id=?', account.id, Number(remove[1])).run();
    return { data: { ok: true } };
  }
  if (path === '/buyer/invites' && method === 'POST') {
    const name = clean(body.name, 80);
    const contact = clean(body.contact, 60);
    need(['casero', 'vecino'].includes(body.kind) && name.length >= 2 && contact.length >= 6, 400, 'Escribe el nombre y un teléfono o correo.');
    await q(db, 'INSERT INTO invites(id,buyer_id,kind,name,contact,category,note,created_at) VALUES(?,?,?,?,?,?,?,?)',
      uid(), account.id, body.kind, name, contact, clean(body.category, 30) || null, clean(body.note, 200) || null, now).run();
    return { data: { ok: true } };
  }
  if (path === '/buyer/offplatform' && method === 'POST') {
    need(typeof body.outside === 'boolean', 400, 'Responde sí o no.');
    const { week } = period(now);
    await q(db, `INSERT INTO offplatform_reports(buyer_id,week,outside,at) VALUES(?,?,?,?)
      ON CONFLICT(buyer_id,week) DO UPDATE SET outside=excluded.outside,at=excluded.at`, account.id, week, +body.outside, now).run();
    return { data: { ok: true } };
  }
  return null;
}
