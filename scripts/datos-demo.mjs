// Datos de demostración de Mallki. Todo es ficticio (negocios, personas, direcciones, RUC y registros),
// salvo las señales de mercado, que citan su fuente y fecha.
import { PROVEEDORES } from '../src/shared/proveedores.ts';
import { ANCHOR_SKU_COUNT, SKUS } from '../src/shared/skus.ts';
import { FICHAS } from '../src/shared/catalogo.ts';
import { OFERTAS_BASE } from '../src/shared/ofertas.ts';
import { SENALES, SERIES } from '../src/shared/mercado.ts';
import { flete, fechaPrevista } from '../src/shared/entrega.ts';

const DAY = 86400;
const HOUR = 3600;

export function demoAccounts() {
  return [
    ['sumaq','Rosa Quispe','Pollería Sumaq','buyer'],
    ['gestion','Equipo Mallki','Mallki · FIIS UNI','admin'],
    ...[1,2,3,4,5].map(n=>[`f${n}`,`Fundador ${n}`,'Mallki · FIIS UNI','admin',n]),
    ...PROVEEDORES.map((p) => [p.id, p.nombre, p.nombre, 'supplier']),
  ];
}

// Cocinas sin acceso (solo dan historia a los indicadores).
const COCINAS = [
  ['coc-breña','Marta Salas','Panadería Trigo de Oro','panaderia','Breña',128],
  ['coc-kallpa','Diego Ramos','Cafetería Kallpa','cafeteria','Jesús María',121],
  ['coc-julia','Julia Huamán','Menú Doña Julia','restaurante','La Victoria',118],
  ['coc-qori','Karen Vilca','Pastelería Qori','pasteleria','Lince',110],
  ['coc-wasi','Luis Chang','Chifa Wasi Lima','restaurante','Cercado de Lima',104],
  ['coc-lucho','Luis Paredes','Sanguchería El Tío Lucho','otro','Rímac',96],
  ['coc-fogon','Carmen Soto','Pollería El Fogón','polleria','La Victoria',90],
  ['coc-sanmartin','Pedro Rojas','Panadería San Martín','panaderia','Cercado de Lima',82],
  ['coc-esquina','Ana Torres','Cafetería La Esquina','cafeteria','Breña',70],
  ['coc-yuri','Yuri Mendoza','Menú Casero Yuri','restaurante','Rímac',58],
  ['coc-tula','Gertrudis Poma','Dulcería Mamá Tula','pasteleria','Jesús María',40],
  ['coc-brasas','Raúl Inga','Brasas del Centro','polleria','Cercado de Lima',26],
  ['coc-killari','Nelly Cárdenas','Fonda Killari','restaurante','Lince',9],
  // Cocinas con una sola compra o ninguna: activación, recompra y pérdida no son perfectas.
  ['coc-amaru','Víctor Amaru','Anticuchería Amaru','restaurante','La Victoria',66],
  ['coc-misti','Elena Cuadros','Picantería El Misti','restaurante','Breña',61],
  ['coc-dulce','Sofía Reyes','Dulce Antojo','pasteleria','Jesús María',33],
  ['coc-norte','César Chunga','Cevichería Norte','restaurante','Rímac',21],
  ['coc-pan','Rubén Apaza','Pan de Casa','panaderia','Cercado de Lima',17],
  ['coc-lima','Gloria Meza','Café Lima Antigua','cafeteria','Cercado de Lima',12],
];
const OCASIONALES = { 'coc-amaru':52, 'coc-misti':47, 'coc-dulce':18, 'coc-norte':8 };

const CESTAS = {
  polleria: [1,2,9,10,13,20,23,24], panaderia: [4,11,10,3,5,19,25,18], restaurante: [1,2,6,7,5,13,14,23],
  cafeteria: [12,3,8,16,17,19,15], pasteleria: [4,3,8,10,21,25,11], otro: [1,9,19,23,25,13],
};

// Precio base por referencia (S/). Las de la canasta de feria van fijas por proveedor.
const BASE = { 3:162,4:128,5:24,6:285,7:42,8:168,9:36,10:148,11:190,12:38,14:16.5,15:24,16:9.8,17:5.5,18:28,19:14,20:38,21:32,22:8.5,23:6.8,24:29,25:9.5 };
const FIJOS = { '1:wayna':116.9,'1:qhapaq':118,'1:inti':121.5,'2:inti':199,'2:qhapaq':205,'2:wayna':210,'13:pacha':13.9,'13:killa':14.5,'13:ayni':15.2 };
const FACTOR = { qhapaq:1, inti:1.016, wayna:0.988, killa:1, pacha:0.978, ayni:1.027 };

export function precio(n, supplier) {
  const fixed = FIJOS[`${n}:${supplier}`];
  if (fixed) return Math.round(fixed*100);
  const raw = BASE[n]*FACTOR[supplier];
  const step = raw < 12 ? 0.1 : raw < 60 ? 0.2 : 0.5;
  return Math.round(Math.round(raw/step)*step*100);
}

