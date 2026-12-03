import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { aplicarPuntosBasicos } from '../src/shared/dinero.ts';
import { zone } from '../src/shared/reglas.ts';
import { EJEMPLOS_HOMOLOGACION, homologar } from '../src/shared/homologa.ts';
import { SKUS } from '../src/shared/skus.ts';
import { applyCuration, campaigns, currentRA1, detectAlerts, period, scorecard } from '../server/pilot.mjs';
import { all, catalog, dashboard } from '../server/store.mjs';
import { seedHarinas } from '../server/demo.mjs';
import { castVote, runProbe, s4Overview } from '../server/governance.mjs';
import { adminOperations, buyerOperations, supplierOperations } from '../server/operations.mjs';
import { alzaPlanB } from '../src/shared/reglas.ts';
import { supplierCatalog } from '../server/catalogo.mjs';

const now = Math.floor(Date.UTC(2026,10,29,15) / 1000);
const day = 86400;
const need = (condition, status, message) => { if (!condition) throw Object.assign(new Error(message),{status}); };

function adapted(db) {
  return {
    prepare(sql, bindings=[]) {
      const query = db.prepare(sql);
      return {
        bind:(...args)=>this.prepare(sql,args),
        first:async()=>query.get(...bindings)??null,
        all:async()=>({ results:query.all(...bindings) }),
        execute:()=>({ results:query.all(...bindings), meta:db.prepare('SELECT changes() AS changes').get() }),
        run:async()=>({ meta:query.run(...bindings), results:[] }),
      };
    },
    async batch(statements) {
      db.exec('SAVEPOINT work');
      try {
        const output=statements.map(statement=>statement.execute());
        db.exec('RELEASE work');
        return output;
      } catch (error) {
        db.exec('ROLLBACK TO work; RELEASE work');
        throw error;
      }
    },
  };
}

function pilotFixture() {
  const db = new DatabaseSync(':memory:');
  const dir = new URL('../migrations/',import.meta.url);
  for (const file of readdirSync(dir).filter(file=>file.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(file,dir),'utf8'));
  db.exec(`PRAGMA foreign_keys=ON;
    INSERT INTO accounts(id,email,name,business,role,password_hash,created_at) VALUES
      ('b','buyer@demo.example','Comprador','Negocio','buyer','unused',${now-10*day}),
      ('a','admin@demo.example','Equipo','Mallki','admin','unused',${now}),
      ('inti','inti@demo.example','Inti','Inti','supplier','unused',${now}),
      ('qhapaq','qhapaq@demo.example','Qhapaq','Qhapaq','supplier','unused',${now}),
      ('wayna','wayna@demo.example','Wayna','Wayna','supplier','unused',${now});
    INSERT INTO suppliers(id,account_id,name,category,rating) VALUES
      ('inti','inti','Inti','abarrotes',42),('qhapaq','qhapaq','Qhapaq','abarrotes',46),('wayna','wayna','Wayna','abarrotes',39);
    INSERT INTO products(id,name,pack,category,eco) VALUES(4,'Harina sin preparar','Saco','abarrotes',0);
    INSERT INTO offers(id,supplier_id,product_id,price,delivery_hours,confirmed_at) VALUES
      ('harina-inti','inti',4,9900,48,${now}),('harina-qhapaq','qhapaq',4,10300,24,${now}),
      ('harina-wayna','wayna',4,11200,72,${now-8*day});`);
  return { db, api:adapted(db) };
}

function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const filename of ['0001_schema.sql','0002_checkout.sql']) {
    db.exec(readFileSync(new URL(`../migrations/${filename}`,import.meta.url),'utf8'));
  }
  db.exec(`INSERT INTO accounts(id,email,name,business,role,password_hash) VALUES
    ('b','b@mallki.example','Comprador','Negocio','buyer','unused'),
    ('s','s@mallki.example','Proveedor','Distribuidora','supplier','unused');
    INSERT INTO suppliers(id,account_id,name,category,rating) VALUES('s','s','Distribuidora','abarrotes',46);
    INSERT INTO products VALUES(1,'Aceite','Balde 18 L','abarrotes',0);
    INSERT INTO offers VALUES('oil','s',1,11800,24,1000000,1);
    INSERT INTO cart_items VALUES('b','oil',2,11800,24);`);
  return db;
}

