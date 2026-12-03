// Entrada del Worker: sesión, validación común y reparto de rutas.
import { cookie, consumeAuthAttempt, createSession, digest, getAccount, passwordHash, passwordMatches, publicAccount, sessionToken } from './auth.mjs';
import { catalog } from './store.mjs';
import { applyCuration, campaigns, detectAlerts } from './pilot.mjs';
import { adminOperations, buyerOperations, publicOperations, supplierOperations } from './operations.mjs';
import { autoConform, buyerCommerce, supplierCommerce } from './commerce.mjs';
import { offerPhoto, supplierCatalog } from './catalogo.mjs';
import { advanceManchas, buyerMancha, supplierMancha } from './mancha.mjs';
import { accountSupport, buyerExtras } from './apoyo.mjs';
import { buyerPredictive, supplierPredictive } from './predictive.mjs';
import { refreshMarket } from './market.mjs';
import { alertsFor } from './alertas.mjs';
import { detectOscillations } from './governance.mjs';
import { clean, HttpError, jpegResponse, maxPhotoBase64, need, q } from './http.mjs';
import { agruparLecturas } from './lote.mjs';

const json = (data, status = 200, session = null) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(session ? {'Set-Cookie':session} : {}) },
});
const fail = (status, message) => { throw new HttpError(status, message); };
const requireRole = (account, role) => {
  need(account, 401, 'Inicia sesión para continuar.');
  need(account.role === role, 403, 'Esta acción requiere otro rol.');
};
/** Rutas que reciben una foto en base64 necesitan un límite mayor. */
const photoPaths = [/^\/buyer\/orders\/\d+\/(claim|receive)$/, /^\/supplier\/catalog$/];

async function readJson(request, maxLength) {
  need(request.body,400,'Solicitud no válida.');
  let raw = '';
  for await (const chunk of request.body.pipeThrough(new TextDecoderStream())) {
    raw += chunk;
    need(raw.length <= maxLength,413,'La solicitud es demasiado grande.');
  }
  let body;
  try { body = JSON.parse(raw); } catch { throw new HttpError(400,'Solicitud no válida.'); }
  need(body && typeof body === 'object' && !Array.isArray(body),400,'Solicitud no válida.');
  return body;
}

async function claimPhoto(db, account, id) {
  need(account,401,'Inicia sesión para ver la foto.');
  const photo = await q(db,`SELECT p.jpeg FROM claim_photos p
    JOIN claims c ON c.id=p.claim_id JOIN orders o ON o.id=c.order_id
    JOIN suppliers s ON s.id=c.supplier_id
    WHERE p.claim_id=? AND (o.buyer_id=? OR s.account_id=? OR ?='admin')`,
  id,account.id,account.id,account.role).first();
  need(photo,404,'No se encontró la foto del reclamo.');
  return jpegResponse(photo.jpeg);
}

async function authenticate(db, request, env, path, body, now) {
  need(await consumeAuthAttempt(db,request,now),429,'Hay varios intentos recientes. Vuelve a intentar en unos minutos.');
  const email = clean(body.email, 180).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && password.length >= 8 && password.length <= 128,
    400, 'Ingresa un correo válido y una contraseña de 8 a 128 caracteres.');
  let account = await q(db,'SELECT * FROM accounts WHERE email=?',email).first();
  if (path === '/register-supplier') {
    need(!account,409,'Este correo ya tiene una cuenta.');
    const name = clean(body.name,80), business = clean(body.business,100);
    const ruc = clean(body.ruc,20), phone = clean(body.phone,30);
    need(name.length>=2 && business.length>=2 && /^\d{11}$/.test(ruc) &&
      /^\+?[\d ()-]{7,24}$/.test(phone) && ['abarrotes','envases'].includes(body.category),
      400,'Completa el nombre, la empresa, el RUC de 11 dígitos, el teléfono y la categoría.');
    account = { id:crypto.randomUUID(),name,business,role:'supplier' };
    const hash = await passwordHash(password,env.AUTH_PEPPER);
    const [insert] = await db.batch([
      q(db,`INSERT INTO accounts(id,email,name,business,role,password_hash,created_at)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`,account.id,email,name,business,'supplier',hash,now),
      q(db,`INSERT INTO suppliers(id,account_id,name,category,rating,enabled,status,ruc,phone,applied_at)
        SELECT id,id,?, ?,0,0,'pendiente',?,?,? FROM accounts WHERE id=?`,business,body.category,ruc,phone,now,account.id),
      q(db,`INSERT INTO supplier_events(supplier_id,to_status,reason,actor,at)
        SELECT id,'pendiente','Solicitud de registro',account_id,? FROM suppliers WHERE id=?`,now,account.id),
    ]);
    need(insert.meta.changes,409,'Este correo ya tiene una cuenta.');
  } else if (path === '/register') {
    need(!account,409,'Este correo ya tiene una cuenta.');
    const name = clean(body.name, 80);
    const business = clean(body.business, 100);
    need(name.length >= 2 && business.length >= 2,400,'Completa el nombre y el negocio.');
    account = { id: crypto.randomUUID(), name, business, role:'buyer', assistance: body.assistance === true ? 1 : 0 };
    const hash = await passwordHash(password,env.AUTH_PEPPER);
    const businessCategory = ['restaurante','polleria','panaderia','pasteleria','cafeteria','otro'].includes(body.business_category)
      ? body.business_category : null;
    const result = await q(db,`INSERT INTO accounts(id,email,name,business,role,password_hash,assistance,created_at,business_category)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`,account.id,email,name,business,'buyer',hash,account.assistance,now,businessCategory).run();
    need(result.meta.changes,409,'Este correo ya tiene una cuenta.');
  } else {
    const fakeHash = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
    const matches = await passwordMatches(password,env.AUTH_PEPPER,account?.password_hash ?? fakeHash);
    need(account && matches,401,'El correo o la contraseña son incorrectos.');
  }
  return json({ account: publicAccount(account) },200,await createSession(db,request,account,now));
}