export const CONDICIONES = {
  qhapaq: { delivery_days:'123456', window_text:'7:00 a 13:00', cutoff_hour:17, freight:1200, free_from:20000, min_order:10000, delivery_mode:'reparto_propio',
    zones:'Cercado de Lima, La Victoria, Breña, Jesús María, Lince', district:'La Victoria', address:'Av. de Demostración 1245, La Victoria',
    payment_methods:'Yape,Plin,Transferencia,Efectivo al recibir', returns_policy:'Cambio o devolución en 48 h si el producto llega dañado, vencido o distinto.',
    sanitary_registry:'RS-DEMO-QH-001 (dato de demostración)', packing_note:'Sacos sobre parihuela y baldes con precinto.', response_hours:2,
    references_text:'Reparte a panaderías y pollerías del centro desde 2018 (dato de demostración).', description:'Abarrotes al por mayor para negocios de comida.', ruc:'20600000011', phone:'900 000 011', rating:46, capacity:60 },
  inti: { delivery_days:'12345', window_text:'9:00 a 17:00', cutoff_hour:15, freight:1000, free_from:15000, min_order:10000, delivery_mode:'reparto_propio',
    zones:'Cercado de Lima, Rímac, Breña', district:'Cercado de Lima', address:'Jr. de Demostración 380, Cercado de Lima',
    payment_methods:'Yape,Transferencia,Efectivo al recibir', returns_policy:'Reposición en la siguiente ruta si reclamas dentro de 24 h.',
    sanitary_registry:'RS-DEMO-IN-002 (dato de demostración)', packing_note:'Cajas selladas y sacos rotulados.', response_hours:4,
    references_text:'Atiende menús y chifas (dato de demostración).', description:'Distribuidor de abarrotes y harinas.', ruc:'20600000022', phone:'900 000 022', rating:42, capacity:35 },
  wayna: { delivery_days:'135', window_text:'10:00 a 18:00', cutoff_hour:12, freight:1500, free_from:30000, min_order:8000, delivery_mode:'courier',
    zones:'Lima Centro', district:'La Victoria', address:'Pasaje de Demostración 77, La Victoria',
    payment_methods:'Yape,Plin,Transferencia', returns_policy:'Devolución del dinero previa revisión del producto.',
    sanitary_registry:'RS-DEMO-WA-003 (dato de demostración)', packing_note:'Envía por transportista; revisa precintos al recibir.', response_hours:8,
    references_text:'', description:'Abarrotes con reparto tres días por semana.', ruc:'20600000033', phone:'900 000 033', rating:39, capacity:20 },
  killa: { delivery_days:'123456', window_text:'8:00 a 14:00', cutoff_hour:17, freight:800, free_from:12000, min_order:3000, delivery_mode:'reparto_propio',
    zones:'Cercado de Lima, La Victoria, Jesús María, Lince, Breña', district:'Breña', address:'Av. de Demostración 912, Breña',
    payment_methods:'Yape,Plin,Efectivo al recibir', returns_policy:'Cambio inmediato de paquetes dañados.',
    sanitary_registry:'RS-DEMO-KI-004 (dato de demostración)', packing_note:'Paquetes cerrados en caja o bolsa master.', response_hours:2,
    references_text:'Surte pollerías con delivery (dato de demostración).', description:'Envases y descartables para delivery.', ruc:'20600000044', phone:'900 000 044', rating:45, capacity:50 },
  pacha: { delivery_days:'12345', window_text:'9:00 a 18:00', cutoff_hour:16, freight:900, free_from:5000, min_order:4000, delivery_mode:'reparto_propio',
    zones:'Lima Centro', district:'Lince', address:'Calle de Demostración 150, Lince',
    payment_methods:'Yape,Transferencia', returns_policy:'Cambio en 72 h con el paquete cerrado.',
    sanitary_registry:'RS-DEMO-PA-005 (dato de demostración)', packing_note:'Línea ecológica identificada con etiqueta verde.', response_hours:4,
    references_text:'', description:'Empaques, incluida línea compostable.', ruc:'20600000055', phone:'900 000 055', rating:41, capacity:40 },
  ayni: { delivery_days:'246', window_text:'12:00 a 18:00', cutoff_hour:12, freight:700, free_from:10000, min_order:3000, delivery_mode:'courier',
    zones:'Cercado de Lima, Rímac', district:'Rímac', address:'Jr. de Demostración 58, Rímac',
    payment_methods:'Yape,Efectivo al recibir', returns_policy:'Cambio previa coordinación.',
    sanitary_registry:'RS-DEMO-AY-006 (dato de demostración)', packing_note:'Envíos por motorizado tercero.', response_hours:12,
    references_text:'', description:'Descartables al por mayor.', ruc:'20600000066', phone:'900 000 066', rating:33, capacity:25 },
};

const MARCAS = { abarrotes:{ qhapaq:'Cumbre Andina', inti:'Sol Dorado', wayna:'Valle Fértil' }, envases:{ killa:'EnvaPro', pacha:'Pacha Verde', ayni:'Ayni Pack' } };
const ORIGEN = { 1:'Perú (aceite refinado en Lima)', 2:'Lambayeque / San Martín', 3:'La Libertad', 4:'Molido en Lima con trigo importado', 6:'Importada', 12:'Selva central (Junín)' };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const value = (item) => item===null || item===undefined ? 'NULL' : typeof item === 'number' ? String(item) : `'${String(item).replaceAll("'", "''")}'`;

