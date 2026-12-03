// Recorridos completos de cada usuario. Ejecutar sobre una base recién sembrada:
//   npm run db:migrate && npm run db:seed && npm run dev   (en otra terminal)  →  npm test
import { expect, test, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const remote = !!process.env.MALLKI_URL?.startsWith('https://');
const cuentas = JSON.parse(readFileSync(`.demo-credentials-${remote ? 'remoto' : 'local'}.json`, 'utf8'));

test.describe.configure({ mode: 'serial' });
test.skip(remote, 'Estos recorridos escriben datos: úsalos solo con una base local de pruebas.');

const DIA = 86400;
const enDias = (n) => new Date(Date.now() + n * DIA * 1000).toISOString().slice(0, 10);

/** Abre una ventana con sesión iniciada y junta los errores de la consola. */
async function como(browser, baseURL, quien, opciones = {}) {
  const context = await browser.newContext({ baseURL, ...opciones });
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(m.text()); });
  if (quien) {
    const datos = typeof quien === 'string' ? cuentas[quien] : quien;
    const r = await context.request.post('/api/login', { headers: { Origin: new URL(baseURL).origin }, data: { email: datos.email, password: datos.password } });
    expect(r.ok(), `ingreso: ${r.status()}`).toBe(true);
  }
  return { context, page, errores };
}

// Si la página ya está en esa ruta, un cambio de hash no recarga: hay que pedirlo para ver datos nuevos.
const ir = async (page, ruta) => {
  if (page.url().endsWith(`#${ruta}`)) await page.reload(); else await page.goto(`/#${ruta}`);
  await expect(page.locator('main h1, main h2').first()).toBeVisible();
};
const sinDesborde = async (page, donde) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `desborde en ${donde}`).toBeLessThanOrEqual(1);
const aviso = (page, texto) => expect(page.locator('[role="status"], [role="alert"]').filter({ hasText: texto }).first()).toBeVisible();

