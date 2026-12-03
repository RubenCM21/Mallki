// Rutas públicas, perfil y plan del proveedor, y los poderes del administrador.
import { aBase, crearSku, EMPAQUES, mismaFicha } from '../src/shared/propuesta.ts';
import { FICHAS } from '../src/shared/catalogo.ts';
import { AVISO_CAMBIO_CRITERIOS_H, CUPO_ASISTIDA_SEMANA, OFERTAS_AMBAR } from '../src/shared/reglas.ts';
import { DIMENSIONES, SONDEOS } from '../src/shared/gobierno.ts';
import { all, dashboard, DAY, freshness, orders, settings, valid } from './store.mjs';
import { addAlert, adminRevenue, campaignReason, campaigns, campaignStatus, coverage, currentRA1, detectAlerts,
  HOUR, operational, period, q, scorecard, supplierInsights, suppliersAdmin } from './pilot.mjs';
import { castVote, commandRoom, deactivateProtocol, detectOscillations, listMeetings, listProtocols, mechanismStatus,
  runProbe, s4Overview, voteProtocol } from './governance.mjs';
import { seedHarinas } from './demo.mjs';
import { supplierProfile, productDetail } from './catalogo.mjs';
import { myRequests, requestHelp } from './apoyo.mjs';
import { balance, closeClaim } from './commerce.mjs';
import { adminMancha } from './mancha.mjs';
import { marketContext } from './predictive.mjs';
import { refreshMarket } from './market.mjs';
import { clean, int, uid } from './http.mjs';

const states = {
  approve: { from:['pendiente','en_revision'], to:'activo', enabled:1 },
  reject: { from:['pendiente','en_revision'], to:'rechazado', enabled:0 },
  suspend: { from:['activo','en_revision'], to:'suspendido', enabled:0 },
  reactivate: { from:['suspendido','rechazado'], to:'activo', enabled:1 },
};
const unitIds = ['U1','U2','U3','Pagos'];
const validId = '[\\w-]+';
export const CHECKS = ['ruc','sanitario','referencias','entrega','catalogo'];
const signalKinds = ['clima','economia','mercado','transporte','politica','regulacion','consumo','tecnologia','sector'];

export async function publicOperations(db, env, method, path, now) {
  if (method !== 'GET') return null;
  if (path === '/plans') {
    const rows = await all(q(db,'SELECT * FROM plans WHERE active=1 ORDER BY monthly_price'));
    return rows.map(plan=>({ ...plan, features:JSON.parse(plan.features) }));
  }
  if (path === '/campaigns') return (await campaigns(db,now)).filter(row=>row.status==='abierta')
    .map(({id,product_id,product,name,partner,starts_at,target_buyers})=>({id,product_id,product,name,partner,starts_at,target_buyers}));
  if (path === '/ranking-changes') return all(q(db,'SELECT id,description,announced_at,effective_at FROM ranking_changes ORDER BY effective_at DESC'));
  if (path === '/assistance/config') return { whatsapp:/^[1-9]\d{8,14}$/.test(env.WHATSAPP_MALLKI??'') ? env.WHATSAPP_MALLKI : null };
  const profile = path.match(new RegExp(`^/suppliers/(${validId})$`));
  if (profile) return supplierProfile(db,profile[1],now);
  const product = path.match(/^\/products\/(\d{1,6})$/);
  if (product) return (await productDetail(db,Number(product[1]),now)) ?? { product:null, offers:[] };
  return null;
}

export async function buyerOperations(db, account, method, path, body, now, need) {
  const profile=path.match(new RegExp(`^/buyer/suppliers/(${validId})/(visit|contact)$`));
  if (profile && method==='POST') {
    const [,supplier,action]=profile;
    const available=await q(db,'SELECT id FROM suppliers WHERE id=? AND enabled=1',supplier).first();
    need(available,404,'El proveedor no aparece en el comparador.');
    if (action==='visit') {
      await q(db,'INSERT OR IGNORE INTO supplier_visits VALUES(?,?,?)',supplier,account.id,period(now).midnight).run();
    } else {
      const message=clean(body.message);
      need(message.length>=5,400,'Escribe qué necesitas consultar.');
      await q(db,`INSERT INTO supplier_contacts(id,supplier_id,buyer_id,message,created_at) VALUES(?,?,?,?,?)`,
        uid(),supplier,account.id,message,now).run();
    }
    return { ok:true };
  }
  if (path !== '/buyer/assistance/request') return null;
  if (method === 'GET') return myRequests(db,account.id);
  if (method !== 'POST') return null;
  await requestHelp(db,account.id,body,now,need);
  return myRequests(db,account.id);
}