export function buildSql({ now, accounts }) {
  const random = mulberry(2026);
  const pick = (list) => list[Math.floor(random()*list.length)];
  const sql = [];
  const insert = (table, columns, rows) => {
    for (let i = 0; i < rows.length; i += 40) {
      sql.push(`INSERT OR IGNORE INTO ${table}(${columns}) VALUES\n${rows.slice(i, i + 40).map(row => '(' + row.map(value).join(',') + ')').join(',\n')};`);
    }
  };
  const iso = (seconds) => new Date((seconds - 5*HOUR)*1000).toISOString().slice(0,10);
  const lastWeek = (seconds) => {
    const d = new Date((seconds - 5*HOUR)*1000);
    const thursday = new Date(d.getTime() + (3 - (d.getUTCDay()+6)%7)*DAY*1000);
    const week = Math.ceil(((thursday - Date.UTC(thursday.getUTCFullYear(),0,1))/(DAY*1000)+1)/7);
    return `${thursday.getUTCFullYear()}-W${String(week).padStart(2,'0')}`;
  };

  // ---------------------------------------------------------------- cuentas
  const impossibleHash = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
  insert('accounts','id,email,name,business,role,password_hash,founder_no,created_at',
    accounts.map(([id,email,name,business,role,hash,founder]) => [id,email,name,business,role,hash,founder, now-(id==='sumaq'?130:150)*DAY]));
  insert('accounts','id,email,name,business,role,password_hash,created_at,business_category',
    COCINAS.map(([id,name,business,category,,days]) => [id,`${id.normalize('NFD').replace(/[^a-z0-9-]/g,'')}@mallki.example`,name,business,'buyer',impossibleHash,now-days*DAY,category]));
  sql.push(`UPDATE accounts SET business_category='polleria' WHERE id='sumaq' AND business_category IS NULL;`);
  insert('business_profiles','account_id,district,address,phone,receiver,window_text,specialty,wants,goal,daily_orders,delivery_share,updated_at', [
    ['sumaq','Cercado de Lima','Jr. de Demostración 450, Cercado de Lima','900 123 456','Rosa Quispe','8:00 a 11:00','Pollo a la brasa',
      'Mis clientes piden delivery que llegue caliente y sin derrames','Bajar el costo del aceite y no quedarme sin envases',120,35,now-20*DAY],
    ...COCINAS.map(([id,name,,category,district]) => [id,district,`Calle de Demostración ${100+Math.floor(random()*800)}, ${district}`,null,name,'9:00 a 12:00',
      category,null,null,null,null,now-30*DAY]),
  ]);

  // ---------------------------------------------------------------- proveedores
  insert('suppliers','id,account_id,name,category,rating,enabled,status,ruc,phone,applied_at,reviewed_at,reviewed_by,weekly_capacity,review_note',
    PROVEEDORES.map((p) => {
      const c = CONDICIONES[p.id];
      const reviewing = p.id==='ayni';
      return [p.id,p.id,p.nombre,p.categoria,c.rating,1,reviewing?'en_revision':'activo',c.ruc,c.phone,now-160*DAY,reviewing?now-4*DAY:now-150*DAY,'f2',c.capacity,
        reviewing?'M2: calificación menor a 3.5 en 30 días':'Cumplió las cinco verificaciones de curaduría'];
    }));
  const termColumns = ['delivery_days','window_text','cutoff_hour','freight','free_from','min_order','delivery_mode','zones','district','address','payment_methods','returns_policy','sanitary_registry','packing_note','references_text','response_hours','description'];
  insert('supplier_terms',`supplier_id,${termColumns.join(',')},updated_at`,
    Object.entries(CONDICIONES).map(([id,c]) => [id,...termColumns.map(k=>c[k]),now-30*DAY]));
  insert('supplier_checks','supplier_id,item,ok,note,at,actor', Object.keys(CONDICIONES).flatMap(id =>
    ['ruc','sanitario','referencias','entrega','catalogo'].map(item => [id,item,1,'Verificado en la curaduría inicial (demostración)',now-150*DAY,'f2'])));
  insert('supplier_events','id,supplier_id,from_status,to_status,reason,actor,at',
    [[900,'ayni','activo','en_revision','M2: calificación menor a 3.5 en 30 días',null,now-4*DAY]]);
  // Solicitud pendiente para curar y homologación pendiente de revisión.
  insert('accounts','id,email,name,business,role,password_hash,created_at', [['inkari','inkari@mallki.example','Jorge Inga','Envases Inkari','supplier',impossibleHash,now-2*DAY]]);
  insert('suppliers','id,account_id,name,category,rating,enabled,status,ruc,phone,applied_at',
    [['inkari','inkari','Envases Inkari','envases',0,0,'pendiente','20600000077','900 000 077',now-2*DAY]]);
  insert('supplier_events','id,supplier_id,from_status,to_status,reason,actor,at', [[901,'inkari',null,'pendiente','Solicitud de registro','inkari',now-2*DAY]]);
  insert('supplier_checks','supplier_id,item,ok,note,at,actor', [
    ['inkari','ruc',1,'RUC con formato válido (demostración)',now-DAY,'f2'],
    ['inkari','referencias',1,'Dos referencias de clientes (demostración)',now-DAY,'f2'],
    ['inkari','entrega',1,'Reparte en Lima Centro',now-DAY,'f2'],
  ]);
  insert('homologations','id,supplier_id,raw,product_id,confidence,result,detail,offer,created_at', [
    ['seed-homo-1','killa','Tapers plast. 1lb x 100 unid',13,0.55,'revision','La presentación escrita (100 unidades) no coincide con la del catálogo (50).','2750',now-DAY],
  ]);

  // ---------------------------------------------------------------- catálogo y ofertas
  insert('products','id,name,pack,category,eco,anchor',SKUS.map((p) => [p.n,p.nombre,p.presentacion,p.categoria,Number(p.ecologica),Number(p.n<=ANCHOR_SKU_COUNT)]));
  for (const f of FICHAS) {
    sql.push(`UPDATE products SET sku=${value(f.sku)},subcategory=${value(f.subcategoria)},content=${f.contenido},unit=${value(f.unidad)},
      package=${value(f.empaque)},weight_kg=${f.pesoKg},storage=${value(f.almacenamiento)},quality=${value(f.calidad)},uses=${value(f.usos)},
      min_shelf_days=${f.vidaMinimaDias} WHERE id=${f.n} AND sku IS NULL;`);
  }
  const offers = OFERTAS_BASE.map(({ id, product, supplier }, index) => {
    const provider = PROVEEDORES.find((p) => p.id === supplier);
    const ficha = FICHAS.find((f) => f.n === product);
    const category = SKUS.find((s) => s.n === product).categoria;
    // Antigüedad de la confirmación: la mayoría reciente, algunas por vencer y la harina de Wayna vencida.
    const age = product===4 && supplier==='wayna' ? 8 : index % 17 === 5 ? 6 : index % 11 === 3 ? 4 : 1 + (index % 2);
    const price = precio(product, supplier);
    const lot = `L${iso(now-20*DAY).slice(2,7).replace('-','')}-${String(product).padStart(2,'0')}${supplier.slice(0,1).toUpperCase()}`;
    const expiry = ficha.vidaMinimaDias ? now + (ficha.vidaMinimaDias + 60 + (index % 7)*25)*DAY : null;
    const stock = id==='taper-ayni' ? 3 : 25 + (index*7) % 120;
    const minQty = category==='envases' && product!==13 && index % 5 === 0 ? 2 : 1;
    const raw = `${SKUS.find((s) => s.n === product).nombre.toUpperCase()} ${SKUS.find((s) => s.n === product).presentacion.toLowerCase()}`;
    return { id, product, supplier, price, hours: provider.plazoHoras, confirmed: now-age*DAY, stock, minQty, lot, expiry,
      brand: MARCAS[category][supplier], origin: ORIGEN[product] ?? 'Perú', raw };
  });
  insert('offers','id,supplier_id,product_id,price,delivery_hours,confirmed_at,enabled,brand,origin,description,stock,min_qty,lot_code,lot_expiry,raw_name',
    offers.map((o) => [o.id,o.supplier,o.product,o.price,o.hours,o.confirmed,1,o.brand,o.origin,null,o.stock,o.minQty,o.lot,o.expiry,o.raw]));
  sql.push(`INSERT INTO price_changes(offer_id,old_price,new_price,changed_at)
    SELECT 'arroz-wayna',19800,21000,${now-DAY} WHERE NOT EXISTS (SELECT 1 FROM price_changes WHERE offer_id='arroz-wayna');`);
  sql.push(`INSERT INTO price_changes(offer_id,old_price,new_price,changed_at)
    SELECT 'aceite-inti',11900,12150,${now-3*DAY} WHERE NOT EXISTS (SELECT 1 FROM price_changes WHERE offer_id='aceite-inti');`);

  // Historia de precios (26 semanas) para el pronóstico. Etiquetada como demostración.
  const TENDENCIA = { 1:0.07, 2:0.30, 3:-0.08, 4:0.05, 6:0.04, 10:0.05, 12:0.12, 13:0.02, 20:0.06 };
  const week = Math.floor(now/(7*DAY));
  const history = [];
  for (const sku of SKUS) {
    const current = Math.min(...offers.filter((o) => o.product===sku.n).map((o) => o.price));
    const trend = TENDENCIA[sku.n] ?? 0.01;
    for (let i = 25; i >= 0; i -= 1) {
      const progress = (25 - i) / 25;
      // Ruido semanal y algunos saltos, como en un mercado real: el pronóstico no acierta siempre.
      const shock = sku.categoria==='abarrotes' && random() < 0.09 ? (random() < 0.5 ? -0.08 : 0.08) : 0;
      const noise = i === 0 ? 0 : (random()-0.5)*0.04 + shock;
      const value_ = current * (1 - trend*(1-progress)) * (1 + noise);
      history.push([sku.n, week - i, Math.round(value_), 'demostracion']);
    }
  }
  insert('price_history','product_id,week,price,source',history);

  // ---------------------------------------------------------------- pedidos
  const offerOf = (product, supplier) => offers.find((o) => o.product===product && o.supplier===supplier);
  const ledger = new Map(); // comisión cargada por proveedor
  const ratingRows = [];
  const claimRows = [];
  let serial = 0;
  // Los pedidos se acumulan y se escriben en orden de fecha para que la numeración sea coherente.
  const queue = [];
  const addOrder = (order) => queue.push({ key: `seed-${++serial}`, id: null, mancha: null, ...order });

  function writeOrder({ buyer, at, groups, key, id, mancha }) {
    const profileReceiver = buyer==='sumaq' ? 'Rosa Quispe' : COCINAS.find((c) => c[0]===buyer)?.[1] ?? 'Encargado';
    sql.push(`INSERT INTO orders(${id?'id,':''}buyer_id,created_at,checkout_key,cart_version,address,receiver,phone,window_text,payment_method,imported,mancha_id)
      SELECT ${id?`${id},`:''}a.id,${at},${value(key)},0,p.address,${value(profileReceiver)},p.phone,p.window_text,'Al verificar la entrega',1,${value(mancha)}
      FROM accounts a LEFT JOIN business_profiles p ON p.account_id=a.id WHERE a.id=${value(buyer)}
      AND NOT EXISTS (SELECT 1 FROM orders WHERE checkout_key=${value(key)}${id?` OR id=${id}`:''});`);
    const find = `FROM orders o WHERE o.checkout_key=${value(key)} AND o.buyer_id=${value(buyer)}`;
    let paidTotal = 0;
    let paidAt = null;
    let held = false;
    for (const g of groups) {
      const terms = CONDICIONES[g.supplier];
      const hours = Math.max(...g.items.map((i) => offerOf(i.product,g.supplier).hours));
      const subtotal = g.items.reduce((s,i) => s + (i.price ?? offerOf(i.product,g.supplier).price)*i.qty, 0);
      const freight = g.freight ?? flete(subtotal, terms);
      const promised = g.promised ?? fechaPrevista(at, hours, terms);
      const stage = g.stage;
      const order = ['nuevo','aceptado','listo','camino','entregado','recibido','pagado','cancelado'];
      const level = order.indexOf(stage);
      const late = g.late ?? 0;
      const accepted_at = level>=1 && stage!=='cancelado' ? at+2*HOUR : null;
      const ready_at = level>=2 && stage!=='cancelado' ? at+5*HOUR : null;
      const delivered_at = level>=4 && stage!=='cancelado' ? g.delivered ?? promised-3*HOUR+late : null;
      // El reparto siempre sale antes de entregar, aunque la entrega se haya adelantado a la fecha prometida.
      const salida = Math.max(at+6*HOUR, promised-6*HOUR+late);
      const dispatched_at = level>=3 && stage!=='cancelado' ? (delivered_at ? Math.min(salida, delivered_at-3*HOUR) : salida) : null;
      const received_at = level>=5 && stage!=='cancelado' ? delivered_at+2*HOUR : null;
      const paid_at = stage==='pagado' ? received_at+HOUR : null;
      const status = { nuevo:0, aceptado:0, listo:1, camino:2, entregado:3, recibido:3, pagado:3, cancelado:0 }[stage];
      let acceptedAmount = 0;
      const itemRows = g.items.map((i) => {
        const offer = offerOf(i.product,g.supplier);
        const unit = i.price ?? offer.price;
        const ficha = FICHAS.find((f) => f.n===i.product);
        const acceptedQty = received_at ? i.accepted ?? i.qty : null;
        if (received_at) acceptedAmount += unit*acceptedQty;
        const sku = SKUS.find((s) => s.n===i.product);
        const expiry = status>=1 && ficha.vidaMinimaDias ? (i.expiry ?? offer.expiry) : null;
        return { offer, unit, qty:i.qty, acceptedQty, sku, lot: status>=1 ? offer.lot : null, expiry,
          seen: received_at && expiry ? (i.seen ?? expiry) : null, issue: i.issue ?? null };
      });
      const reception = !received_at ? null : itemRows.every((r) => r.acceptedQty===r.qty) ? 'conforme' : acceptedAmount===0 ? 'rechazado' : 'parcial';
      const commission = received_at ? Math.floor((acceptedAmount*250+5000)/10000) : null;
      sql.push(`INSERT OR IGNORE INTO order_suppliers(order_id,supplier_id,supplier_name,delivery_hours,status,freight,promised_at,accepted_at,ready_at,
        dispatched_at,delivered_at,received_at,reception,reception_note,lot_mismatch,paid_at,paid_method,paid_ref,commission,cancelled_at,cancel_reason)
        SELECT o.id,${value(g.supplier)},${value(PROVEEDORES.find((p)=>p.id===g.supplier).nombre)},${hours},${status},${freight},${promised},${value(accepted_at)},${value(ready_at)},
        ${value(dispatched_at)},${value(delivered_at)},${value(received_at)},${value(reception)},${value(g.note ?? null)},0,${value(paid_at)},
        ${value(paid_at?pick(['Yape','Plin','Transferencia']):null)},${value(paid_at?`DEMO-${100000+Math.floor(random()*899999)}`:null)},${value(commission)},
        ${value(stage==='cancelado'?at+4*HOUR:null)},${value(stage==='cancelado'?'Cancelado por el comprador':null)} ${find};`);
      for (const r of itemRows) {
        sql.push(`INSERT OR IGNORE INTO order_items(order_id,supplier_id,offer_id,product_name,pack,eco,unit_price,quantity,lot_code,expiry,accepted_qty,seen_expiry,issue)
          SELECT o.id,${value(g.supplier)},${value(r.offer.id)},${value(r.sku.nombre)},${value(r.sku.presentacion)},${Number(r.sku.ecologica)},${r.unit},${r.qty},
          ${value(r.lot)},${value(r.expiry)},${value(r.acceptedQty)},${value(r.seen)},${value(r.issue)} ${find};`);
      }
      if (commission) {
        sql.push(`INSERT OR IGNORE INTO commission_ledger(id,supplier_id,kind,amount,order_id,at,note)
          SELECT 'cargo:'||o.id||':'||${value(g.supplier)},${value(g.supplier)},'cargo',${-commission},o.id,${received_at},'Comisión 2.5 % sobre lo entregado conforme' ${find};`);
        ledger.set(g.supplier, (ledger.get(g.supplier) ?? 0) + commission);
      }
      if (paid_at) { paidTotal += acceptedAmount + freight; paidAt = Math.max(paidAt ?? 0, paid_at); }
      if (g.rating) ratingRows.push({ find, supplier:g.supplier, score:g.rating, comment:g.comment ?? null, at:(paid_at ?? received_at)+HOUR });
      if (g.claim) {
        // Un reclamo no puede abrirse antes de que llegue el pedido; el que nace de la verificación se abre en ese momento.
        const opened = g.claim.automatic && received_at ? received_at : Math.max(g.claim.opened, delivered_at ?? 0);
        const closed = g.claim.closed ? opened + (g.claim.closed - g.claim.opened) : g.claim.closed;
        claimRows.push({ find, supplier:g.supplier, ...g.claim, opened, closed });
        held = held || !g.claim.closed;
      }
    }
    if (paidTotal) {
      sql.push(`INSERT OR IGNORE INTO payments(order_id,amount,paid_at,reference) SELECT o.id,${paidTotal},${paidAt},'MK-'||o.id||'-DEMO' ${find};`);
    }
  }

  // Pedido N.° 0042: la canasta de la feria, ya cerrada.
  addOrder({ id:42, key:'feria-demo-0042', buyer:'sumaq', at:now-118*DAY, groups:[
    { supplier:'qhapaq', stage:'pagado', rating:5, comment:'Llegó completo y temprano', items:[{ product:1, qty:2 }] },
    { supplier:'inti', stage:'pagado', rating:4, items:[{ product:2, qty:1 }] },
    { supplier:'pacha', stage:'pagado', rating:4, items:[{ product:13, qty:4 }] },
  ] });

  // Historia: compras cerradas de los últimos cuatro meses.
  const allBuyers = [['sumaq','polleria',130], ...COCINAS.map(([id,,,category,,days]) => [id,category,days])];
  const history_ = [];
  for (let i = 0; i < 96; i += 1) {
    // Más pedidos recientes que antiguos (la plataforma crece); solo compran las cocinas que ya estaban registradas.
    const age = 4 + Math.floor(Math.pow(random(), 1.35) * 108);
    const eligible = allBuyers.filter(([id, , days]) => days - 3 >= age && days > 12 && !(id in OCASIONALES) && !['coc-pan','coc-lima'].includes(id));
    if (!eligible.length) continue;
    const [id, category] = i % 7 === 0 && age < 125 ? allBuyers[0] : pick(eligible);
    history_.push({ id, category, at: now - age*DAY - Math.floor(random()*8*60)*60 });
  }
  for (const [id, age] of Object.entries(OCASIONALES)) {
    history_.push({ id, category: COCINAS.find((c) => c[0]===id)[3], at: now - age*DAY - 5*HOUR });
  }
  history_.sort((a,b) => a.at - b.at);
  const weights = { abarrotes:['qhapaq','qhapaq','inti','inti','wayna'], envases:['killa','killa','pacha','pacha','ayni'] };
  history_.forEach((h, index) => {
    const basket = CESTAS[h.category];
    const chosen = [...basket].sort(() => random()-0.5).slice(0, 1 + Math.floor(random()*3));
    const bySupplier = new Map();
    for (const product of chosen) {
      const category = SKUS.find((s) => s.n===product).categoria;
      const options = weights[category].filter((s) => offerOf(product,s));
      const supplier = [...bySupplier.keys()].find((s) => offerOf(product,s) && random()<0.7) ?? pick(options);
      if (!bySupplier.has(supplier)) bySupplier.set(supplier, []);
      const price = offerOf(product,supplier).price;
      const qty = price > 10000 ? 1 + Math.floor(random()*2) : price > 3000 ? 2 + Math.floor(random()*3) : 4 + Math.floor(random()*6);
      bySupplier.get(supplier).push({ product, qty });
    }
    const groups = [...bySupplier].map(([supplier, items]) => {
      const subtotal = items.reduce((s,i) => s + offerOf(i.product,supplier).price*i.qty, 0);
      const min = CONDICIONES[supplier].min_order;
      if (subtotal < min) items[0].qty += Math.ceil((min-subtotal)/offerOf(items[0].product,supplier).price);
      const late = (supplier==='wayna' && index % 6 === 0) || index % 41 === 13 ? 30*HOUR : 0;
      const group = { supplier, stage:'pagado', items, late };
      if (random() < 0.55) group.rating = supplier==='ayni' ? pick([3,3,4,3]) : supplier==='wayna' ? pick([3,4,4,5]) : pick([4,5,5,5,4]);
      if (index % 33 === 7) {
        items[0].accepted = Math.max(0, items[0].qty - 1);
        items[0].issue = 'danado';
        group.note = 'Un empaque llegó roto.';
        const opened = h.at + 3*DAY;
        group.claim = { reason:'recepcion', description:'Recepción parcial: empaque roto o dañado en un paquete.', amount: offerOf(items[0].product,supplier).price,
          opened, closed: opened+30*HOUR, response:'Reponemos el paquete en la siguiente ruta.', resolution:'reposicion', note:'Reposición entregada.', automatic:1 };
      }
      return group;
    });
    addOrder({ buyer:h.id, at:h.at, groups });
  });

  // Ayni quedó bajo 3.5 en los últimos 30 días (curaduría).
  [9,16,22].forEach((days, i) => addOrder({ buyer:COCINAS[i*3][0], at:now-days*DAY, groups:[
    { supplier:'ayni', stage:'pagado', rating: i===1 ? 3 : 3, comment:['Llegó tarde','Paquetes incompletos','Tardaron en responder'][i], items:[{ product:23, qty:8 }] },
  ] }));

  // Pedidos de Pollería Sumaq en cada etapa, para la demostración.
  addOrder({ buyer:'sumaq', at:now-3*HOUR, groups:[
    { supplier:'qhapaq', stage:'nuevo', items:[{ product:2, qty:1 },{ product:9, qty:2 }] },
  ] });
  addOrder({ buyer:'sumaq', at:now-20*HOUR, groups:[
    { supplier:'killa', stage:'listo', items:[{ product:20, qty:4 },{ product:23, qty:5 }], promised: now+20*HOUR },
  ] });
  addOrder({ buyer:'sumaq', at:now-26*HOUR, groups:[
    { supplier:'inti', stage:'camino', items:[{ product:1, qty:2 },{ product:9, qty:1 }], promised: now+5*HOUR },
  ] });
  addOrder({ buyer:'sumaq', at:now-30*HOUR, groups:[
    { supplier:'qhapaq', stage:'entregado', items:[{ product:10, qty:1 },{ product:1, qty:1 }], delivered: now-4*HOUR, promised: now-2*HOUR },
  ] });
  addOrder({ buyer:'sumaq', at:now-3*DAY, groups:[
    { supplier:'pacha', stage:'recibido', items:[{ product:13, qty:4 },{ product:24, qty:2 }] },
  ] });
  addOrder({ buyer:'sumaq', at:now-2*DAY-4*HOUR, groups:[
    { supplier:'wayna', stage:'recibido', items:[{ product:8, qty:2, accepted:1, issue:'vida_corta', seen: now+40*DAY }], delivered: now-22*HOUR,
      note:'Una caja vence en 40 días y el mínimo es 90.',
      claim:{ reason:'recepcion', description:'Recepción parcial: leche evaporada con menos vida útil que la mínima (1 de 2 cajas).', amount: precio(8,'wayna'),
        opened: now-20*HOUR, automatic:1 } },
  ] });
  // Pedido entrante de otra cocina para el proveedor de la demostración.
  addOrder({ buyer:'coc-fogon', at:now-6*HOUR, groups:[ { supplier:'qhapaq', stage:'nuevo', items:[{ product:1, qty:3 }] } ] });
  addOrder({ buyer:'coc-breña', at:now-28*HOUR, groups:[ { supplier:'qhapaq', stage:'aceptado', items:[{ product:4, qty:2 },{ product:3, qty:1 }] } ] });

  // ---------------------------------------------------------------- compra en mancha
  const round = (id, product, stage, demand, bids, confirm, extra = {}) => [id, product, 'Lima Centro', stage, demand, bids, confirm,
    confirm + 2*DAY, extra.reference ?? null, extra.winner ?? null, extra.second ?? null, extra.price ?? null, extra.units ?? null,
    demand - 3*DAY, 'f2', extra.closed ?? null, extra.note ?? null];
  const landedOne = (product) => Math.min(...offers.filter((o) => o.product===product).map((o) => o.price + flete(o.price, CONDICIONES[o.supplier])));
  insert('manchas','id,product_id,zone,stage,demand_closes,bids_close,confirm_closes,delivery_at,reference_price,winner_bid,second_bid,final_price,final_units,created_at,created_by,closed_at,note', [
    round('mancha-harina', 4, 'adjudicada', now-12*DAY, now-11*DAY, now-10*DAY,
      { reference: landedOne(4), winner:'bid-harina-q', second:'bid-harina-i', price:12600, units:11, closed: now-10*DAY }),
    round('mancha-aceite', 1, 'confirmacion', now-30*HOUR, now-6*HOUR, now+30*HOUR, { reference: landedOne(1) }),
    round('mancha-arroz', 2, 'ofertas', now-10*HOUR, now+26*HOUR, now+50*HOUR, { reference: landedOne(2) }),
    round('mancha-cajas', 20, 'demanda', now+2*DAY, now+3*DAY, now+4*DAY, { reference: landedOne(20) }),
  ]);
  const bid = (id, mancha, supplier, tiers, capacity, hours, at) => [id, mancha, supplier, JSON.stringify(tiers), capacity, hours, at];
  insert('mancha_bids','id,mancha_id,supplier_id,tiers,capacity,delivery_hours,created_at', [
    bid('bid-harina-q','mancha-harina','qhapaq',[{min:5,price:12750},{min:10,price:12600}],40,48,now-11*DAY-3*HOUR),
    bid('bid-harina-i','mancha-harina','inti',[{min:5,price:12900},{min:10,price:12700}],30,48,now-11*DAY-2*HOUR),
    bid('bid-aceite-q','mancha-aceite','qhapaq',[{min:5,price:12428},{min:10,price:11700},{min:20,price:11400}],40,48,now-12*HOUR),
    bid('bid-aceite-i','mancha-aceite','inti',[{min:5,price:12100},{min:12,price:11800}],24,72,now-10*HOUR),
    bid('bid-arroz-q','mancha-arroz','qhapaq',[{min:4,price:20000},{min:10,price:19500}],30,48,now-2*HOUR),
    bid('bid-arroz-w','mancha-arroz','wayna',[{min:5,price:19900}],12,72,now-HOUR),
  ]);
  const demand = (mancha, buyer, quantity, ceiling, confirmed, created, outcome = null) => [mancha, buyer, quantity, ceiling, confirmed, created, outcome];
  insert('mancha_demands','mancha_id,buyer_id,quantity,ceiling,confirmed_at,created_at,outcome', [
    demand('mancha-harina','coc-breña',4,13000,now-11*DAY,now-14*DAY,'adjudicada'),
    demand('mancha-harina','coc-sanmartin',5,12900,now-11*DAY,now-14*DAY,'adjudicada'),
    demand('mancha-harina','coc-qori',2,12700,now-11*DAY,now-13*DAY,'adjudicada'),
    demand('mancha-aceite','sumaq',3,null,null,now-2*DAY),
    demand('mancha-aceite','coc-fogon',4,12000,now-3*HOUR,now-2*DAY),
    demand('mancha-aceite','coc-julia',3,12500,now-2*HOUR,now-2*DAY),
    demand('mancha-aceite','coc-wasi',3,null,null,now-40*HOUR),
    demand('mancha-arroz','coc-julia',2,null,null,now-DAY),
    demand('mancha-arroz','coc-wasi',3,null,null,now-DAY),
    demand('mancha-arroz','coc-yuri',2,null,null,now-20*HOUR),
    demand('mancha-cajas','coc-fogon',4,null,null,now-10*HOUR),
    demand('mancha-cajas','coc-brasas',6,null,null,now-6*HOUR),
  ]);
  for (const [buyer, qty] of [['coc-breña',4],['coc-sanmartin',5],['coc-qori',2]]) {
    addOrder({ key:`seed-mancha-harina-${buyer}`, mancha:'mancha-harina', buyer, at:now-10*DAY, groups:[
      { supplier:'qhapaq', stage:'pagado', rating:5, freight:0, items:[{ product:4, qty, price:12600 }], promised: now-8*DAY },
    ] });
  }

  const first = queue.filter((o) => o.id);
  const rest = queue.filter((o) => !o.id).sort((a, b) => a.at - b.at);
  for (const order of [...first, ...rest]) writeOrder(order);
  for (const buyer of ['coc-breña','coc-sanmartin','coc-qori']) {
    sql.push(`UPDATE mancha_demands SET order_id=(SELECT id FROM orders WHERE checkout_key=${value(`seed-mancha-harina-${buyer}`)})
      WHERE mancha_id='mancha-harina' AND buyer_id=${value(buyer)};`);
  }

  // Calificaciones y reclamos de los pedidos anteriores.
  for (const r of ratingRows) {
    sql.push(`INSERT OR IGNORE INTO ratings(order_id,supplier_id,score,comment,created_at)
      SELECT o.id,${value(r.supplier)},${r.score},${value(r.comment)},${Math.min(r.at, now)} ${r.find};`);
  }
  claimRows.forEach((c, i) => {
    sql.push(`INSERT OR IGNORE INTO claims(id,order_id,supplier_id,description,opened_at,amount,reason,automatic,response,responded_at,closed_at,compensation,resolution,resolution_note)
      SELECT ${value(`seed-claim-${i+1}`)},o.id,${value(c.supplier)},${value(c.description)},${c.opened},${c.amount},${value(c.reason)},${c.automatic},
      ${value(c.response ?? null)},${value(c.response ? c.opened+10*HOUR : null)},${value(c.closed ?? null)},0,${value(c.resolution ?? null)},${value(c.note ?? null)} ${c.find};`);
  });

  // ---------------------------------------------------------------- saldos y planes
  const saldos = { qhapaq:18650, inti:9420, wayna:1180, killa:6300, pacha:4100, ayni:0 };
  const ledgerRows = [];
  for (const [supplier, saldo] of Object.entries(saldos)) {
    const total = (ledger.get(supplier) ?? 0) + saldo;
    const first = Math.round(total*0.6);
    ledgerRows.push([`seed-recarga-${supplier}-1`,supplier,'recarga',first,now-125*DAY,'Recarga de prueba (Yape)'],
      [`seed-recarga-${supplier}-2`,supplier,'recarga',total-first,now-35*DAY,'Recarga de prueba (Transferencia)']);
  }
  insert('commission_ledger','id,supplier_id,kind,amount,at,note', ledgerRows.filter((r) => r[3] > 0));
  insert('subscriptions','supplier_id,plan_id,started_at', [['qhapaq','analitico',now-40*DAY],
    ...['inti','wayna','killa','pacha','ayni'].map((id) => [id,'gratis',now-120*DAY])]);
  insert('subscription_payments','supplier_id,month,amount,plan_id,paid_at', [
    ['qhapaq',iso(now-40*DAY).slice(0,7),12900,'analitico',now-40*DAY],
    ['qhapaq',iso(now).slice(0,7),12900,'analitico',now-2*DAY],
  ]);
  insert('supplier_visits','supplier_id,buyer_id,day', Object.keys(CONDICIONES).flatMap((s, i) =>
    [...Array(3+i%3).keys()].map((n) => [s, allBuyers[(i+n*2)%allBuyers.length][0], now-(n+1)*DAY - ((now-5*HOUR)%DAY)])));
  insert('supplier_contacts','id,supplier_id,buyer_id,message,created_at', [
    ['seed-contact-1','qhapaq','coc-kallpa','¿El azúcar rubia llega el sábado antes de las 10?',now-2*DAY],
    ['seed-contact-2','qhapaq','coc-lucho','¿Venden media galonera de mayonesa?',now-6*DAY],
  ]);

  // ---------------------------------------------------------------- acompañamiento y avisos
  insert('assistance_requests','id,buyer_id,week,topic,status,created_at,attended_at,channel,message,first_reply_at,closed_at', [
    ['seed-help-1','sumaq',lastWeek(now-9*DAY),'primer_pedido','atendida',now-9*DAY,now-9*DAY+HOUR,'chat','¿Cómo sé que el aceite no llegará vencido?',now-9*DAY+HOUR,now-8*DAY],
    ['seed-help-2','coc-killari',lastWeek(now-5*HOUR),'registro','pendiente',now-5*HOUR,null,'whatsapp','Me registré y quiero que me ayuden con mi primer pedido.',null,null],
    ['seed-help-3','coc-yuri',lastWeek(now-3*DAY),'otro','atendida',now-3*DAY,now-3*DAY+2*HOUR,'llamada','Quiero cambiar la hora de entrega.',now-3*DAY+2*HOUR,now-3*DAY+3*HOUR],
  ]);
  insert('support_messages','id,request_id,author,author_name,body,at', [
    ['seed-msg-1','seed-help-1','usuario',null,'¿Cómo sé que el aceite no llegará vencido?',now-9*DAY],
    ['seed-msg-2','seed-help-1','equipo','Fundador 1','El proveedor declara lote y vencimiento al despachar y tú los confirmas al recibir. Si no cumple, no pagas esa parte.',now-9*DAY+HOUR],
    ['seed-msg-3','seed-help-2','usuario',null,'Me registré y quiero que me ayuden con mi primer pedido.',now-5*HOUR],
    ['seed-msg-4','seed-help-3','usuario',null,'Quiero cambiar la hora de entrega.',now-3*DAY],
    ['seed-msg-5','seed-help-3','equipo','Fundador 1','Listo, coordinamos con el proveedor la ventana de 9 a 12.',now-3*DAY+2*HOUR],
  ]);
  insert('complaints','id,account_id,kind,subject,detail,unit,created_at,status,response,responded_at,responded_by', [
    ['seed-complaint-1','coc-julia','queja','El repartidor llegó fuera de la ventana','Pedí de 9 a 12 y llegó a las 4 de la tarde.','U1',now-30*HOUR,'abierta',null,null,null],
    ['seed-complaint-2','sumaq','sugerencia','Mostrar el precio por kilo','Para comparar sacos de distinto peso.','U3',now-15*DAY,'respondida','Ya aparece el precio por kilo, litro o unidad en cada oferta.',now-14*DAY,'Fundador 3'],
  ]);
  insert('announcements','id,audience,title,body,created_at,expires_at,created_by', [
    ['seed-aviso-1','todos','Temporada de lluvias en la costa','ENFEN mantiene la alerta de El Niño Costero. Revisa las fechas de entrega y ten un segundo proveedor.',now-2*DAY,now+30*DAY,'f3'],
    ['seed-aviso-2','supplier','Confirma tus precios cada 7 días','Una oferta sin confirmar sale del comparador. Usa «Confirmar todos» si no hubo cambios.',now-6*DAY,now+20*DAY,'f2'],
  ]);
  insert('habitual_prices','buyer_id,product_id,supplier_name,price,freight,delivery_hours,monthly_qty,fails,updated_at', [
    ['sumaq',1,'Casero del mercado',12400,0,24,6,0,now-12*DAY],
    ['sumaq',2,'Casero del mercado',19800,0,24,2,0,now-12*DAY],
    ['sumaq',13,'Tienda de la esquina',1600,0,48,8,1,now-12*DAY],
  ]);
  insert('invites','id,buyer_id,kind,name,contact,category,note,created_at,status', [
    ['seed-invite-1','sumaq','casero','Casero del mercado','900 555 111','abarrotes','Vende aceite y arroz',now-DAY,'nueva'],
    ['seed-invite-2','coc-fogon','vecino','Pollería La Brasa Roja','900 555 222','polleria',null,now-8*DAY,'contactada'],
  ]);
  const feedback = ['sumaq','coc-fogon','coc-julia','coc-wasi','coc-qori','coc-kallpa','coc-yuri','coc-lucho','coc-breña','coc-sanmartin'];
  insert('alert_feedback','alert_key,account_id,useful,at', feedback.map((id,i) => [`demo:alza:${i}`,id,i===3||i===8?0:1,now-(i+2)*DAY]));
  insert('offplatform_reports','buyer_id,week,outside,at', feedback.flatMap((id,i) =>
    [[id,lastWeek(now-7*DAY),i%3===0?1:0,now-7*DAY],[id,lastWeek(now-14*DAY),i%4===0?1:0,now-14*DAY]]));

  // ---------------------------------------------------------------- metasistema
  insert('s2_meetings','week,held_at,attendees,agenda,agreements,minutes,created_by', [
    [lastWeek(now-7*DAY),now-7*DAY,'Fundadores 1, 2 y 3','Ofertas por vencer; campaña de aceite; dos entregas tardías de Wayna',
      'U2 llama a Wayna; U1 avisa a las cocinas afectadas; U3 revisa el orden de alternativas',15,'f1'],
    [lastWeek(now-14*DAY),now-14*DAY,'Fundadores 1, 2 y 3','Cupo de acompañamiento; harina en dos proveedores',
      'U2 capta una tercera oferta de harina antes de abrir campaña',15,'f2'],
  ]);
  insert('oscillations','id,mechanism,units,description,detected_at,resolved_at,level,resolution,created_by,fingerprint', [
    ['seed-osc-1','M7','U1 y servicios','La campaña de aceite iba a coincidir con 12 incorporaciones.',now-24*DAY,now-23*DAY,'S2','Se movió la campaña una semana y se reservaron cupos.','f1',null],
    ['seed-osc-2','M3','U2 y U3','Cinco ofertas de Wayna vencieron el mismo día.',now-18*DAY,now-17*DAY,'S2','Recordatorio 48 h antes y botón «Confirmar todos».','f2',null],
    ['seed-osc-3','M8','U1 y U2','Un reclamo pasó entre unidades sin dueño.',now-40*DAY,now-38*DAY,'S3','U1 queda como dueño único; el S3 dejó el acuerdo por escrito.','f5',null],
  ]);
  insert('audits','id,probe,founder_no,target,result,finding,created_at,corrected_at', [
    ['seed-audit-1',1,1,'Ofertas y pedidos','ok',null,now-9*DAY,null],
    ['seed-audit-2',2,2,'Criterios públicos del comparador','ok',null,now-8*DAY,null],
    ['seed-audit-3',3,4,'Solicitudes de compradores','hallazgo','1 comprador con vía asistida quedó sin atención en siete días.',now-30*DAY,now-28*DAY],
    ['seed-audit-4',4,5,'Pagos y comisión','ok',null,now-6*DAY,null],
  ]);
  insert('resource_allocations','id,resource,u1_pct,u2_pct,u3_pct,commitment,rule,valid_from,fulfilled', [
    [801,'RA2',60,30,10,'Acompañamiento: 10 cupos semanales, 6 para cocinas nuevas y 4 para proveedores.','Acuerdo de recursos del Sistema 3',now-60*DAY,1],
    [802,'RA3',20,20,60,'Horas de plataforma: priorizar lote y vencimiento y alertas.','Acuerdo de recursos del Sistema 3',now-30*DAY,1],
    [803,'RA4',40,40,20,'Presupuesto de campañas de diciembre: S/ 600.','Acuerdo de recursos del Sistema 3',now-5*DAY,null],
  ]);
  insert('interventions','id,channel,unit,cause,decision,deadline,created_at,closed_at,source', [
    ['seed-int-1','C3','U2','Proveedor con tres entregas tardías seguidas','Se acordó nuevo horario de corte y se informó a los compradores.',now-20*DAY,now-22*DAY,now-21*DAY,'manual'],
  ]);
  const monday = now - 5*HOUR - (((now - 5*HOUR) % DAY) + ((new Date((now-5*HOUR)*1000).getUTCDay()+6)%7)*DAY);
  const startsAt = monday + 14*DAY + 13*HOUR;
  insert('campaigns','id,product_id,name,partner,starts_at,target_buyers,status,reason,created_by,created_at,unit,owner_founder,budget', [
    ['seed-camp-1',1,'Aceite para fiestas de fin de año','Asociación de pollerías del Cercado (demostración)',startsAt,25,'abierta',null,'f1',now-6*DAY,'U1',1,40000],
    ['seed-camp-2',15,'Envases compostables para delivery',null,startsAt+7*DAY,15,'postergada','Regla M1: hay 2 proveedores con oferta vigente y se necesitan 3.','f2',now-3*DAY,'U2',2,20000],
  ]);
  insert('campaign_tasks','id,campaign_id,title,founder_no,done_at', [
    ['seed-task-1','seed-camp-1','Verificar 3 ofertas vigentes antes de abrir',2,now-5*DAY],
    ['seed-task-2','seed-camp-1','Avisar con 7 días y reservar 6 cupos de acompañamiento',1,null],
    ['seed-task-3','seed-camp-1','Revisar el precio mundial del aceite y publicar la señal',3,null],
    ['seed-task-4','seed-camp-1','Confirmar presupuesto y medios de pago',4,null],
    ['seed-task-5','seed-camp-2','Captar una tercera oferta de bagazo',2,null],
  ]);
  insert('ranking_changes','id,description,announced_at,effective_at,created_by', [
    ['seed-rank-1','El comparador pone primero las ofertas con stock suficiente para tu cantidad.',now-20*DAY,now-16*DAY,'f3'],
  ]);
  insert('protocol_votes','protocol_id,founder_no,vote,at', [['nino',1,1,now-DAY],['nino',2,1,now-DAY],['nino',5,1,now-20*HOUR]]);
  insert('admin_log','id,at,actor,founder_no,action,target,detail', [
    ['seed-log-1',now-23*DAY,'f1',1,'Gestionó una oscilación','seed-osc-1','Se movió la campaña una semana y se reservaron cupos.'],
    ['seed-log-2',now-21*DAY,'f5',5,'Cerró una intervención','seed-int-1','Se acordó nuevo horario de corte y se informó a los compradores.'],
    ['seed-log-3',now-20*DAY,'f3',3,'Anunció un cambio de criterio','seed-rank-1','El comparador pone primero las ofertas con stock suficiente para tu cantidad.'],
    ['seed-log-4',now-9*DAY,'f1',1,'Ejecutó un sondeo de auditoría','sondeo-1','Precio y plazo: sin hallazgos.'],
    ['seed-log-5',now-6*DAY,'f1',1,'Abrió una campaña','seed-camp-1','Aceite para fiestas de fin de año.'],
    ['seed-log-6',now-5*DAY,'f5',5,'Repartió recursos','RA4','Presupuesto de campañas de diciembre: S/ 600.'],
    ['seed-log-7',now-3*DAY,'f2',2,'Creó una campaña que quedó postergada','seed-camp-2','Envases compostables para delivery: faltan ofertas.'],
    ['seed-log-8',now-20*HOUR,'f5',5,'Votó un protocolo del S5','nino','Protocolo El Niño: a favor.'],
  ]);
  insert('s4_signals','id,dimension,event,source,impact,created_at,created_by', [
    ['seed-s4-1','D3','Una plataforma mayorista amplía su reparto en Lima Centro','Nota del equipo (demostración)','Vigilar precios puestos en local y no copiar la logística (PI1).',now-10*DAY,'f3'],
  ]);

  // ---------------------------------------------------------------- mercado
  insert('market_series','series,day,value,source,live', SERIES.map((s) => [s.series,s.day,s.value,s.source,0]));
  insert('market_signals','id,kind,scope,title,summary,source,url,published_on,fetched_at,probability,impact,affects,action,live,active',
    SENALES.map((s) => [s.id,s.tipo,s.alcance,s.titulo,s.resumen,s.fuente,s.url,s.fecha,now,s.probabilidad,s.impacto,s.afecta,s.accion,0,1]));

  return { sql, offers };
}

export const ANCHOR = ANCHOR_SKU_COUNT;
