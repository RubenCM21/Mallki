// El Modelo del Sistema Viable de Mallki: quién hace qué (S1 a S5), mecanismos, identidad y señales.
// Servidor y pantallas usan la misma definición.

export interface Fundador {
  n: number;
  rol: string;
  corto: string;
  mision: string;
  sistemas: string[];
  sensor: string;
  sondeos: number[];
}

export const FUNDADORES: Fundador[] = [
  { n: 1, rol: 'Éxito del Comprador (U1)', corto: 'U1 · Comprador', mision: 'Que cada cocina compre bien: incorporación, acompañamiento y reclamos.',
    sistemas: ['S1 · Unidad 1', 'S2 · reunión semanal', 'S3* · sondeo 1', 'S4 · sensor D4', 'S5'], sensor: 'D4', sondeos: [1] },
  { n: 2, rol: 'Éxito del Proveedor (U2)', corto: 'U2 · Proveedor', mision: 'Oferta suficiente, vigente y de calidad: altas, curaduría y entregas.',
    sistemas: ['S1 · Unidad 2', 'S2 · reunión semanal', 'S3* · sondeo 2', 'S4 · sensor D2', 'S5'], sensor: 'D2', sondeos: [2] },
  { n: 3, rol: 'Analítica y Riesgo de Mercado (U3)', corto: 'U3 · Analítica', mision: 'Información neutral: catálogo, comparador, pronósticos y entorno.',
    sistemas: ['S1 · Unidad 3', 'S2 · reunión semanal', 'S3* · sondeo 5', 'S4 · titular (D1 y D3)', 'S5'], sensor: 'D1 y D3', sondeos: [5] },
  { n: 4, rol: 'Servicios compartidos', corto: 'Servicios', mision: 'Pagos y comisión, plataforma, cumplimiento, finanzas y administración.',
    sistemas: ['Pagos y facturación', 'Plataforma y cumplimiento', 'S3* · sondeos 3 y 7', 'S4 · sensor D5 y D6', 'S5'], sensor: 'D5 y D6', sondeos: [3, 7] },
  { n: 5, rol: 'Sistema 3 · Gestión y recursos', corto: 'S3 · Gestión', mision: 'Mantener juntas las unidades, asignar recursos e intervenir solo por excepción.',
    sistemas: ['S3 · por mandato del S5', 'S3* · sondeos 4 y 6', 'Homeostato S3–S4', 'S5'], sensor: 'homeostato', sondeos: [4, 6] },
];

export const SONDEOS = [
  { probe: 1, founder: 1, title: 'Precio y plazo', target: 'Ofertas y pedidos', about: 'Compra como un comprador: precio mostrado frente a cobrado, vigencia y plazo.' },
  { probe: 2, founder: 2, title: 'Orden del comparador', target: 'Criterios públicos del comparador', about: 'Recalcula el orden por fuera y lo compara con el que ve el comprador.' },
  { probe: 3, founder: 4, title: 'Incorporación asistida', target: 'Solicitudes de compradores', about: 'Comprueba que quien pidió acompañamiento fue atendido en siete días.' },
  { probe: 4, founder: 5, title: 'Conciliación', target: 'Pagos y comisión', about: 'Lo pagado, lo aceptado y la comisión de 2.5 % deben cuadrar.' },
  { probe: 5, founder: 3, title: 'Lote y vencimiento', target: 'Recepciones', about: 'Revisa que lo aceptado tenga lote y vencimiento válidos y coincida con lo declarado.' },
  { probe: 6, founder: 5, title: 'Mancha sellada', target: 'Compra en mancha', about: 'Ninguna oferta entró fuera de plazo y ganó la que la regla indica.' },
  { probe: 7, founder: 4, title: 'Acompañamiento en 4 h', target: 'Ayuda a usuarios', about: 'Cada consulta tuvo una primera respuesta humana a tiempo.' },
] as const;

export interface Mecanismo { id: string; nombre: string; oscilacion: string; regla: string; unidades: string; modo: 'automático' | 'reunión semanal' }