test('invitado: catálogo, razones de cada oferta y dos planes con una sola comisión', async ({ browser, baseURL }) => {
  const { context, page, errores } = await como(browser, baseURL);
  await ir(page, '/catalogo');
  const { products } = await (await page.request.get('/api/catalog')).json();
  expect(products.length).toBeGreaterThanOrEqual(25);

  await ir(page, '/catalogo/1');
  await expect(page.getByText(/Código SKU/)).toBeVisible();
  await page.getByRole('button', { name: /¿Por qué aparece aquí\?/ }).first().click();
  await expect(page.getByText(/a favor/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Ficha de despacho' }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Cambios y devoluciones');
  await page.keyboard.press('Escape');

  await ir(page, '/planes');
  const texto = await page.locator('main').innerText();
  expect(texto).toContain('Gratis');
  expect(texto).toContain('Predictivo');
  expect(texto).toContain('2.5 %');
  expect(texto).not.toMatch(/Visibilidad|Plan Perfil|sin comisión|10 % de/i);
  expect(errores).toEqual([]);
  await context.close();
});

test('compra completa: carrito, pedido, lote, recepción parcial, pago, reclamo y cierre', async ({ browser, baseURL }) => {
  const nueva = { email: `qa.${randomUUID()}@mallki.example`, password: randomUUID() };
  const negocio = `Cocina de prueba ${Date.now() % 100000}`;
  const cocina = await como(browser, baseURL);
  const registro = await cocina.context.request.post('/api/register', { headers: { Origin: new URL(baseURL).origin }, data: { name: 'Rosa Prueba', business: negocio, ...nueva } });
  expect(registro.ok()).toBe(true);

  // Elige la oferta más conveniente de aceite y pide cuatro baldes.
  const p = cocina.page;
  await ir(p, '/catalogo/1');
  const primera = p.locator('main ol > li').first();
  const proveedorNombre = (await primera.getByRole('link').first().innerText()).trim();
  const cantidad = p.getByRole('button', { name: /Cantidad a comparar/ }).last();
  for (let i = 0; i < 3; i++) await cantidad.click();
  await p.locator('main ol > li').filter({ hasText: proveedorNombre }).getByRole('button', { name: /^Agregar/ }).click();
  await aviso(p, /Agregado: 4/);

  await ir(p, '/carrito');
  await expect(p.getByText('Total puesto en tu local')).toBeVisible();
  await p.getByRole('button', { name: 'Continuar con la entrega' }).click();
  await p.getByLabel('Dirección de entrega').fill('Jr. de Prueba 123, Cercado de Lima');
  await p.getByLabel('Celular de quien recibe').fill('999888777');
  await p.getByRole('button', { name: /Confirmar pedido por/ }).click();
  await expect(p).toHaveURL(/#\/pedidos\/\d+$/);
  const pedido = Number(p.url().split('/').pop());

  // El proveedor acepta, registra el lote y despacha.
  const clave = proveedorNombre.split(' ').pop().toLowerCase();
  const prov = await como(browser, baseURL, clave);
  const v = prov.page;
  await ir(v, '/proveedor/pedidos');
  const tarjeta = v.locator('main li').filter({ hasText: negocio }).first();
  await tarjeta.getByRole('button', { name: 'Aceptar pedido' }).click();
  await tarjeta.getByRole('button', { name: 'Registrar lotes y marcar listo' }).click();
  const lotes = v.getByRole('dialog');
  await lotes.getByLabel('Lote').fill('QA-001');
  await lotes.getByLabel('Vence').fill(enDias(240));
  await lotes.getByRole('button', { name: 'Marcar listo para despacho' }).click();
  await tarjeta.getByRole('button', { name: 'Salió a reparto' }).click();
  await tarjeta.getByRole('button', { name: 'Marcar entregado' }).click();

  // La cocina verifica: un balde llega dañado, paga lo aceptado y el reclamo se abre solo.
  await ir(p, `/pedidos/${pedido}`);
  await p.getByRole('button', { name: 'Verificar recepción' }).click();
  const recibo = p.getByRole('dialog');
  await recibo.locator('input[type="date"]').fill(enDias(240));
  await recibo.getByLabel('¿Algún problema?').selectOption('danado');
  const mas = recibo.getByRole('button', { name: /Unidades aceptadas de/ }).last();
  for (let i = 0; i < 3; i++) await mas.click();
  await expect(recibo.getByText('Aceptas 3 de 4')).toBeVisible();
  await recibo.getByRole('button', { name: 'Registrar y reclamar' }).click();
  await expect(p.getByText('Entrega parcial')).toBeVisible();
  await expect(p.getByText('Abierto al verificar')).toBeVisible();
  await p.getByRole('button', { name: /Registrar pago de/ }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Ya pagué' }).click();
  await expect(p.getByText(/^Pagado el/)).toBeVisible();

  // El proveedor responde y el Fundador 1 cierra el reclamo.
  await ir(v, '/proveedor/pedidos'); // recarga y vuelve a "Por atender"
  await v.locator('main li').filter({ hasText: negocio }).first().getByRole('button', { name: 'Responder reclamo' }).click();
  await v.getByRole('dialog').locator('textarea').fill('Repondremos el balde dañado en la siguiente entrega.');
  await v.getByRole('dialog').getByRole('button', { name: 'Enviar respuesta' }).click();

  const f1 = await como(browser, baseURL, 'f1');
  await ir(f1.page, '/gestion/reclamos');
  const caso = f1.page.locator('main li').filter({ hasText: negocio });
  await expect(caso).toContainText('Descargo del proveedor');
  await caso.getByRole('button', { name: 'Resolver' }).click();
  await f1.page.getByRole('dialog').getByLabel('Qué se decidió').fill('Reposición en 48 horas, aceptada por ambas partes.');
  await f1.page.getByRole('dialog').getByRole('button', { name: 'Cerrar reclamo' }).click();
  await expect(caso).toHaveCount(0);

  await ir(p, `/pedidos/${pedido}`);
  await expect(p.getByText(/Cerrado:/)).toBeVisible();
  await ir(v, '/proveedor/saldo');
  await expect(v.getByText(new RegExp(`pedido 0*${pedido}\\b`, 'i')).first()).toBeVisible();

  expect([...cocina.errores, ...prov.errores, ...f1.errores]).toEqual([]);
  await Promise.all([cocina.context.close(), prov.context.close(), f1.context.close()]);
});

test('proveedor: homologa su lista, ve cada chequeo y confirma sus precios', async ({ browser, baseURL }) => {
  const { context, page, errores } = await como(browser, baseURL, 'inti');
  await ir(page, '/proveedor/publicar');
  await page.getByRole('button', { name: 'Probar con ejemplos' }).click();
  await page.getByRole('button', { name: 'Homologar', exact: true }).click();
  await expect(page.getByText(/reconocidos automáticamente/)).toBeVisible();
  await expect(page.getByText('Reconocido automáticamente').first()).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Estándar' }).first()).toBeVisible();
  await page.getByRole('button', { name: /Completar y publicar|Actualizar mi oferta/ }).first().click();
  const ficha = page.getByRole('dialog');
  await expect(ficha).toContainText('Así lo identifica Mallki');
  const precio = ficha.getByLabel('Precio por unidad de venta (S/)');
  if (!(await precio.inputValue())) await precio.fill('118.50');
  await ficha.getByRole('button', { name: /Publicar oferta|Guardar y confirmar precio/ }).click();
  await aviso(page, /Oferta (publicada|actualizada)/);

  await ir(page, '/proveedor/ofertas');
  await page.getByRole('button', { name: 'Confirmar todos' }).click();
  await aviso(page, /confirm/i);
  expect(errores).toEqual([]);
  await context.close();
});

test('predictivo: completo para quien paga, Beta para la cocina y bloqueado en el plan gratis', async ({ browser, baseURL }) => {
  const pago = await como(browser, baseURL, 'qhapaq');
  await ir(pago.page, '/proveedor/predictivo');
  for (const nombre of ['Precios y pronóstico', 'Mercado y entorno', 'Riesgos y plan de 30 días']) {
    await pago.page.getByRole('tab', { name: new RegExp(nombre) }).click();
  }
  await expect(pago.page.getByText('Tu plan para los próximos 30 días')).toBeVisible();
  await pago.page.getByRole('tab', { name: /Mercado y entorno/ }).click();
  await expect(pago.page.getByText('Fuentes que consulta Mallki')).toBeVisible();

  const gratis = await como(browser, baseURL, 'inti');
  await ir(gratis.page, '/proveedor/predictivo');
  await expect(gratis.page.getByText('Activa el Plan Predictivo')).toBeVisible();
  await expect(gratis.page.getByText(/S\/\s*129/)).toBeVisible();

  const cocina = await como(browser, baseURL, 'sumaq');
  await ir(cocina.page, '/predictivo');
  await expect(cocina.page.getByText('Beta sin costo para cocinas')).toBeVisible();
  expect([...pago.errores, ...gratis.errores, ...cocina.errores]).toEqual([]);
  await Promise.all([pago.context.close(), gratis.context.close(), cocina.context.close()]);
});

test('acompañamiento: el asistente responde y una persona del equipo contesta', async ({ browser, baseURL }) => {
  const cocina = await como(browser, baseURL, 'sumaq');
  const p = cocina.page;
  await ir(p, '/inicio');
  await p.getByRole('button', { name: 'Ayuda', exact: true }).click();
  const panel = p.getByRole('dialog', { name: 'Ayuda de Mallki' });
  await panel.getByLabel('Escribe tu pregunta').fill('¿Cómo hago un reclamo?');
  await panel.getByRole('button', { name: 'Preguntar' }).click();
  await expect(panel.getByText(/reclamo/i).nth(1)).toBeVisible();
  await panel.getByRole('tab', { name: /Una persona/ }).or(panel.getByRole('button', { name: /Una persona/ })).first().click();
  const consulta = `Necesito ayuda con mi pedido de prueba ${Date.now() % 100000}`;
  await panel.getByRole('radio', { name: 'WhatsApp' }).click();
  await panel.getByLabel('Cuéntanos qué necesitas').fill(consulta);
  await panel.getByRole('button', { name: 'Pedir atención' }).click();
  await aviso(p, /menos de 4 horas/);

  const f1 = await como(browser, baseURL, 'f1');
  await ir(f1.page, '/gestion/atencion');
  const hilo = f1.page.locator('main li.tarjeta').filter({ hasText: consulta });
  await hilo.getByRole('textbox').fill('Hola Rosa, soy del equipo. Te llamo ahora mismo.');
  await hilo.getByRole('button', { name: 'Enviar' }).click();
  await expect(hilo).toContainText('Te llamo ahora mismo');

  await ir(p, '/ayuda');
  await expect(p.getByText('Te llamo ahora mismo').first()).toBeVisible();
  expect([...cocina.errores, ...f1.errores]).toEqual([]);
  await Promise.all([cocina.context.close(), f1.context.close()]);
});

test('fundadores: curaduría, campaña, sondeo, reunión, voto, alarma, aviso y recursos', async ({ browser, baseURL }) => {
  const f2 = await como(browser, baseURL, 'f2');
  await ir(f2.page, '/gestion/proveedores?ver=inkari');
  const ficha = f2.page.getByRole('dialog');
  await expect(ficha.getByRole('button', { name: 'Aprobar' })).toBeDisabled();
  const conformes = ficha.getByRole('button', { name: 'Conforme', exact: true });
  for (let i = 0; i < await conformes.count(); i++) {
    if (await conformes.nth(i).isEnabled()) { await conformes.nth(i).click(); await expect(conformes.nth(i)).toBeDisabled(); }
  }
  await ficha.getByRole('button', { name: 'Aprobar' }).click();
  await f2.page.getByRole('dialog').last().locator('textarea').fill('Cumple las cinco verificaciones.');
  await f2.page.getByRole('dialog').last().getByRole('button', { name: 'Aprobar' }).click();
  await expect(f2.page.getByRole('dialog').first()).toContainText('Activo');

  const f1 = await como(browser, baseURL, 'f1');
  const g = f1.page;
  await ir(g, '/gestion/campanas');
  await g.getByRole('button', { name: 'Nueva campaña' }).click();
  const nombre = `Campaña de prueba ${Date.now() % 100000}`;
  await g.getByRole('dialog').getByLabel('Nombre', { exact: true }).fill(nombre);
  await g.getByRole('dialog').getByLabel('Fecha de inicio').fill(enDias(20));
  await g.getByRole('dialog').getByRole('button', { name: 'Crear campaña' }).click();
  await expect(g.getByRole('heading', { name: nombre })).toBeVisible();

  await ir(g, '/gestion/sondeos');
  await g.getByRole('button', { name: 'Ejecutar' }).and(g.locator(':enabled')).first().click();
  await aviso(g, /sondeo|hallazgo/i);

  await ir(g, '/gestion/coordinacion');
  await g.getByLabel('Temas tratados').fill('Revisión de entregas y precios por vencer.');
  await g.getByLabel('Acuerdos').fill('U2 confirma precios antes del viernes.');
  await g.getByRole('button', { name: 'Guardar reunión' }).click();
  await expect(g.getByText(/Acuerdos: U2 confirma precios/).first()).toBeVisible();

  await ir(g, '/gestion/entorno?tab=propuestas');
  // Una propuesta solo se vota si su disparador se cumple, y eso depende de las fechas de los datos de demostración.
  await expect(g.getByText('Disparador:').first()).toBeVisible();
  const votar = g.getByRole('button', { name: 'Votar a favor' });
  if (await votar.count()) {
    await votar.first().click();
    await aviso(g, 'Voto registrado');
  }

  await ir(g, '/gestion/algedonico');
  await g.getByLabel('Qué señal').selectOption('4');
  await g.getByLabel('Qué ocurrió').fill('Un proveedor ofreció pagar por salir primero en el comparador.');
  await g.getByRole('button', { name: 'Enviar señal' }).click();
  await expect(g.getByText('Un proveedor ofreció pagar por salir primero').first()).toBeVisible();

  await ir(g, '/gestion/avisos');
  const titulo = `Aviso de prueba ${Date.now() % 100000}`;
  await g.getByLabel('Título').fill(titulo);
  await g.getByLabel('Mensaje').fill('Mensaje de prueba para todas las cuentas.');
  await g.getByRole('button', { name: 'Publicar' }).click();
  await expect(g.getByRole('listitem').filter({ hasText: titulo })).toBeVisible();

  const f5 = await como(browser, baseURL, 'f5');
  await ir(f5.page, '/gestion/recursos');
  await f5.page.getByRole('button', { name: 'Revisión mensual' }).click();
  await aviso(f5.page, 'Revisión mensual registrada');

  await ir(g, '/gestion/identidad');
  await expect(g.getByText('Bitácora del equipo')).toBeVisible();
  await expect(g.getByText(titulo).or(g.getByText(/publicó o cerró un aviso/)).first()).toBeVisible();

  const cocina = await como(browser, baseURL, 'sumaq');
  await ir(cocina.page, '/ayuda');
  await expect(cocina.page.getByText(titulo)).toBeVisible();

  // Una cuenta de gestión sin número de fundador mira, pero no decide.
  const gestion = await como(browser, baseURL, 'gestion');
  await ir(gestion.page, '/gestion/algedonico');
  await expect(gestion.page.getByRole('button', { name: 'Enviar señal' })).toBeDisabled();

  expect([...f1.errores, ...f2.errores, ...f5.errores, ...cocina.errores, ...gestion.errores]).toEqual([]);
  await Promise.all([f1, f2, f5, cocina, gestion].map((x) => x.context.close()));
});

const MOVIL = {
  sumaq: ['/inicio', '/catalogo', '/catalogo/1', '/carrito', '/pedidos', '/conviene', '/mancha', '/predictivo', '/alertas', '/ayuda', '/guia'],
  qhapaq: ['/proveedor', '/proveedor/publicar', '/proveedor/ofertas', '/proveedor/pedidos', '/proveedor/saldo', '/proveedor/manchas', '/proveedor/predictivo', '/proveedor/desempeno', '/proveedor/condiciones', '/planes'],
  f1: ['/gestion', '/gestion/mi-rol', '/gestion/indicadores', '/gestion/recursos', '/gestion/finanzas', '/gestion/proveedores', '/gestion/catalogo', '/gestion/catalogo?tab=ofertas', '/gestion/pedidos', '/gestion/reclamos', '/gestion/atencion', '/gestion/campanas', '/gestion/manchas', '/gestion/coordinacion', '/gestion/sondeos', '/gestion/entorno', '/gestion/identidad', '/gestion/algedonico', '/gestion/avisos'],
};

for (const [quien, rutas] of Object.entries(MOVIL)) {
  test(`celular sin desbordes: ${quien}`, async ({ browser, baseURL }) => {
    const { context, page, errores } = await como(browser, baseURL, quien, { ...devices['Pixel 7'] });
    for (const ruta of rutas) {
      await ir(page, ruta);
      await page.waitForLoadState('networkidle');
      await sinDesborde(page, ruta);
    }
    expect(errores).toEqual([]);
    await context.close();
  });
}

test('producto fuera del catálogo: el proveedor propone, Mallki crea la ficha y se publica', async ({ browser, baseURL }) => {
  const foto = async (page, nombre) => { if (process.env.MALLKI_FOTOS) await page.screenshot({ path: `${process.env.MALLKI_FOTOS}/${nombre}.png` }); };
  const prov = await como(browser, baseURL, 'qhapaq');
  await ir(prov.page, '/proveedor/publicar');
  await prov.page.getByLabel('Tu lista, un producto por línea').fill('Vinagre blanco caja 12 x 1 L Valle Norte S/ 42.00');
  await prov.page.getByRole('button', { name: 'Homologar' }).click();
  await foto(prov.page, '1-no-reconocido');
  await prov.page.getByRole('button', { name: 'Proponer como nuevo' }).click();
  const alta = prov.page.getByRole('dialog');
  await alta.getByLabel('Nombre del producto').fill('Vinagre blanco');
  await alta.getByLabel('Presentación').fill('Caja con 12 botellas de 1 L');
  await alta.getByLabel('Empaque').selectOption('caja');
  await alta.getByLabel('Contiene').fill('12');
  await alta.getByLabel('Medida').selectOption('l');
  await foto(prov.page, '2-propuesta');
  await alta.getByRole('button', { name: 'Enviar propuesta' }).click();
  await aviso(prov.page, 'Propuesta enviada');

  const admin = await como(browser, baseURL, 'gestion');
  await ir(admin.page, '/gestion/catalogo');
  const fila = admin.page.locator('li.tarjeta').filter({ hasText: 'Vinagre blanco' });
  await fila.getByRole('button', { name: 'Crear ficha nueva' }).click();
  const ficha = admin.page.getByRole('dialog');
  await ficha.getByLabel('Subcategoría').fill('Salsas');
  await ficha.getByLabel('Peso aproximado (kg)').fill('13');
  await foto(admin.page, '3-crear-ficha');
  await ficha.getByRole('button', { name: 'Crear ficha' }).click();
  await aviso(admin.page, 'Ficha creada');

  await ir(prov.page, '/proveedor/publicar');
  await prov.page.getByRole('button', { name: 'Publicar precio' }).click();
  const oferta = prov.page.getByRole('dialog');
  await foto(prov.page, '4-publicar');
  await oferta.getByRole('button', { name: /Publicar/ }).click();
  await expect(prov.page.getByRole('dialog')).toHaveCount(0);

  const cocina = await como(browser, baseURL, 'sumaq');
  await ir(cocina.page, '/catalogo?q=vinagre');
  await expect(cocina.page.getByRole('heading', { name: 'Vinagre blanco' })).toBeVisible();
  await foto(cocina.page, '5-catalogo');
  await cocina.page.getByRole('heading', { name: 'Vinagre blanco' }).click();
  await expect(cocina.page.getByText('Código SKU')).toBeVisible();
  await foto(cocina.page, '6-producto');
  await sinDesborde(cocina.page, 'producto nuevo');

  const movil = await como(browser, baseURL, 'qhapaq', { viewport: { width: 390, height: 800 } });
  await ir(movil.page, '/proveedor/publicar');
  await movil.page.getByRole('button', { name: 'Proponer producto nuevo' }).click();
  await sinDesborde(movil.page, 'propuesta en celular');
  await foto(movil.page, '7-celular');
  expect([...prov.errores, ...admin.errores, ...cocina.errores, ...movil.errores]).toEqual([]);
});
