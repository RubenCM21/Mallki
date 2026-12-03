// Asistente de Mallki: reglas claras, sin inventar. Si no entiende, ofrece pasar con una persona.
import { normalizar } from './homologa.ts';

export type RolAyuda = 'buyer' | 'supplier' | 'admin';

export interface ContextoAyuda {
  rol: RolAyuda;
  pedidoPendiente?: { id: number; estado: string; fecha: string } | null;
  porVerificar?: number;
  saldo?: string | null;
  vigencia?: number;
}

export interface Respuesta {
  texto: string;
  enlaces: { texto: string; ir: string }[];
  /** true: conviene que lo atienda una persona. */
  persona: boolean;
}

interface Intencion {
  id: string;
  claves: string[];
  roles?: RolAyuda[];
  responder: (c: ContextoAyuda) => Omit<Respuesta, 'persona'> & { persona?: boolean };
}

const INTENCIONES: Intencion[] = [
  { id: 'persona', claves: ['persona', 'humano', 'asesor', 'llamar', 'llamada', 'alguien', 'whatsapp', 'ayuda urgente'],
    responder: () => ({ texto: 'Claro. Una persona del equipo te responde en menos de 4 horas hábiles. Elige cómo quieres que te contactemos.', enlaces: [], persona: true }) },
  { id: 'recibir', claves: ['recibi', 'recibir', 'verificar', 'vencido', 'vencimiento', 'caducado', 'fecha de vencimiento', 'lote', 'malogrado', 'roto'],
    responder: (c) => ({ texto: c.rol === 'supplier'
      ? 'Antes de marcar «Listo para despacho» registras lote y fecha de vencimiento. El comprador compara con lo que dice el empaque; si no coincide, se abre una revisión.'
      : 'Al recibir, abre el pedido y usa «Verificar recepción»: cuentas los bultos, lees la fecha de vencimiento del empaque y revisas el estado. Si llega vencido o con menos vida útil que la mínima, no pagas ese producto y el reclamo se abre solo.',
      enlaces: c.rol === 'supplier' ? [{ texto: 'Mis pedidos', ir: '/proveedor/pedidos' }] : [{ texto: c.porVerificar ? `Verificar (${c.porVerificar})` : 'Mis pedidos', ir: '/pedidos' }] }) },
  { id: 'estado', claves: ['donde esta', 'mi pedido', 'estado', 'cuando llega', 'seguimiento', 'demora', 'retraso'],
    responder: (c) => c.rol === 'supplier'
      ? { texto: 'En «Pedidos» ves lo que falta aceptar, preparar y despachar, con la fecha prometida de cada uno.', enlaces: [{ texto: 'Ver pedidos', ir: '/proveedor/pedidos' }] }
      : c.pedidoPendiente
        ? { texto: `Tu pedido ${c.pedidoPendiente.id} está «${c.pedidoPendiente.estado}». Fecha prevista: ${c.pedidoPendiente.fecha}. Si se atrasa te avisamos y puedes reclamar.`, enlaces: [{ texto: 'Ver el pedido', ir: `/pedidos/${c.pedidoPendiente.id}` }] }
        : { texto: 'No tienes pedidos en camino. Puedes ver tus pedidos anteriores o comparar precios.', enlaces: [{ texto: 'Mis pedidos', ir: '/pedidos' }, { texto: 'Comparar precios', ir: '/catalogo' }] } },
  { id: 'reclamo', claves: ['reclamo', 'reclamar', 'problema', 'incompleto', 'devolver', 'devolucion', 'equivocado', 'queja'],
    responder: () => ({ texto: 'Abre el pedido y elige «Reclamar», con una foto si puedes. El proveedor responde en 24 horas y Mallki cierra el caso en 48. Para una queja o sugerencia general usa «Quejas y sugerencias».', enlaces: [{ texto: 'Mis pedidos', ir: '/pedidos' }, { texto: 'Quejas y sugerencias', ir: '/ayuda' }], persona: false }) },
  { id: 'flete', claves: ['flete', 'envio', 'delivery', 'transporte', 'entrega', 'cobran envio', 'recojo', 'zona'],
    responder: () => ({ texto: 'Cada oferta muestra si incluye entrega, cuánto cuesta el flete, desde qué monto es gratis, el pedido mínimo, los días de reparto y la fecha prevista antes de confirmar.', enlaces: [{ texto: 'Comparar precios', ir: '/catalogo' }, { texto: 'Mi carrito', ir: '/carrito' }] }) },
  { id: 'pago', claves: ['pago', 'pagar', 'yape', 'plin', 'transferencia', 'efectivo', 'factura', 'boleta'],
    responder: (c) => c.rol === 'supplier'
      ? { texto: 'El comprador te paga a ti directamente. Mallki no toca ese dinero: descuenta el 2.5 % de tu saldo de comisión cuando la entrega queda conforme.', enlaces: [{ texto: 'Mi saldo de comisión', ir: '/proveedor/saldo' }] }
      : { texto: 'Pagas directo al proveedor (Yape, Plin, transferencia o efectivo) después de verificar la entrega, y lo registras en el pedido. Mallki no te cobra nada ni guarda tu dinero.', enlaces: [{ texto: 'Mis pedidos', ir: '/pedidos' }] } },
  { id: 'comision', claves: ['comision', 'cuanto cobra', 'porcentaje', 'costo de mallki', 'saldo', 'recarga'],
    responder: (c) => ({ texto: c.rol === 'buyer'
      ? 'Para ti Mallki no cuesta. El proveedor paga una comisión única de 2.5 % sobre lo que entrega conforme.'
      : `La comisión es siempre 2.5 % del valor de los productos entregados conformes (sin flete). Se descuenta de tu saldo prepagado${c.saldo ? `; hoy tienes ${c.saldo}` : ''}.`,
      enlaces: c.rol === 'supplier' ? [{ texto: 'Mi saldo', ir: '/proveedor/saldo' }] : [] }) },
  { id: 'vigencia', claves: ['vigente', 'vigencia', 'confirmar precio', 'no disponible', 'actualizar precio'],
    responder: (c) => ({ texto: `Un precio es vigente si el proveedor lo confirmó en los últimos ${c.vigencia || 7} días. Si no, sale del comparador hasta que lo confirme.`, enlaces: c.rol === 'supplier' ? [{ texto: 'Mis ofertas', ir: '/proveedor/ofertas' }] : [{ texto: 'Catálogo', ir: '/catalogo' }] }) },
  { id: 'orden', claves: ['por que aparece', 'primero', 'ranking', 'orden', 'posicion', 'subir'],
    responder: () => ({ texto: 'El orden es por costo total puesto en tu local (precio × cantidad + flete), luego plazo y confirmación más reciente. Nadie paga por subir. Cada oferta tiene «¿Por qué aparece aquí?».', enlaces: [{ texto: 'Ver catálogo', ir: '/catalogo' }] }) },
  { id: 'mancha', claves: ['mancha', 'junta', 'compra conjunta', 'ronda', 'mayorista'],
    responder: (c) => ({ texto: c.rol === 'supplier'
      ? 'En «Compras en mancha» envías tu oferta sellada con hasta 3 tramos de precio y tu capacidad. Gana el menor precio puesto en cocina.'
      : 'Te unes a una ronda con tu cantidad; los proveedores envían ofertas selladas y tú confirmas con un precio tope. Nunca pagas por encima de tu tope.',
      enlaces: [{ texto: 'Compras en mancha', ir: c.rol === 'supplier' ? '/proveedor/manchas' : '/mancha' }] }) },
  { id: 'predictivo', claves: ['predictivo', 'pronostico', 'tendencia', 'mercado', 'plan', 'analisis', 'nino', 'dolar'],
    responder: (c) => ({ texto: 'El Plan Predictivo estudia tus compras o ventas junto con señales del mercado nacional y mundial para anticipar alzas, riesgos y oportunidades, con la fuente de cada dato.', enlaces: [{ texto: 'Ver Plan Predictivo', ir: c.rol === 'supplier' ? '/proveedor/predictivo' : '/predictivo' }] }) },
  { id: 'publicar', claves: ['publicar', 'subir producto', 'agregar producto', 'cargar', 'homologar', 'homologacion', 'foto'],
    roles: ['supplier', 'admin'],
    responder: () => ({ texto: 'En «Publicar» escribes el producto como lo llamas tú («aceite bidón 18 lt»), el sistema lo reconoce y lo une a la referencia estándar. Luego completas precio, stock, lote, vencimiento y foto.', enlaces: [{ texto: 'Publicar productos', ir: '/proveedor/publicar' }] }) },
  { id: 'registro', claves: ['registrar', 'registro', 'cuenta', 'contrasena', 'ingresar', 'alta'],
    responder: () => ({ texto: 'El registro toma menos de 10 minutos. Los proveedores pasan por curaduría (RUC, registro sanitario, referencias, condiciones de entrega y catálogo) antes de vender.', enlaces: [{ texto: 'Guía paso a paso', ir: '/guia' }] }) },
  { id: 'conviene', claves: ['conviene', 'mi proveedor', 'casero', 'habitual', 'cambiar de proveedor'],
    roles: ['buyer'],
    responder: () => ({ texto: 'En «¿Te conviene?» escribes lo que pagas hoy y te decimos con franqueza si conviene quedarte, ahorrar o buscar un respaldo. También puedes invitar a tu casero.', enlaces: [{ texto: '¿Te conviene?', ir: '/conviene' }] }) },
  { id: 'saludo', claves: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'gracias'],
    responder: () => ({ texto: '¡Hola! Estoy para ayudarte. Pregúntame por pedidos, entregas, pagos, reclamos o precios; o pide hablar con una persona.', enlaces: [{ texto: 'Guía paso a paso', ir: '/guia' }] }) },
];