test('una referencia complementaria con tres ofertas no cuenta en la cobertura ancla', async()=>{
  const {db,api} = pilotFixture();
  try {
    db.exec(`INSERT INTO products(id,name,pack,category,eco,anchor)
        VALUES(25,'Referencia complementaria','Paquete','abarrotes',0,0);
      INSERT INTO offers(id,supplier_id,product_id,price,delivery_hours,confirmed_at)
        SELECT 'extra-'||id,id,25,10000,24,${now} FROM suppliers;`);
    const visible = await catalog(api,now);
    assert.equal(visible.offers.filter(offer=>offer.product_id===25).length,3);
    assert.deepEqual((await dashboard(api,now)).coverage.map(product=>product.id),[4]);
    assert.equal((await currentRA1(api,now)).covered,0);
  } finally { db.close(); }
});

test('el límite de siete días expira la oferta y conserva el carrito', () => {
  const db = fixture();
  try {
    const checkout = db.prepare("INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES('b',?,'test',1)");
    assert.throws(()=>checkout.run(1604800),/cart_offer_changed/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM cart_items').get().n,1);
    checkout.run(1604799);
    assert.equal(db.prepare('SELECT id FROM orders').get().id,42);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM cart_items').get().n,0);
  } finally { db.close(); }
});

test('precio y versión se validan al confirmar y el precio confirmado queda fijo', () => {
  const db = fixture();
  try {
    db.exec("UPDATE offers SET price=11900,confirmed_at=1000002 WHERE id='oil'");
    const checkout = db.prepare("INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES('b',1000100,'test',?)");
    assert.throws(()=>checkout.run(1),/cart_offer_changed/);
    db.exec('UPDATE cart_items SET seen_price=11900');
    assert.throws(()=>checkout.run(1),/cart_version_changed/);
    checkout.run(2);
    db.exec("UPDATE offers SET price=12100,confirmed_at=1000101 WHERE id='oil'");
    assert.equal(db.prepare('SELECT unit_price FROM order_items').get().unit_price,11900);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM price_changes').get().n,2);
  } finally { db.close(); }
});

test('la comisión se redondea por proveedor y concilia con el pago agrupado', () => {
  const subtotals = [23600,19900,5560];
  const commissions = subtotals.map(amount=>aplicarPuntosBasicos(amount,250));
  assert.deepEqual(commissions,[590,498,139]);
  assert.equal(subtotals.reduce((a,b)=>a+b,0),49060);
  assert.equal(commissions.reduce((a,b)=>a+b,0),1227);
});

test('la zona se calcula con límites inclusivos y una amenaza requiere señal', () => {
  const indicator = { goal:40,alert:35,direction:'up' };
  assert.equal(zone(39.9,indicator),'alerta');
  assert.equal(zone(40,indicator),'meta');
  assert.equal(zone(40,indicator,true),'amenaza');
  assert.equal(zone(null,indicator),null);
});

test('la semilla de harinas conserva pedidos únicos, activa la señal 2 y permite los sondeos', async () => {
  const {db,api}=pilotFixture();
  try {
    db.exec(`INSERT INTO products(id,name,pack,category,eco) VALUES
        (1,'Aceite vegetal','Balde','abarrotes',0),(2,'Arroz extra','Saco','abarrotes',0);
      INSERT INTO offers(id,supplier_id,product_id,price,delivery_hours,confirmed_at,enabled) VALUES
        ('aceite-qhapaq','qhapaq',1,11800,24,${now-8*day},1),
        ('aceite-inti','inti',1,12150,48,${now-9*day},0),
        ('aceite-wayna','wayna',1,11690,72,NULL,1),
        ('oferta-ajena-a-la-semilla','inti',2,19800,48,${now-10*day},0);`);
    await seedHarinas(api,now);
    await seedHarinas(api,now+1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM payments').get().n,12);
    const {offers}=await catalog(api,now+1);
    assert.equal(offers.filter(offer=>offer.product_id===4).length,2);
    assert.equal(offers.filter(offer=>offer.product_id===1).length,3);
    assert.equal(db.prepare("SELECT enabled FROM offers WHERE id='oferta-ajena-a-la-semilla'").get().enabled,0);
    assert.equal((await detectAlerts(api,now+1)).find(row=>row.signal===2).level,'unidad');
    const escalated=await detectAlerts(api,now+1+24*3600);
    assert.equal(escalated.find(row=>row.signal===2).level,'S3');
    assert.equal((await detectAlerts(api,now+1+72*3600)).find(row=>row.signal===2).level,'S5');
    const audit=await runProbe(api,1,now+1);
    assert.match(audit.finding,/Harina sin preparar/);
    assert.equal((await runProbe(api,2,now+1)).result,'ok');
    assert.equal((await runProbe(api,4,now+1)).result,'ok');
    const panel = await scorecard(api,now+1);
    assert.equal(panel.indicators.length,15);
    assert.deepEqual(panel.indicators.map(ind=>ind.gap),
      ['B1','B3','B3','B1','B1','B2, B4','B4','B4','B1','B3','B6','B8','B8','B8','B5']);
    assert.equal(panel.indicators[8].name,'GMV (valor de las transacciones cerradas)');
    assert.equal(panel.indicators[9].name,'Churn (pérdida de compradores)');
    assert.notEqual(panel.indicators[1].value,null);
    const strategy=await s4Overview(api,now+1,true);
    assert.equal(strategy.sensors.find(x=>x.id==='D2').state,'alerta');
    assert.equal(strategy.proposals.find(x=>x.id==='P7').trigger,false);
  } finally { db.close(); }
});

test('dos de cien cambios de precio alertan y uno de cien queda debajo del umbral', async () => {
  const {db,api}=pilotFixture();
  try {
    const insert=db.prepare('INSERT INTO checkout_attempts(buyer_id,at,ok,reason) VALUES(?,?,?,?)');
    for(let i=0;i<100;i++) insert.run('b',now,i===0?0:1,i===0?'cart_offer_changed':null);
    assert.equal((await detectAlerts(api,now)).some(row=>row.signal===1),false);
    db.prepare("UPDATE checkout_attempts SET ok=0,reason='cart_offer_changed' WHERE id=2").run();
    assert.equal((await detectAlerts(api,now)).filter(row=>row.signal===1).length,1);
    assert.equal((await detectAlerts(api,now)).filter(row=>row.signal===1).length,1);
  } finally { db.close(); }
});

test('M1 abre campañas al confirmar una tercera oferta y deriva la falta de oferta sostenida a C4', async () => {
  const {db,api}=pilotFixture();
  try {
    const {id,status}=await adminOperations(api,{}, {id:'a'},'POST','/admin/campaigns',
      {product_id:4,name:'Abastecimiento de harina',starts_at:now,target_buyers:14},now,need);
    assert.equal(status,'postergada');
    db.prepare("UPDATE offers SET confirmed_at=? WHERE id='harina-wayna'").run(now);
    assert.equal((await campaigns(api,now))[0].status,'abierta');
    db.exec('UPDATE offers SET enabled=0');
    await campaigns(api,now);
    await campaigns(api,now+28*day);
    const intervention=db.prepare("SELECT * FROM interventions WHERE channel='C4'").get();
    assert.match(intervention.id,new RegExp(id));
    const resources=await currentRA1(api,now+28*day,true);
    assert.equal(resources.allocations[0].u2_pct,60);
  } finally { db.close(); }
});

test('curaduría conserva venta durante revisión y una suspensión impide un checkout pendiente', async () => {
  const {db,api}=pilotFixture();
  try {
    db.prepare('INSERT INTO cart_items VALUES(?,?,?,?,?)').run('b','harina-inti',1,9900,48);
    db.prepare("INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES('b',?,'first',1)").run(now);
    db.prepare("INSERT INTO ratings VALUES(42,'inti',2,NULL,?)").run(now);
    await applyCuration(api,now);
    assert.equal(db.prepare("SELECT status FROM suppliers WHERE id='inti'").get().status,'en_revision');
    assert.equal((await catalog(api,now)).offers.some(item=>item.id==='harina-inti'),true);
    db.prepare('INSERT INTO cart_items VALUES(?,?,?,?,?)').run('b','harina-inti',1,9900,48);
    await adminOperations(api,{}, {id:'a'},'POST','/admin/suppliers/inti/suspend',{reason:'Calificación revisada'},now,need);
    assert.equal((await catalog(api,now)).offers.some(item=>item.id==='harina-inti'),false);
    assert.throws(()=>db.prepare("INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES('b',?,'second',3)").run(now),/cart_offer_changed/);
  } finally { db.close(); }
});

test('M8 libera la liquidación al cerrar, el cupo deja la solicitud 11 en espera y el umbral M4 es de 72 horas', async () => {
  const {db,api}=pilotFixture();
  try {
    db.prepare('INSERT INTO cart_items VALUES(?,?,?,?,?)').run('b','harina-inti',1,9900,48);
    db.prepare("INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version) VALUES('b',?,'first',1)").run(now);
    db.prepare("INSERT INTO claims(id,order_id,supplier_id,description,opened_at,amount) VALUES('c',42,'inti','Problema',?,60000)").run(now);
    db.prepare("UPDATE claims SET escalated_at=? WHERE id='c'").run(now);
    assert.equal(db.prepare('SELECT payout_held FROM order_suppliers').get().payout_held,1);
    await adminOperations(api,{}, {id:'a'},'POST','/admin/claims/c/close',{compensation:55000},now,need);
    assert.equal(db.prepare('SELECT payout_held FROM order_suppliers').get().payout_held,0);
    assert.equal(db.prepare('SELECT channel FROM interventions').get().channel,'C3');
    for(let i=0;i<11;i++) await buyerOperations(api,{id:'b'},'POST','/buyer/assistance/request',{topic:'registro'},now+i,need);
    assert.equal((await all(api.prepare("SELECT * FROM assistance_requests WHERE status='en_espera'"))).length,1);
    assert.equal(period(now).week,'2026-W48');
    await assert.rejects(adminOperations(api,{}, {id:'a'},'POST','/admin/ranking-changes',{description:'Anuncio de prueba',effective_at:now+72*3600-1},now,need),{status:400});
    await adminOperations(api,{}, {id:'a'},'POST','/admin/ranking-changes',{description:'Anuncio de prueba',effective_at:now+72*3600},now,need);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ranking_changes').get().n,1);
  } finally { db.close(); }
});

test('el pago de prueba de Analítico mantiene el orden y cuatro votos aprueban P7', async () => {
  const {db,api}=pilotFixture();
  try {
    const supplier={id:'qhapaq',enabled:1};
    const before=(await catalog(api,now)).offers.map(item=>item.id);
    await supplierOperations(api,supplier,'POST','/supplier/plan',{plan_id:'analitico'},now,need);
    await supplierOperations(api,supplier,'POST','/supplier/plan',{plan_id:'analitico'},now+1,need);
    assert.equal(db.prepare('SELECT amount FROM subscription_payments').get().amount,12900);
    assert.equal((await supplierOperations(api,supplier,'GET','/supplier/insights',{},now,need)).positions[0].rank,2);
    assert.deepEqual((await catalog(api,now)).offers.map(item=>item.id),before);
    for (let i=1;i<=4;i++) await castVote(api,'P7',i,1,now+i);
    assert.equal(db.prepare("SELECT status FROM proposals WHERE id='P7'").get().status,'aprobada');
    await assert.rejects(adminOperations(api,{}, {id:'a',founder_no:5},'POST','/admin/proposals/P8/vote',{vote:1},now,need),{status:409});
  } finally { db.close(); }
});

test('la homologación reconoce cada referencia y no aprueba sola una cantidad distinta', () => {
  for (const sku of SKUS) {
    const r = homologar(`${sku.nombre} ${sku.presentacion}`);
    assert.equal(r.resultado, 'automatico', `${sku.nombre}: ${r.observaciones.join(' ')}`);
    assert.equal(r.n, sku.n);
  }
  assert.equal(homologar('Táper 1 lb con tapa paquete de 100').resultado, 'revision');
  assert.equal(homologar('Leche evaporada caja de 24 x 400 g').resultado, 'revision');
  assert.equal(homologar('Aceite vegetal balde 20 litros').resultado, 'revision');
  assert.equal(homologar('Leche evap. caja 48 latas x 400gr').resultado, 'automatico');
  assert.equal(homologar('servilletas de papel paq x300').resultado, 'automatico');
  // Los ejemplos de cada categoría muestran cinco reconocidos y uno que pasa a revisión.
  for (const [categoria, lineas] of Object.entries(EJEMPLOS_HOMOLOGACION)) {
    const resultados = lineas.map((linea) => homologar(linea));
    assert.equal(resultados.filter((r) => r.resultado === 'automatico').length, 5, categoria);
    assert.ok(resultados.every((r) => SKUS.find((s) => s.n === r.n)?.categoria === categoria), categoria);
  }
});

test('Plan B: se activa con 15 % o más en 13 semanas', () => {
  const serie = (antes, hoy) => [{ week: 100, price: antes }, { week: 106, price: antes }, { week: 113, price: hoy }];
  assert.equal(alzaPlanB(serie(10000, 11500)), 15);
  assert.equal(alzaPlanB(serie(10000, 11499)), null);
  assert.equal(alzaPlanB(serie(10000, 9000)), null);
  assert.equal(alzaPlanB([{ week: 113, price: 11500 }]), null);
});

test('un producto fuera del catálogo se propone, el equipo crea una sola ficha y recién ahí se publica', async () => {
  const { db, api } = pilotFixture();
  const supplier = db.prepare("SELECT * FROM suppliers WHERE id='inti'").get();
  supplier.enabled = 1; supplier.status = 'activo';
  const call = (method, path, body) => supplierCatalog(api, supplier, method, path, body, now, need, async () => {});
  const proposal = { name: 'Vinagre blanco', pack: 'Caja con 12 botellas de 1 L', package: 'caja', content: 12, measure: 'l', brand: 'Valle Norte', price: 4200 };
  await call('POST', '/supplier/proposals', proposal);
  await assert.rejects(call('POST', '/supplier/proposals', proposal), /sigue en revisión/);
  const row = db.prepare('SELECT * FROM homologations WHERE proposal IS NOT NULL').get();
  assert.equal(row.result, 'revision');
  const admin = db.prepare("SELECT * FROM accounts WHERE id='a'").get();
  const create = () => adminOperations(api, {}, admin, 'POST', `/admin/homologations/${row.id}/create`,
    { ...proposal, subcategory: 'Salsas', weight_kg: 13, min_shelf_days: 90 }, now, need);
  await create();
  await assert.rejects(create(), /resuelta/);
  const product = db.prepare("SELECT * FROM products WHERE name='Vinagre blanco'").get();
  assert.equal(product.anchor, 0, 'no altera la meta de cobertura ancla');
  assert.equal(product.content, 12000);
  assert.match(product.sku, /^ABA-VIN-BLA-/);
  await assert.rejects(call('POST', '/supplier/proposals', proposal), /Ya está en el catálogo/);
  await assert.rejects(call('POST', '/supplier/catalog', { product_id: product.id, price: 4200, delivery_hours: 48, lot_expiry: '2026-12-15' }), /días mínimos/);
  await call('POST', '/supplier/catalog', { product_id: product.id, price: 4200, delivery_hours: 48 });
  assert.ok((await catalog(api, now)).offers.some((o) => o.product_id === product.id));
  const again = await call('POST', '/supplier/homologate', { text: 'VINAGRE BLANCO caja 12 x 1 lt' });
  assert.equal(again.data.results[0].resultado, 'revision');
  assert.equal(again.data.results[0].product.id, product.id);
});