export async function supplierOperations(db, supplier, method, path, body, now, need) {
  const { month } = period(now);
  if (path === '/supplier/plan' && method === 'GET') {
    return await q(db,`SELECT p.id,p.name,p.monthly_price,s.started_at FROM plans p
      LEFT JOIN subscriptions s ON s.plan_id=p.id AND s.supplier_id=?
      WHERE p.id=COALESCE((SELECT x.plan_id FROM subscriptions x JOIN plans y ON y.id=x.plan_id
        WHERE x.supplier_id=? AND y.active=1),'gratis')`,supplier.id,supplier.id).first();
  }
  if (path === '/supplier/plan' && method === 'POST') {
    need(supplier.enabled,403,'Activa tu perfil antes de contratar un plan.');
    const plan = await q(db,'SELECT * FROM plans WHERE id=? AND active=1',clean(body.plan_id,30)).first();
    need(plan,400,'Selecciona un plan disponible.');
    await db.batch([
      q(db,`INSERT INTO subscriptions(supplier_id,plan_id,started_at) VALUES(?,?,?)
        ON CONFLICT(supplier_id) DO UPDATE SET plan_id=excluded.plan_id,started_at=excluded.started_at
        WHERE subscriptions.plan_id<>excluded.plan_id`,supplier.id,plan.id,now),
      q(db,`INSERT INTO subscription_payments(supplier_id,month,amount,plan_id,paid_at)
        SELECT ?,?,?,?,? WHERE ?>0
        ON CONFLICT(supplier_id,month) DO UPDATE SET amount=excluded.amount,plan_id=excluded.plan_id,paid_at=excluded.paid_at
        WHERE excluded.amount>subscription_payments.amount`,supplier.id,month,plan.monthly_price,plan.id,now,plan.monthly_price),
    ]);
    return { ok:true, mode:'test' };
  }
  if (method === 'GET' && path === '/supplier/insights') {
    const plan = await q(db,'SELECT plan_id FROM subscriptions WHERE supplier_id=?',supplier.id).first();
    need(supplier.enabled && plan?.plan_id==='analitico',403,'Activa el Plan Predictivo para consultar Mi mercado.');
    return supplierInsights(db,supplier.id,now);
  }
  // Perfil público, visitas y consultas: parte del plan Gratis.
  if (method === 'GET' && path === '/supplier/visibility') {
    if (!supplier.enabled) return { enabled:false, visits:0, contacts:[] };
    const [visits, contacts]=(await db.batch([
      q(db,'SELECT COUNT(*) AS n FROM supplier_visits WHERE supplier_id=? AND day>=?',supplier.id,period(now).midnight-29*DAY),
      q(db,`SELECT c.id,c.message,c.created_at,a.business FROM supplier_contacts c JOIN accounts a ON a.id=c.buyer_id
        WHERE c.supplier_id=? AND c.created_at>=? ORDER BY c.created_at DESC`,supplier.id,now-30*DAY),
    ])).map(r=>r.results);
    return { enabled:true,visits:visits[0].n,contacts };
  }
  if (method === 'POST' && path === '/supplier/capacity') {
    need(int(body.capacity,1,100000)||body.capacity===null,400,'Ingresa entre 1 y 100 000 pedidos por semana.');
    await q(db,'UPDATE suppliers SET weekly_capacity=? WHERE id=?',body.capacity,supplier.id).run();
    return { ok:true };
  }
  return null;
}

// ---------------------------------------------------------------- Administrador: lecturas