export const SUGERENCIAS: Record<RolAyuda, string[]> = {
  buyer: ['¿Dónde está mi pedido?', '¿Cobran flete?', '¿Qué hago si llega vencido?', '¿Cómo pago?', 'Hablar con una persona'],
  supplier: ['¿Cómo publico un producto?', '¿Cuánto cobra Mallki?', '¿Cómo funciona la mancha?', 'Hablar con una persona'],
  admin: ['¿Cómo se ordenan las ofertas?', '¿Qué es la vigencia?', '¿Cómo funciona el Plan Predictivo?'],
};

export function responder(pregunta: string, contexto: ContextoAyuda): Respuesta {
  const texto = normalizar(pregunta);
  let mejor: Intencion | null = null;
  let puntos = 0;
  for (const intencion of INTENCIONES) {
    if (intencion.roles && !intencion.roles.includes(contexto.rol)) continue;
    const p = intencion.claves.reduce((a, clave) => a + (` ${texto} `.includes(` ${normalizar(clave)}`) ? normalizar(clave).split(' ').length : 0), 0);
    if (p > puntos) { mejor = intencion; puntos = p; }
    if (intencion.id === 'persona' && p > 0) { mejor = intencion; break; }
  }
  if (!mejor) {
    return { texto: 'No estoy seguro de haber entendido. Para no dejarte esperando, te puede atender una persona del equipo.', enlaces: [{ texto: 'Guía paso a paso', ir: '/guia' }], persona: true };
  }
  const r = mejor.responder(contexto);
  return { texto: r.texto, enlaces: r.enlaces, persona: Boolean(r.persona) };
}