export const MECANISMOS: Mecanismo[] = [
  { id: 'M1', nombre: 'Semáforo de liquidez', oscilacion: 'Desequilibrio de liquidez', regla: 'Una campaña solo se abre con 3 ofertas vigentes por producto.', unidades: 'U1 y U2', modo: 'automático' },
  { id: 'M2', nombre: 'Curaduría', oscilacion: 'Curaduría laxa', regla: 'Calificación menor a 3.5 en 30 días pasa a revisión; 3 fallas graves suspenden.', unidades: 'U2', modo: 'automático' },
  { id: 'M3', nombre: 'Vigencia de precios', oscilacion: 'Catálogo desactualizado', regla: 'La oferta sin confirmar sale del comparador (7 días; 3 con protocolo El Niño).', unidades: 'U2 y U3', modo: 'automático' },
  { id: 'M4', nombre: 'Registro y aviso del orden', oscilacion: 'Cambio del orden sin aviso', regla: 'Todo cambio de criterio se anuncia con 72 horas.', unidades: 'U3', modo: 'reunión semanal' },
  { id: 'M5', nombre: 'Fuente única de precios', oscilacion: 'Precio mostrado distinto del cobrado', regla: 'El precio se congela al confirmar el pedido.', unidades: 'U2 y pagos', modo: 'automático' },
  { id: 'M6', nombre: 'Reparto entre alternativas', oscilacion: 'Efecto manada por alertas', regla: 'Cada alerta sugiere 2 o 3 proveedores, según su capacidad declarada.', unidades: 'U3 y U2', modo: 'automático' },
  { id: 'M7', nombre: 'Calendario y cupo', oscilacion: 'Campaña que satura el acompañamiento', regla: 'Aviso de 7 días y cupo de 10 incorporaciones asistidas por semana.', unidades: 'U1 y servicios', modo: 'reunión semanal' },
  { id: 'M8', nombre: 'Dueño único del reclamo', oscilacion: 'Reclamo que rebota', regla: 'U1 lo conduce (48 h), U2 recaba el descargo (24 h) y pagos retiene.', unidades: 'U1, U2 y pagos', modo: 'automático' },
];

export const PROPOSITO = 'Que ningún negocio gastronómico vuelva a comprar a ciegas.';
export const IDENTIDAD = 'Intermediario comercial neutral cuya ventaja es la información. No compra, no almacena, no transporta, no presta dinero ni vende posiciones.';

export const ES_NO_ES = [
  ['Comparador con criterios públicos', 'Ranking vendido o publicidad preferente'],
  ['Facilitador de cobros', 'Banco o financiera'],
  ['Custodio de datos transaccionales', 'Vendedor de datos individuales'],
  ['Plataforma accesible para MYPE', 'Aplicación exclusivamente digital'],
] as const;

export const POLITICAS = [
  { id: 'PI1', nombre: 'Asset-light', regla: 'Sin inventario, almacén, flota ni reventa.', vigila: 'Propuestas logísticas aprobadas: 0.' },
  { id: 'PI2', nombre: 'Neutralidad', regla: 'Sin posiciones por pago, volumen o afinidad.', vigila: 'Sondeo 2 y mecanismo M4.' },
  { id: 'PI3', nombre: 'Confidencialidad', regla: 'Sin cesión ni uso no autorizado de datos individuales.', vigila: 'Incidentes de datos: 0.' },
  { id: 'PI4', nombre: 'Accesibilidad', regla: 'El comprador no paga y siempre hay una vía asistida.', vigila: 'Activación y primera respuesta.' },
  { id: 'PR1', nombre: 'Alcance', regla: 'Piloto en Lima Centro, no perecibles, dos categorías y cinco rubros.', vigila: 'Cambios con 4 de 5 votos.' },
  { id: 'PR2', nombre: 'Comisión y planes', regla: 'Comisión única de 2.5 % por transacción cerrada y suscripción analítica del proveedor.', vigila: 'Revisión con 4 de 5 votos.' },
] as const;

export const REGLA_ROJA = 'Logística propia, inventario o trato preferente reciben un «no» por defecto.';

export const SENALES_ALGEDONICAS = [
  { n: 1, nombre: 'Error masivo de precios', umbral: 'Más de 1 % de los pedidos del día', ruta: 'Unidad (2 h) → S3 (24 h) → S5' },
  { n: 2, nombre: 'Salida de proveedor ancla', umbral: 'Proveedor con 30 % o más de una categoría', ruta: 'Unidad (24 h) → S3 (48 h) → S5' },
  { n: 3, nombre: 'Fuga de datos', umbral: 'Cualquier fuga', ruta: 'Inmediato: unidad, S3 y S5' },
  { n: 4, nombre: 'Oferta que exige romper la neutralidad', umbral: 'Cualquier condición de trato preferente', ruta: 'Directo al S5' },
  { n: 5, nombre: 'Denuncia pública de sesgo', umbral: 'Denuncia sobre el orden del comparador', ruta: 'Directo al S5' },
  { n: 6, nombre: 'Gremio que llega en bloque (placer)', umbral: 'Oferta de incorporar a sus miembros', ruta: 'U1 → S3 → S5 (48 h)' },
] as const;

export const DIMENSIONES = [
  { id: 'D1', nombre: 'Economía y precios', founder: 3 },
  { id: 'D2', nombre: 'Oferta y proveedores', founder: 2 },
  { id: 'D3', nombre: 'Competencia', founder: 3 },
  { id: 'D4', nombre: 'Adopción y gremios', founder: 1 },
  { id: 'D5', nombre: 'Tecnología', founder: 4 },
  { id: 'D6', nombre: 'Regulación', founder: 4 },
] as const;