const adminReads = {
  '/admin/dashboard': async ({ db, env, now }) => ({ ...await dashboard(db,now), subscriptions:await adminRevenue(db,period(now).month),
    demoReset:env.DEMO_RESET_ENABLED==='true' }),
  '/admin/command': ({ db, account, now }) => commandRoom(db,account,now),
  '/admin/suppliers': ({ db, now }) => suppliersAdmin(db,now),
  '/admin/scorecard': async ({ db, now }) => ({ ...await scorecard(db,now), operational:await operational(db,now) }),
  '/admin/alerts': ({ db, now }) => detectAlerts(db,now),
  '/admin/alerts/count': async ({ db }) => ({ open:(await q(db,"SELECT COUNT(*) AS n FROM alerts WHERE status='abierta'").first()).n }),
  '/admin/campaigns': async ({ db, now }) => {
    const list = await campaigns(db,now);
    const tasks = await all(q(db,'SELECT * FROM campaign_tasks ORDER BY done_at IS NOT NULL,founder_no,title'));
    return { campaigns:list.map(c=>({ ...c, tasks:tasks.filter(t=>t.campaign_id===c.id) })), products:await coverage(db,now) };
  },
  '/admin/assistance': async ({ db, now }) => {
    const { week } = period(now);
    const [rows, messages, used, complaints, outside] = await Promise.all([
      all(q(db,`SELECT r.*,a.business,a.name AS contact,a.role FROM assistance_requests r JOIN accounts a ON a.id=r.buyer_id
        ORDER BY r.closed_at IS NOT NULL,r.created_at DESC LIMIT 150`)),
      all(q(db,'SELECT * FROM support_messages ORDER BY at,id')),
      q(db,"SELECT COUNT(*) AS n FROM assistance_requests WHERE week=? AND status<>'en_espera' AND topic IN ('registro','primer_pedido')",week).first(),
      all(q(db,`SELECT c.*,a.business,a.role FROM complaints c JOIN accounts a ON a.id=c.account_id ORDER BY c.status='respondida',c.created_at DESC LIMIT 100`)),
      q(db,'SELECT COUNT(*) AS n,COALESCE(SUM(outside),0) AS good FROM offplatform_reports WHERE at>?',now-56*DAY).first(),
    ]);
    return { rows:rows.map(r=>({ ...r, messages:messages.filter(m=>m.request_id===r.id) })), week, used:used.n,
      capacity:CUPO_ASISTIDA_SEMANA, complaints, outside:{ answers:outside.n, outside:outside.good } };
  },
  '/admin/products': ({ db, now }) => all(q(db,`SELECT p.*,a.name AS editor,
      (SELECT COUNT(*) FROM offers o JOIN suppliers s ON s.id=o.supplier_id WHERE o.product_id=p.id AND ${valid}) AS offers,
      (SELECT MIN(o.price) FROM offers o JOIN suppliers s ON s.id=o.supplier_id WHERE o.product_id=p.id AND ${valid}) AS min_price
      FROM products p LEFT JOIN accounts a ON a.id=p.updated_by ORDER BY p.id`,...freshness(now),...freshness(now))),
  '/admin/offers': async ({ db, now }) => {
    const { vigencia } = await settings(db);
    const rows = await all(q(db,`SELECT o.id,o.product_id,o.price,o.delivery_hours,o.confirmed_at,o.enabled,o.stock,o.lot_expiry,
        p.name AS product,p.sku,s.id AS supplier_id,s.name AS supplier,s.status AS supplier_status
      FROM offers o JOIN products p ON p.id=o.product_id JOIN suppliers s ON s.id=o.supplier_id ORDER BY p.id,s.name`));
    return { rows:rows.map(r=>({ ...r, fresh:!!r.confirmed_at && r.confirmed_at>now-vigencia*DAY })), vigencia, now };
  },
  '/admin/homologations': async ({ db }) => ({
    rows: await all(q(db,`SELECT h.*,s.name AS supplier,s.category,p.name AS product FROM homologations h
      JOIN suppliers s ON s.id=h.supplier_id LEFT JOIN products p ON p.id=h.product_id
      ORDER BY h.reviewed_at IS NOT NULL,h.created_at DESC LIMIT 100`)),
    products: await all(q(db,'SELECT id,name,pack,sku,category,subcategory FROM products WHERE active=1 ORDER BY id')),
  }),
  '/admin/orders': async ({ db, account, now }) => ({ orders:(await orders(db,account)).slice(0,150), now }),
  '/admin/claims': async ({ db, now }) => ({
    rows: await all(q(db,`SELECT c.*,a.business AS buyer,s.name AS supplier,o.buyer_id,g.payout_held,g.paid_at,
        EXISTS(SELECT 1 FROM claim_photos ph WHERE ph.claim_id=c.id) AS has_photo
      FROM claims c JOIN orders o ON o.id=c.order_id JOIN accounts a ON a.id=o.buyer_id JOIN suppliers s ON s.id=c.supplier_id
      JOIN order_suppliers g ON g.order_id=c.order_id AND g.supplier_id=c.supplier_id
      ORDER BY c.closed_at IS NOT NULL,c.opened_at DESC LIMIT 100`)),
    now,
  }),
  '/admin/buyers': ({ db }) => all(q(db,`SELECT a.id,a.business,a.name,a.email,a.business_category,a.assistance,a.created_at,p.district,p.phone,
      (SELECT COUNT(DISTINCT order_id) FROM closed_lines c WHERE c.buyer_id=a.id) AS purchases,
      (SELECT MAX(closed_at) FROM closed_lines c WHERE c.buyer_id=a.id) AS last_purchase,
      (SELECT COUNT(*) FROM claims c JOIN orders o ON o.id=c.order_id WHERE o.buyer_id=a.id AND c.closed_at IS NULL) AS open_claims
    FROM accounts a LEFT JOIN business_profiles p ON p.account_id=a.id WHERE a.role='buyer' ORDER BY a.business`)),
  '/admin/finance': async ({ db, now }) => {
    const { month, monthStart } = period(now);
    const [suppliers, ledgerRows, totals, subs] = await Promise.all([
      all(q(db,`SELECT s.id,s.name,s.status,
          COALESCE(SUM(l.amount),0) AS balance,
          COALESCE(-SUM(CASE WHEN l.kind IN ('cargo','devolucion') THEN l.amount END),0) AS commission,
          COALESCE(SUM(CASE WHEN l.kind='recarga' THEN l.amount END),0) AS recharges,
          (SELECT plan_id FROM subscriptions x WHERE x.supplier_id=s.id) AS plan_id
        FROM suppliers s LEFT JOIN commission_ledger l ON l.supplier_id=s.id GROUP BY s.id ORDER BY s.name`)),
      all(q(db,`SELECT l.*,s.name AS supplier FROM commission_ledger l JOIN suppliers s ON s.id=l.supplier_id ORDER BY l.at DESC,l.id LIMIT 60`)),
      q(db,`SELECT COALESCE(-SUM(CASE WHEN kind IN ('cargo','devolucion') THEN amount END),0) AS commission,
        COALESCE(SUM(CASE WHEN kind='recarga' THEN amount END),0) AS recharges,
        (SELECT COALESCE(SUM(amount),0) FROM closed_lines WHERE closed_at>=?) AS gmv
        FROM commission_ledger WHERE at>=?`,monthStart,monthStart).first(),
      adminRevenue(db,month),
    ]);
    return { suppliers, ledger:ledgerRows, month, totals, subscriptions:subs };
  },
  '/admin/invites': ({ db }) => all(q(db,`SELECT i.*,a.business FROM invites i JOIN accounts a ON a.id=i.buyer_id
    ORDER BY i.status<>'nueva',i.created_at DESC LIMIT 100`)),
  '/admin/announcements': ({ db }) => all(q(db,'SELECT * FROM announcements ORDER BY created_at DESC LIMIT 50')),
  '/admin/interventions': async ({ db, now }) => {
    await detectAlerts(db,now);
    await campaigns(db,now);
    return all(q(db,'SELECT * FROM interventions ORDER BY closed_at IS NOT NULL,created_at DESC,id DESC LIMIT 150'));
  },
  '/admin/resources': ({ db, now }) => currentRA1(db,now),
  '/admin/audits': async ({ db }) => ({ probes:SONDEOS,
    records:await all(q(db,'SELECT * FROM audits ORDER BY created_at DESC,id DESC LIMIT 100')) }),
  '/admin/s4': ({ db, now }) => s4Overview(db,now),
  '/admin/market': async ({ db }) => ({ ...await marketContext(db),
    all: await all(q(db,'SELECT * FROM market_signals ORDER BY active DESC,probability*impact DESC,published_on DESC LIMIT 80')),
    dimensions: DIMENSIONES, manual: await all(q(db,'SELECT * FROM s4_signals ORDER BY created_at DESC LIMIT 30')) }),
  '/admin/protocols': ({ db }) => listProtocols(db),
  '/admin/coordination': async ({ db, now }) => {
    const oscillations = await detectOscillations(db,now);
    return { mechanisms:await mechanismStatus(db,now), oscillations, meetings:await listMeetings(db), week:period(now).week, now };
  },
  '/admin/log': ({ db }) => all(q(db,'SELECT l.*,a.name FROM admin_log l LEFT JOIN accounts a ON a.id=l.actor ORDER BY l.at DESC,l.id LIMIT 120')),
};

// ---------------------------------------------------------------- Administrador: acciones