async function buyerRoute(db, account, method, path, body, now) {
  requireRole(account,'buyer');
  const extra = await buyerOperations(db,account,method,path,body,now,need);
  if (extra !== null) return json(extra);
  const commerce = await buyerCommerce(db,account,method,path,body,now,need,fail);
  if (commerce) {
    if (commerce.curate) await applyCuration(db,now);
    return json(commerce.data,commerce.status ?? 200);
  }
  const other = await buyerMancha(db,account,method,path,body,now,need)
    ?? await buyerExtras(db,account,method,path,body,now,need);
  if (other) return json(other.data);
  if (method === 'GET' && path === '/buyer/predictive') return json(await buyerPredictive(db,account,now));
  if (method === 'POST' && path === '/buyer/assistance') {
    await q(db,'UPDATE accounts SET assistance=? WHERE id=?',body.assistance === true ? 1 : 0,account.id).run();
    return json({ ok:true });
  }
  throw new HttpError(404,'Ruta no disponible.');
}

async function supplierRoute(db, account, method, path, body, now) {
  requireRole(account,'supplier');
  const supplier = await q(db,'SELECT * FROM suppliers WHERE account_id=?',account.id).first();
  need(supplier,403,'No se encontró el perfil de proveedor.');
  const extra = await supplierOperations(db,supplier,method,path,body,now,need);
  if (extra !== null) return json(extra);
  const handled = await supplierCatalog(db,supplier,method,path,body,now,need,()=>campaigns(db,now))
    ?? await supplierCommerce(db,supplier,account,method,path,body,now,need)
    ?? await supplierMancha(db,supplier,method,path,body,now,need);
  if (handled) return json(handled.data);
  if (method === 'GET' && path === '/supplier/predictive') return json(await supplierPredictive(db,supplier,now));
  throw new HttpError(404,'Ruta no disponible.');
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const path = url.pathname.slice('/api'.length);
      const method = request.method;
      // En las consultas, las lecturas simultáneas se envían en un solo viaje a la base.
      const sesion = env.DB.withSession('first-primary');
      const db = method === 'GET' ? agruparLecturas(sesion) : sesion;
      const now = Math.floor(Date.now()/1000);
      let body = {};
      if (method === 'POST') {
        need(request.headers.get('Origin') === url.origin,403,'La solicitud debe venir de Mallki.');
        need(request.headers.get('Content-Type')?.startsWith('application/json'),415,'Formato de solicitud no válido.');
        body = await readJson(request,photoPaths.some(p=>p.test(path)) ? 12288 + maxPhotoBase64 : 8192);
      }
      if (method === 'POST' && ['/login','/register','/register-supplier'].includes(path)) return await authenticate(db,request,env,path,body,now);
      if (method === 'POST' && path === '/logout') {
        const token = sessionToken(request);
        if (token) await q(db,'DELETE FROM sessions WHERE token_hash=?',await digest(token)).run();
        return json({ ok:true },200,cookie(request));
      }
      if (method === 'GET' && path === '/catalog') {
        await advanceManchas(db,now);
        return json(await catalog(db,now));
      }
      const offerImage = path.match(/^\/offers\/([\w-]{1,120})\/photo$/);
      if (method === 'GET' && offerImage) {
        const photo = await offerPhoto(db,offerImage[1]);
        need(photo,404,'Esa oferta no tiene foto.');
        return photo;
      }
      const publicResult = await publicOperations(db,env,method,path,now);
      if (publicResult !== null) return json(publicResult);
      const account = await getAccount(db,request,now);
      if (method === 'GET' && path === '/me') return json({ account:account ? publicAccount(account) : null });
      const photo = path.match(/^\/claims\/([\w-]{1,80})\/photo$/);
      if (method === 'GET' && photo) return await claimPhoto(db,account,photo[1]);
      if (path.startsWith('/account/')) {
        need(account,401,'Inicia sesión para continuar.');
        if (method === 'GET' && path === '/account/alerts') {
          await autoConform(db,now);
          return json(await alertsFor(db,account,now));
        }
        const result = await accountSupport(db,env,account,method,path,body,now,need);
        if (result) return json(result.data);
      }
      if (path.startsWith('/buyer/')) return await buyerRoute(db,account,method,path,body,now);
      if (path.startsWith('/supplier/')) return await supplierRoute(db,account,method,path,body,now);
      if (path.startsWith('/admin/')) {
        requireRole(account,'admin');
        const result = await adminOperations(db,env,account,method,path,body,now,need);
        if (result !== null) return json(result);
      }
      throw new HttpError(404,'Ruta no disponible.');
    } catch (error) {
      if (error instanceof HttpError) return json({ error:error.message },error.status);
      console.error(error);
      return json({ error:'Mallki no pudo completar la operación. Vuelve a intentar.' },500);
    }
  },
  async scheduled(controller, env) {
    const db = env.DB.withSession('first-primary');
    const now = Math.floor(controller.scheduledTime/1000);
    await autoConform(db,now);
    await advanceManchas(db,now);
    await detectAlerts(db,now);
    await campaigns(db,now);
    await detectOscillations(db,now);
    await refreshMarket(db,now);
  },
};