const ACTIONS = [
  [/^\/admin\/suppliers\/[\w-]+\/approve$/,'Aprobó un proveedor'], [/^\/admin\/suppliers\/[\w-]+\/reject$/,'Rechazó un proveedor'],
  [/^\/admin\/suppliers\/[\w-]+\/suspend$/,'Suspendió un proveedor'], [/^\/admin\/suppliers\/[\w-]+\/reactivate$/,'Reactivó un proveedor'],
  [/^\/admin\/suppliers\/[\w-]+\/check$/,'Registró una verificación de curaduría'], [/^\/admin\/suppliers\/[\w-]+\/balance$/,'Ajustó un saldo de comisión'],
  [/^\/admin\/offers\/[\w-]+\/pause$/,'Pausó una oferta'], [/^\/admin\/offers\/[\w-]+\/enable$/,'Habilitó una oferta'],
  [/^\/admin\/homologations\//,'Resolvió una homologación'], [/^\/admin\/products\//,'Editó una ficha del catálogo'],
  [/^\/admin\/claims\//,'Cerró un reclamo'], [/^\/admin\/orders\//,'Anuló un despacho'],
  [/^\/admin\/assistance\//,'Atendió una consulta'], [/^\/admin\/complaints\//,'Respondió una queja o sugerencia'],
  [/^\/admin\/invites\//,'Actualizó una invitación'], [/^\/admin\/announcements/,'Publicó o cerró un aviso'],
  [/^\/admin\/campaigns/,'Gestionó una campaña'], [/^\/admin\/tasks\//,'Completó una tarea de campaña'],
  [/^\/admin\/manchas/,'Gestionó una ronda de mancha'], [/^\/admin\/alerts/,'Gestionó una señal algedónica'],
  [/^\/admin\/interventions/,'Gestionó una intervención'], [/^\/admin\/resources/,'Gestionó recursos'],
  [/^\/admin\/audits/,'Gestionó un sondeo'], [/^\/admin\/s4/,'Registró inteligencia de entorno'],
  [/^\/admin\/market/,'Actualizó fuentes o señales de mercado'], [/^\/admin\/ranking-changes/,'Anunció un cambio de criterio'],
  [/^\/admin\/proposals\//,'Trató una propuesta del S4'], [/^\/admin\/protocols\//,'Votó o cambió un protocolo del S5'],
  [/^\/admin\/oscillations/,'Gestionó una oscilación'], [/^\/admin\/meetings/,'Registró la reunión del S2'],
  [/^\/admin\/demo\//,'Cargó un escenario de demostración'],
];

async function logAction(db, account, path, body, now) {
  const action = ACTIONS.find(([pattern])=>pattern.test(path))?.[1] ?? 'Acción de administrador';
  const target = path.split('/').slice(3).find(part=>!/^(approve|reject|suspend|reactivate|check|balance|pause|enable|close|attend|reply|resolve|respond|status|end|done|task|vote|deactivate|cancel|correct|fulfill|evidence|core|toggle|advance)$/.test(part)) ?? null;
  const detail = clean(body.reason || body.resolution || body.note || body.decision || body.response || body.body || body.cause ||
    body.name || body.title || body.description || body.commitment || body.agreements || body.evidence || body.detail, 200) || null;
  await q(db,'INSERT INTO admin_log(id,at,actor,founder_no,action,target,detail) VALUES(?,?,?,?,?,?,?)',
    uid(),now,account.id,account.founder_no??null,action,target,detail).run();
}

export async function adminOperations(db, env, account, method, path, body, now, need) {
  if (method === 'GET') {
    const read = adminReads[path];
    if (read) return read({ db, env, account, now });
    const mancha = await adminMancha(db,account,method,path,body,now,need);
    return mancha ? mancha.data : null;
  }
  if (method !== 'POST') return null;
  const result = await adminWrite(db,env,account,path,body,now,need);
  if (result !== null) await logAction(db,account,path,body,now);
  return result;
}

// Crea la ficha estándar de un producto propuesto y resuelve la homologación en la misma operación.
async function createProduct(db,id,body,actor,now,need) {
  const row = await q(db,`SELECT h.id,s.category FROM homologations h JOIN suppliers s ON s.id=h.supplier_id
    WHERE h.id=? AND h.reviewed_at IS NULL`,id).first();
  need(row,409,'Ya estaba resuelta.');
  const name = clean(body.name,80), pack = clean(body.pack,100), subcategory = clean(body.subcategory,40);
  const base = aBase(Number(body.content),body.measure);
  const weight = Number(body.weight_kg), shelf = body.min_shelf_days ?? 0;
  need(name.length>=4 && pack.length>=4 && subcategory.length>=3,400,'Completa el nombre, la presentación y la subcategoría.');
  need(EMPAQUES.some(e=>e.id===body.package) && base,400,'Elige el empaque e indica cuánto contiene.');
  need(weight>0 && weight<=2000,400,'Indica el peso aproximado en kilos.');
  need(int(shelf,0,3650),400,'Revisa la vida útil mínima.');
  const products = await all(q(db,'SELECT id,name,pack,sku,category,package,content,unit FROM products'));
  const same = products.find(p=>p.category===row.category && mismaFicha({ name,package:body.package,content:base.contenido,unit:base.unidad },p));
  need(!same,409,`Ya existe: «${same?.name}, ${same?.pack}» (${same?.sku}). Usa «Aprobar» con esa referencia.`);
  // Nunca reutiliza el número de una referencia con ficha técnica fija en el código.
  const productId = Math.max(FICHAS.length,...products.map(p=>p.id))+1;
  const sku = crearSku(row.category,name,body.package,base.contenido,base.unidad,products.map(p=>p.sku));
  await db.batch([
    q(db,`INSERT INTO products(id,name,pack,category,eco,anchor,active,updated_at,updated_by,sku,subcategory,content,unit,package,weight_kg,storage,quality,uses,min_shelf_days)
      VALUES(?,?,?,?,?,0,1,?,?,?,?,?,?,?,?,?,?,?,?)`,productId,name,pack,row.category,body.eco?1:0,now,actor,sku,subcategory,
      base.contenido,base.unidad,body.package,weight,clean(body.storage,240)||null,clean(body.quality,300)||null,clean(body.uses,200)||null,shelf),
    q(db,`UPDATE homologations SET result='aprobado',product_id=?,reviewed_at=?,reviewed_by=? WHERE id=? AND reviewed_at IS NULL`,productId,now,actor,id),
  ]);
  return { ok:true, product_id:productId, sku };
}

async function adminWrite(db, env, account, path, body, now, need) {
  const actor = account.id;
  const { week } = period(now);
  const founder = (n, message) => need(account.founder_no===n,403,message);
  const anyFounder = () => need(account.founder_no,403,'Entra con una cuenta de fundador.');

  const mancha = await adminMancha(db,account,'POST',path,body,now,need);
  if (mancha) return mancha.data;

  if (path === '/admin/demo/reset') {
    need(env.DEMO_RESET_ENABLED==='true',403,'El escenario de demostración está deshabilitado.');
    return seedHarinas(db,now);
  }
  const review = path.match(new RegExp(`^/admin/suppliers/(${validId})/(approve|reject|suspend|reactivate)$`));
  if (review) {
    const [,id,op] = review;
    const reason = clean(body.reason);
    need(reason.length>=5,400,'Escribe un motivo de al menos cinco caracteres.');
    if (op==='approve') {
      const current = await q(db,'SELECT status FROM suppliers WHERE id=?',id).first();
      if (current?.status==='pendiente') {
        const done = await q(db,'SELECT COUNT(*) AS n FROM supplier_checks WHERE supplier_id=? AND ok=1',id).first();
        need(done.n===CHECKS.length,409,'Completa las cinco verificaciones de curaduría antes de aprobar.');
      }
    }
    const { from,to,enabled } = states[op];
    const marks = from.map(()=>'?').join(',');
    const [,updated] = await db.batch([
      q(db,`INSERT INTO supplier_events(supplier_id,from_status,to_status,reason,actor,at)
        SELECT id,status,?,?,?,? FROM suppliers WHERE id=? AND status IN (${marks})`,to,reason,actor,now,id,...from),
      q(db,`UPDATE suppliers SET status=?,enabled=?,review_note=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status IN (${marks})`,
        to,enabled,reason,actor,now,id,...from),
    ]);
    need(updated.meta.changes,409,'La revisión cambió. Actualiza la lista.');
    await campaigns(db,now);
    return { ok:true };
  }
  const check = path.match(new RegExp(`^/admin/suppliers/(${validId})/check$`));
  if (check) {
    need(CHECKS.includes(body.item) && int(body.ok,0,1),400,'Selecciona la verificación y su resultado.');
    need(await q(db,'SELECT id FROM suppliers WHERE id=?',check[1]).first(),404,'No se encontró el proveedor.');
    await q(db,`INSERT INTO supplier_checks(supplier_id,item,ok,note,at,actor) VALUES(?,?,?,?,?,?)
      ON CONFLICT(supplier_id,item) DO UPDATE SET ok=excluded.ok,note=excluded.note,at=excluded.at,actor=excluded.actor`,
      check[1],body.item,body.ok,clean(body.note,200)||null,now,actor).run();
    return { ok:true };
  }
  const adjust = path.match(new RegExp(`^/admin/suppliers/(${validId})/balance$`));
  if (adjust) {
    const note = clean(body.note,160);
    need(int(body.amount,-100000,100000) && body.amount!==0 && note.length>=5,400,'Indica un ajuste de hasta S/ 1 000 y su motivo.');
    need(await q(db,'SELECT id FROM suppliers WHERE id=?',adjust[1]).first(),404,'No se encontró el proveedor.');
    await q(db,`INSERT INTO commission_ledger(id,supplier_id,kind,amount,at,note,actor) VALUES(?,?,'ajuste',?,?,?,?)`,
      uid(),adjust[1],body.amount,now,note,actor).run();
    return { ok:true, balance:await balance(db,adjust[1]) };
  }
  const offer = path.match(new RegExp(`^/admin/offers/(${validId})/(pause|enable)$`));
  if (offer) {
    need(clean(body.reason).length>=5,400,'Escribe el motivo.');
    const result = await q(db,'UPDATE offers SET enabled=? WHERE id=?',offer[2]==='enable'?1:0,offer[1]).run();
    need(result.meta.changes,404,'No se encontró la oferta.');
    await campaigns(db,now);
    return { ok:true };
  }
  const homologation = path.match(new RegExp(`^/admin/homologations/(${validId})/(approve|reject)$`));
  if (homologation) {
    const [,id,op] = homologation;
    if (op==='approve') {
      const product = await q(db,`SELECT p.id FROM products p JOIN homologations h ON h.id=? JOIN suppliers s ON s.id=h.supplier_id
        WHERE p.id=? AND p.active=1 AND p.category=s.category`,id,body.product_id??0).first();
      need(product,400,'Elige un producto activo de la categoría del proveedor.');
      const result = await q(db,`UPDATE homologations SET result='aprobado',product_id=?,reviewed_at=?,reviewed_by=? WHERE id=? AND reviewed_at IS NULL`,
        product.id,now,actor,id).run();
      need(result.meta.changes,409,'Ya estaba resuelta.');
    } else {
      const reason = clean(body.reason,200);
      need(reason.length>=5,400,'Explica por qué se rechaza.');
      const result = await q(db,`UPDATE homologations SET result='rechazado',detail=?,reviewed_at=?,reviewed_by=? WHERE id=? AND reviewed_at IS NULL`,
        reason,now,actor,id).run();
      need(result.meta.changes,409,'Ya estaba resuelta.');
    }
    return { ok:true };
  }
  const create = path.match(new RegExp(`^/admin/homologations/(${validId})/create$`));
  if (create) return createProduct(db,create[1],body,actor,now,need);
  const claim = path.match(new RegExp(`^/admin/claims/(${validId})/close$`));
  if (claim) return closeClaim(db,claim[1],body,actor,now,need);
  const cancel = path.match(/^\/admin\/orders\/(\d+)\/cancel$/);
  if (cancel) {
    const orderId = Number(cancel[1]), supplier = clean(body.supplier,80), reason = clean(body.reason,200);
    need(supplier && reason.length>=5,400,'Indica el despacho y el motivo.');
    const group = await q(db,'SELECT * FROM order_suppliers WHERE order_id=? AND supplier_id=?',orderId,supplier).first();
    need(group && !group.cancelled_at && !group.received_at && !group.paid_at,409,'Ese despacho ya no se puede anular.');
    await db.batch([
      q(db,`UPDATE offers SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=? AND offer_id=offers.id)
        WHERE stock IS NOT NULL AND id IN (SELECT offer_id FROM order_items WHERE order_id=? AND supplier_id=?)`,orderId,orderId,supplier),
      q(db,'UPDATE order_suppliers SET cancelled_at=?,cancel_reason=? WHERE order_id=? AND supplier_id=?',now,`Anulado por Mallki: ${reason}`,orderId,supplier),
    ]);
    return { ok:true };
  }
  const support = path.match(new RegExp(`^/admin/assistance/(${validId})/(attend|reply|close)$`));
  if (support) {
    const [,id,op] = support;
    if (op==='attend') {
      const result = await q(db,`UPDATE assistance_requests SET status='atendida',attended_at=?,first_reply_at=COALESCE(first_reply_at,?)
        WHERE id=? AND status='pendiente'`,now,now,id).run();
      need(result.meta.changes,409,'El estado cambió. Actualiza la pantalla antes de continuar.');
    } else if (op==='reply') {
      const message = clean(body.body,500);
      need(message.length>=2,400,'Escribe la respuesta.');
      need(await q(db,'SELECT id FROM assistance_requests WHERE id=? AND closed_at IS NULL',id).first(),409,'La conversación ya se cerró.');
      await db.batch([
        q(db,`INSERT INTO support_messages(id,request_id,author,author_name,body,at) VALUES(?,?,'equipo',?,?,?)`,uid(),id,account.name??'Equipo Mallki',message,now),
        q(db,`UPDATE assistance_requests SET status='atendida',attended_at=COALESCE(attended_at,?),first_reply_at=COALESCE(first_reply_at,?) WHERE id=?`,now,now,id),
      ]);
    } else {
      const result = await q(db,'UPDATE assistance_requests SET closed_at=? WHERE id=? AND closed_at IS NULL AND first_reply_at IS NOT NULL',now,id).run();
      need(result.meta.changes,409,'Responde antes de cerrar la conversación.');
    }
    return { ok:true };
  }
  const complaint = path.match(new RegExp(`^/admin/complaints/(${validId})/respond$`));
  if (complaint) {
    const response = clean(body.response,500);
    need(response.length>=5,400,'Escribe la respuesta.');
    const result = await q(db,`UPDATE complaints SET status='respondida',response=?,responded_at=?,responded_by=? WHERE id=? AND status='abierta'`,
      response,now,account.name??actor,complaint[1]).run();
    need(result.meta.changes,409,'Ya fue respondida.');
    return { ok:true };
  }
  const invite = path.match(new RegExp(`^/admin/invites/(${validId})/status$`));
  if (invite) {
    need(['contactada','registrada','descartada'].includes(body.status),400,'Selecciona el estado.');
    const result = await q(db,'UPDATE invites SET status=? WHERE id=?',body.status,invite[1]).run();
    need(result.meta.changes,404,'No se encontró la invitación.');
    return { ok:true };
  }
  if (path === '/admin/announcements') {
    const title = clean(body.title,90), text = clean(body.body,400);
    need(['todos','buyer','supplier'].includes(body.audience) && title.length>=3 && text.length>=10 && int(body.days,1,90),
      400,'Completa el público, el título, el mensaje y la duración.');
    await q(db,'INSERT INTO announcements(id,audience,title,body,created_at,expires_at,created_by) VALUES(?,?,?,?,?,?,?)',
      uid(),body.audience,title,text,now,now+body.days*DAY,actor).run();
    return { ok:true };
  }
  const announcement = path.match(new RegExp(`^/admin/announcements/(${validId})/end$`));
  if (announcement) {
    const result = await q(db,'UPDATE announcements SET expires_at=? WHERE id=? AND (expires_at IS NULL OR expires_at>?)',now,announcement[1],now).run();
    need(result.meta.changes,404,'El aviso ya terminó.');
    return { ok:true };
  }
  if (path === '/admin/alerts') {
    const detail = clean(body.detail);
    need(int(body.signal,3,6) && detail.length>=5,400,'Selecciona la señal y describe lo ocurrido.');
    const result = await addAlert(db,body.signal,detail,now).run();
    need(result.meta.changes,409,'Ya hay una alerta abierta de ese tipo.');
    return { ok:true };
  }
  if (path === '/admin/campaigns') {
    const name = clean(body.name,120);
    need(name.length>=3 && int(body.product_id,1,Number.MAX_SAFE_INTEGER) && int(body.starts_at,1,4_000_000_000) && int(body.target_buyers,1,10000),
      400,'Completa el producto, el nombre, la fecha y la meta de compradores.');
    const unit = ['U1','U2','U3'].includes(body.unit) ? body.unit : 'U1';
    const owner = int(body.owner_founder,1,5) ? body.owner_founder : { U1:1, U2:2, U3:3 }[unit];
    const budget = int(body.budget ?? 0,0,10_000_000) ? body.budget ?? 0 : 0;
    const product = (await coverage(db,now)).find(row=>row.id===body.product_id);
    need(product?.active,400,'El producto debe estar activo en el catálogo.');
    const id = uid();
    const tasks = (Array.isArray(body.tasks) ? body.tasks : [
      { title:'Verificar 3 ofertas vigentes antes de abrir', founder_no:2 },
      { title:'Avisar con 7 días y reservar cupos de acompañamiento', founder_no:1 },
      { title:'Revisar precios y entorno del producto', founder_no:3 },
    ]).slice(0,8).filter(t=>clean(t?.title,120).length>=3 && int(t.founder_no,1,5));
    await db.batch([
      q(db,`INSERT INTO campaigns(id,product_id,name,partner,starts_at,target_buyers,status,reason,created_by,created_at,red_since,unit,owner_founder,budget)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,product.id,name,clean(body.partner,120)||null,body.starts_at,body.target_buyers,
        campaignStatus(product.offers),campaignReason(product.offers),actor,now,product.offers<OFERTAS_AMBAR?now:null,unit,owner,budget),
      ...tasks.map(t=>q(db,'INSERT INTO campaign_tasks(id,campaign_id,title,founder_no) VALUES(?,?,?,?)',uid(),id,clean(t.title,120),t.founder_no)),
    ]);
    return { id,status:campaignStatus(product.offers) };
  }
  const campaign = path.match(new RegExp(`^/admin/campaigns/(${validId})/(close|task)$`));
  if (campaign) {
    const [,id,op] = campaign;
    if (op==='close') {
      const result = await q(db,"UPDATE campaigns SET status='cerrada' WHERE id=? AND status<>'cerrada'",id).run();
      need(result.meta.changes,409,'La campaña ya está cerrada.');
    } else {
      const title = clean(body.title,120);
      need(title.length>=3 && int(body.founder_no,1,5),400,'Escribe la tarea y elige quién la hace.');
      need(await q(db,'SELECT id FROM campaigns WHERE id=?',id).first(),404,'No se encontró la campaña.');
      await q(db,'INSERT INTO campaign_tasks(id,campaign_id,title,founder_no) VALUES(?,?,?,?)',uid(),id,title,body.founder_no).run();
    }
    return { ok:true };
  }
  const taskDone = path.match(new RegExp(`^/admin/tasks/(${validId})/done$`));
  if (taskDone) {
    const result = await q(db,'UPDATE campaign_tasks SET done_at=? WHERE id=? AND done_at IS NULL',now,taskDone[1]).run();
    need(result.meta.changes,409,'La tarea ya estaba completa.');
    return { ok:true };
  }
  if (path === '/admin/interventions') {
    const cause = clean(body.cause);
    need(['C3','C4'].includes(body.channel) && unitIds.includes(body.unit) && cause.length>=5,400,'Completa el canal, la unidad y la causa.');
    await q(db,`INSERT INTO interventions(id,channel,unit,cause,deadline,created_at,source) VALUES(?,?,?,?,?,?,'manual')`,
      uid(),body.channel,body.unit,cause,int(body.deadline,now,4_000_000_000)?body.deadline:null,now).run();
    return { ok:true };
  }
  if (path === '/admin/resources/review') {
    const record = await currentRA1(db,now,true);
    await s4Overview(db,now,true);
    return record;
  }
  if (path === '/admin/resources') {
    const commitment = clean(body.commitment);
    need(['RA2','RA3','RA4'].includes(body.resource) && commitment.length>=5 &&
      [body.u1,body.u2,body.u3].every(n=>int(n,0,100)) && body.u1+body.u2+body.u3===100,400,'Ingresa un acuerdo y un reparto que sume 100 %.');
    await q(db,`INSERT INTO resource_allocations(resource,u1_pct,u2_pct,u3_pct,commitment,rule,valid_from)
      VALUES(?,?,?,?,?,'Acuerdo de recursos del Sistema 3',?)`,body.resource,body.u1,body.u2,body.u3,commitment,now).run();
    return { ok:true };
  }
  if (path === '/admin/audits/run') {
    const assigned = SONDEOS.find(p=>p.probe===body.probe);
    need(assigned,400,'Selecciona un sondeo.');
    need(assigned.founder===account.founder_no,403,`Este sondeo lo ejecuta el Fundador ${assigned.founder}: nadie audita lo que opera.`);
    return runProbe(db,body.probe,now);
  }
  if (path === '/admin/s4/signals') {
    const event = clean(body.event), source = clean(body.source,180);
    founder(3,'El Fundador 3 registra las señales del Sistema 4.');
    need(['D3','D5','D6'].includes(body.dimension) && event.length>=5 && source.length>=3,400,'Ingresa el evento y su fuente.');
    await q(db,`INSERT INTO s4_signals(id,dimension,event,source,impact,created_at,created_by) VALUES(?,?,?,?,?,?,?)`,
      uid(),body.dimension,event,source,clean(body.impact),now,actor).run();
    return { ok:true };
  }
  if (path === '/admin/s4/review') {
    founder(3,'El Fundador 3 registra la revisión del Sistema 4.');
    return s4Overview(db,now,true);
  }
  if (path === '/admin/market/refresh') return { sources:await refreshMarket(db,now,{ force:true }) };
  if (path === '/admin/market/signal') {
    founder(3,'El Fundador 3 (S4) publica las señales del mercado.');
    const title = clean(body.title,140), summary = clean(body.summary,400), source = clean(body.source,120), action = clean(body.action,240);
    const url = /^https?:\/\/\S+$/.test(body.url??'') ? clean(body.url,400) : null;
    need(signalKinds.includes(body.kind) && ['nacional','mundial'].includes(body.scope) && title.length>=8 && summary.length>=10 &&
      source.length>=3 && action.length>=8 && int(body.probability,1,5) && int(body.impact,1,5) && /^\d{4}-\d{2}-\d{2}$/.test(body.published_on??''),
      400,'Completa el hecho, su fuente, la fecha, la probabilidad, el impacto y qué conviene hacer.');
    await q(db,`INSERT INTO market_signals(id,kind,scope,title,summary,source,url,published_on,fetched_at,probability,impact,affects,action,live,active,created_by)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,0,1,?)`,uid(),body.kind,body.scope,title,summary,source,url,body.published_on,now,
      body.probability,body.impact,/^(\d+:-?\d(\.\d+)?)(,\d+:-?\d(\.\d+)?)*$/.test(body.affects??'')?body.affects:'',action,actor).run();
    return { ok:true };
  }
  const market = path.match(new RegExp(`^/admin/market/(${validId})/toggle$`));
  if (market) {
    founder(3,'El Fundador 3 (S4) decide qué señales se muestran.');
    const result = await q(db,'UPDATE market_signals SET active=1-active WHERE id=?',market[1]).run();
    need(result.meta.changes,404,'No se encontró la señal.');
    return { ok:true };
  }
  if (path === '/admin/ranking-changes') {
    const description = clean(body.description);
    need(description.length>=5 && int(body.effective_at,now+AVISO_CAMBIO_CRITERIOS_H*HOUR,4_000_000_000),
      400,'Anuncia el cambio de criterio con al menos 72 horas de anticipación.');
    await q(db,'INSERT INTO ranking_changes VALUES(?,?,?,?,?)',uid(),description,now,body.effective_at,actor).run();
    return { ok:true };
  }
  const protocol = path.match(new RegExp(`^/admin/protocols/(${validId})/(vote|deactivate)$`));
  if (protocol) {
    anyFounder();
    const [,id,op] = protocol;
    if (op==='deactivate') {
      founder(3,'El Fundador 3 declara el fin de la alerta.');
      need(await deactivateProtocol(db,id,now,actor),409,'El protocolo no está activo.');
      return { ok:true };
    }
    need(int(body.vote,0,1),400,'Selecciona un voto válido.');
    const outcome = await voteProtocol(db,id,account.founder_no,body.vote,now,actor);
    need(outcome,409,'El protocolo ya está activo o tu voto ya quedó registrado.');
    return outcome;
  }
  if (path === '/admin/oscillations') {
    anyFounder();
    const description = clean(body.description,300), units = clean(body.units,40);
    need(/^M[1-8]$/.test(body.mechanism??'') && description.length>=8 && units.length>=2,400,'Elige el mecanismo, las unidades y describe la oscilación.');
    await q(db,'INSERT INTO oscillations(id,mechanism,units,description,detected_at,created_by) VALUES(?,?,?,?,?,?)',
      uid(),body.mechanism,units,description,now,actor).run();
    return { ok:true };
  }
  const oscillation = path.match(new RegExp(`^/admin/oscillations/(${validId})/resolve$`));
  if (oscillation) {
    anyFounder();
    const resolution = clean(body.resolution,300);
    need(resolution.length>=8 && ['S2','S3'].includes(body.level),400,'Escribe cómo se resolvió y en qué nivel.');
    need(body.level==='S2' ? account.founder_no<=3 : account.founder_no===5,403,
      body.level==='S2' ? 'En el S2 resuelven las unidades (Fundadores 1 a 3).' : 'El nivel S3 lo cierra el Fundador 5.');
    const result = await q(db,'UPDATE oscillations SET resolved_at=?,level=?,resolution=? WHERE id=? AND resolved_at IS NULL',
      now,body.level,resolution,oscillation[1]).run();
    need(result.meta.changes,409,'Ya estaba resuelta.');
    return { ok:true };
  }
  if (path === '/admin/meetings') {
    need(account.founder_no>=1 && account.founder_no<=3,403,'La reunión del S2 la registran las unidades (Fundadores 1 a 3).');
    const agenda = clean(body.agenda,400), agreements = clean(body.agreements,600), attendees = clean(body.attendees,80);
    need(agenda.length>=5 && agreements.length>=5 && attendees.length>=2,400,'Completa asistentes, temas y acuerdos.');
    await q(db,`INSERT INTO s2_meetings(week,held_at,attendees,agenda,agreements,minutes,created_by) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(week) DO UPDATE SET held_at=excluded.held_at,attendees=excluded.attendees,agenda=excluded.agenda,
      agreements=excluded.agreements,minutes=excluded.minutes,created_by=excluded.created_by`,
      week,now,attendees,agenda,agreements,int(body.minutes,5,60)?body.minutes:15,actor).run();
    return { ok:true };
  }
  const match = path.match(new RegExp(`^/admin/(alerts|interventions|resources|audits|proposals|products)/(${validId})(?:/(${validId}))?$`));
  if (!match) return null;
  const [,area,id,op] = match;
  let statement;
  if (area==='alerts' && op==='resolve') {
    const resolution = clean(body.resolution);
    need(resolution.length>=5,400,'Registra cómo se resolvió la alerta.');
    statement = q(db,"UPDATE alerts SET status='resuelta',resolution=?,resolved_at=?,resolved_by=? WHERE id=? AND status='abierta'",
      resolution,now,actor,id);
  } else if (area==='interventions' && op==='close') {
    const decision = clean(body.decision);
    need(decision.length>=5,400,'Registra la decisión tomada.');
    statement = q(db,'UPDATE interventions SET decision=?,closed_at=? WHERE id=? AND closed_at IS NULL',decision,now,id);
  } else if (area==='resources' && op==='fulfill') {
    need(typeof body.fulfilled==='boolean',400,'Selecciona si el compromiso se cumplió.');
    statement = q(db,'UPDATE resource_allocations SET fulfilled=? WHERE id=?',+body.fulfilled,id);
  } else if (area==='audits' && op==='correct') {
    statement = q(db,"UPDATE audits SET corrected_at=? WHERE id=? AND result='hallazgo' AND corrected_at IS NULL",now,id);
  } else if (area==='products' && !op) {
    const name=clean(body.name,100), pack=clean(body.pack,100);
    need(name.length>=2 && pack.length>=2 && [0,1].includes(body.eco) && [0,1].includes(body.active),400,'Completa el nombre, la presentación y el estado.');
    const days = body.min_shelf_days;
    need(days===undefined || days===null || int(days,0,3650),400,'Revisa la vida útil mínima.');
    statement=q(db,`UPDATE products SET name=?,pack=?,eco=?,active=?,content=COALESCE(?,content),storage=COALESCE(?,storage),
      quality=COALESCE(?,quality),uses=COALESCE(?,uses),min_shelf_days=COALESCE(?,min_shelf_days),updated_at=?,updated_by=? WHERE id=?`,
      name,pack,body.eco,body.active,clean(body.content,200)||null,clean(body.storage,240)||null,clean(body.quality,300)||null,
      clean(body.uses,200)||null,days??null,now,actor,id);
  } else if (area==='proposals' && op==='evidence') {
    const evidence=clean(body.evidence);
    founder(3,'El Fundador 3 registra la evidencia de las propuestas.');
    need(id!=='P8' && evidence.length>=5,400,'Registra la evidencia del disparador.');
    statement=q(db,`UPDATE proposals SET evidence=?,status='disparador_cumplido',updated_at=?
      WHERE id=? AND status IN ('registrada','disparador_cumplido')`,evidence,now,id);
  } else if (area==='proposals' && op==='core') {
    founder(3,'El Fundador 3 registra el alcance de la propuesta.');
    need(id!=='P8' && !['P3','P5'].includes(id) && typeof body.touches_core==='boolean',400,'Selecciona una propuesta apta para unanimidad.');
    statement=q(db,`UPDATE proposals SET touches_core=?,updated_at=?
      WHERE id=? AND status NOT IN ('aprobada','descartada') AND NOT EXISTS(SELECT 1 FROM votes WHERE proposal_id=?)`,
      +body.touches_core,now,id,id);
  } else if (area==='proposals' && op==='vote') {
    need(id!=='P8',409,'La regla roja impide aprobar logística propia, inventario o trato preferente.');
    need(account.founder_no,403,'Vota con una cuenta de fundador.');
    need(!(['P3','P5'].includes(id) && account.founder_no===3),403,'El Fundador 3 se recusa en decisiones sobre Analítica.');
    need(int(body.vote,0,1),400,'Selecciona un voto válido.');
    need(await castVote(db,id,account.founder_no,body.vote,now),409,'La propuesta ya cerró o tu voto ya quedó registrado.');
    return { ok:true };
  } else {
    return null;
  }
  const result = await statement.run();
  need(result.meta.changes,409,'El estado cambió. Actualiza la pantalla antes de continuar.');
  if (area==='products') await campaigns(db,now);
  return { ok:true };
}
