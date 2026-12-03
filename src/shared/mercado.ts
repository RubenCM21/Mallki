// Señales del entorno con fuente y fecha, usadas por el Plan Predictivo. Se cargan como base;
// las fuentes en vivo (tipo de cambio, clima y noticias) se suman cuando hay conexión.
// «afecta» usa «referencia:presión semanal en %» para sumar presión al pronóstico de precio.

export interface Senal {
  id: string;
  tipo: 'clima' | 'economia' | 'mercado' | 'transporte' | 'politica' | 'regulacion' | 'consumo' | 'tecnologia' | 'sector';
  alcance: 'nacional' | 'mundial';
  titulo: string;
  resumen: string;
  fuente: string;
  url: string;
  fecha: string;
  probabilidad: number;
  impacto: number;
  afecta: string;
  accion: string;
}

export const SENALES: readonly Senal[] = [
  { id: 'enfen-21', tipo: 'clima', alcance: 'nacional', titulo: 'Alerta de El Niño Costero: magnitud extraordinaria hasta febrero de 2027',
    resumen: 'El ENFEN mantiene la alerta. Prevé magnitud extraordinaria hasta febrero de 2027 y que se debilite hacia julio.',
    fuente: 'ENFEN, Comunicado 21-2026 (vía Infobae)', url: 'https://www.infobae.com/peru/2026/12/01/el-enfen-mantiene-alerta-por-el-nino-costero-extraordinario-hasta-febrero-de-2027-y-preve-mas-lluvias/',
    fecha: '2026-11-30', probabilidad: 5, impacto: 5, afecta: '2:0.35,3:0.2,6:0.1',
    accion: 'Adelanta no perecibles de alta rotación, ten un segundo proveedor y confirma precios con más frecuencia.' },
  { id: 'enfen-20', tipo: 'clima', alcance: 'nacional', titulo: 'Lluvias sobre lo normal en la costa norte y central (nov. 2026 – ene. 2027)',
    resumen: 'El pronóstico incluye costa norte, sierra noroccidental y costa central. Las rutas y zonas de cultivo del norte están en esa área.',
    fuente: 'ENFEN, Comunicado 20-2026', url: 'https://enfen.imarpe.gob.pe/2026/11/13/comunicado-oficial-enfen-n20-2026/',
    fecha: '2026-11-13', probabilidad: 4, impacto: 4, afecta: '2:0.15,3:0.1',
    accion: 'Pide con más anticipación y guarda sacos sobre tarima, en lugar seco.' },
  { id: 'fao-2026-10', tipo: 'mercado', alcance: 'mundial', titulo: 'Alimentos en el mundo (FAO): azúcar +6.6 %, aceites +0.3 % en octubre',
    resumen: 'Índice FAO de alimentos: 133.9 (−1.2 % mensual, +5.9 % anual). Cereales −4.5 %, aceites +0.3 %, arroz +1.6 %, azúcar +6.6 % (+28.8 % en un año).',
    fuente: 'FAO, índice de precios de los alimentos (vía Global Agriculture)', url: 'https://www.global-agriculture.com/global-agriculture/fao-food-price-index-falls-for-a-third-month-as-sugar-prices-surge/',
    fecha: '2026-11-06', probabilidad: 4, impacto: 3, afecta: '3:0.35,2:0.05,4:-0.1,1:0.03',
    accion: 'Vigila el azúcar: la presión internacional puede llegar con semanas de retraso.' },
  { id: 'santa-anita-27-11', tipo: 'mercado', alcance: 'nacional', titulo: 'Mayorista de Santa Anita: aceite y arroz suben; azúcar baja',
    resumen: 'Caja de aceite de S/ 66 a S/ 70, arroz de S/ 3 a cerca de S/ 3.50 el kilo y saco de azúcar de S/ 178 a S/ 160.',
    fuente: 'Infobae Perú', url: 'https://www.infobae.com/peru/2026/11/27/cuanto-aumentaron-los-alimentos-de-primera-necesidad-tras-semanas-de-alzas-en-mercados-de-lima/',
    fecha: '2026-11-27', probabilidad: 4, impacto: 4, afecta: '1:0.3,2:0.4,3:-0.25',
    accion: 'Compara el precio puesto en tu local antes de comprar aceite y arroz.' },
  { id: 'midagri-alzas', tipo: 'mercado', alcance: 'nacional', titulo: '121 de unos 200 alimentos subieron entre el 30 de octubre y el 28 de noviembre',
    resumen: 'El observatorio, con datos del Midagri, relaciona las alzas con El Niño y el combustible.',
    fuente: 'El Comercio, observatorio de la canasta básica', url: 'https://elcomercio.pe/ecdata/canasta-basica-alza-de-precio-de-alimentos-haba-verde-lechuga-americana-y-zanahoria-fueron-sufrieron-las-mayores-subidas-observatorio-keiko-fujimori-noticia/',
    fecha: '2026-11-29', probabilidad: 4, impacto: 3, afecta: '',
    accion: 'Revisa los precios de tu carta si tus insumos principales suben.' },
  { id: 'inei-inflacion-10', tipo: 'economia', alcance: 'nacional', titulo: 'Inflación de Lima: 5.25 % anual, la mayor en tres años',
    resumen: 'Octubre subió 0.57 % mensual, con presión de combustibles y alimentos.',
    fuente: 'INEI (vía Perú Retail)', url: 'https://www.peru-retail.com/inflacion-en-peru-supera-el-5-por-primera-vez-en-mas-de-tres-anos-que-factores-presionaron-los-precios/',
    fecha: '2026-11-01', probabilidad: 4, impacto: 3, afecta: '',
    accion: 'Calcula el costo de tus platos cada mes y ajusta porciones o precios con datos.' },
  { id: 'tc-2026-12-02', tipo: 'economia', alcance: 'nacional', titulo: 'Dólar a S/ 3.476 (venta SUNAT)',
    resumen: 'El tipo de cambio influye en insumos importados como trigo para harina, aceites y levadura.',
    fuente: 'SUNAT (vía La Cámara)', url: 'https://lacamara.pe/precio-del-dolar-en-peru-hoy-2-de-diciembre-de-2026/',
    fecha: '2026-12-02', probabilidad: 3, impacto: 2, afecta: '1:0.03,4:0.05,10:0.03,11:0.03',
    accion: 'Si el dólar sube con fuerza, revisa harina, aceite y manteca antes de reponer.' },
  { id: 'diesel-29-11', tipo: 'transporte', alcance: 'nacional', titulo: 'Diésel entre S/ 23.89 y S/ 30.36 por galón en Lima',
    resumen: 'El combustible presiona los fletes de reparto.',
    fuente: 'Infobae Perú (precios de combustibles)', url: 'https://www.infobae.com/peru/2026/11/29/precio-del-gnv-glp-diesel-y-gasolina-en-peru-para-hoy-domingo-29-de-noviembre-de-2026/',
    fecha: '2026-11-29', probabilidad: 4, impacto: 3, afecta: '5:0.05,2:0.05',
    accion: 'Junta pedidos del mismo proveedor para llegar al envío gratis.' },
  { id: 'paro-lima-10-11', tipo: 'politica', alcance: 'nacional', titulo: 'Paro de transporte en Lima por extorsiones',
    resumen: 'Más de 50 empresas de transporte suspendieron el servicio el 10 de noviembre. Puede repetirse.',
    fuente: 'La República', url: 'https://larepublica.pe/sociedad/2026/11/09/paro-confirmado-mas-de-50-empresas-de-transporte-suspenderan-servicio-este-martes-por-extorsiones-641538',
    fecha: '2026-11-09', probabilidad: 3, impacto: 3, afecta: '',
    accion: 'No dejes la reposición para el último día; coordina otra ventana de entrega si hay paro.' },
  { id: 'paro-carga-huanuco', tipo: 'transporte', alcance: 'nacional', titulo: 'Paro de carga pesada bloqueó la Carretera Central en Huánuco',
    resumen: 'Los cortes de ruta retrasan productos que llegan desde la sierra y la selva.',
    fuente: 'El Búho', url: 'https://elbuho.pe/?p=444350', fecha: '2026-11-27', probabilidad: 3, impacto: 3, afecta: '12:0.15',
    accion: 'Mantén un colchón de café y menestras si dependes de esas rutas.' },
  { id: 'mtc-emergencias-10', tipo: 'transporte', alcance: 'nacional', titulo: 'MTC atendió 96 emergencias viales en octubre',
    resumen: 'Las lluvias ya afectan tramos; el ministerio recuperó el tránsito en 94 puntos.',
    fuente: 'MTC', url: 'https://www.gob.pe/institucion/mtc/noticias/1470048-comision-fen-mtc-atendio-96-emergencias-viales-y-recupero-el-transito-en-94-puntos-afectados-durante-octubre',
    fecha: '2026-11-05', probabilidad: 4, impacto: 3, afecta: '',
    accion: 'Prefiere proveedores con historial de entregas a tiempo.' },
  { id: 'restaurantes-09', tipo: 'sector', alcance: 'nacional', titulo: 'Restaurantes crecen 2.94 % en septiembre (4.61 % de enero a agosto)',
    resumen: 'La actividad sigue creciendo, aunque a menor ritmo.',
    fuente: 'INEI (vía Perú Retail)', url: 'https://www.peru-retail.com/restaurantes-en-peru-crecieron-294-en-septiembre-que-negocios-tuvieron-mejor-desempeno/',
    fecha: '2026-11-15', probabilidad: 3, impacto: 2, afecta: '',
    accion: 'Planifica diciembre con tu historial: es temporada alta para varios rubros.' },
  { id: 'delivery-pollo', tipo: 'consumo', alcance: 'nacional', titulo: 'En delivery limeño, el pollo es lo más pedido',
    resumen: 'DiDi analizó cerca de 9.6 millones de pedidos de comida entre 2023 y julio de 2026.',
    fuente: 'Gestión, informe de DiDi', url: 'https://gestion.pe/economia/gastronomia-peruana-que-pide-lima-por-delivery-el-pollo-lidera-pero-estos-platos-dan-la-pelea-noticia/',
    fecha: '2026-10-20', probabilidad: 4, impacto: 3, afecta: '20:0.05,13:0.03',
    accion: 'Cuida el empaque de delivery: cajas antigrasa y táperes que cierren bien.' },
  { id: 'ley-30884', tipo: 'regulacion', alcance: 'nacional', titulo: 'Tecnopor para alimentos está prohibido desde 2021; la fiscalización es débil',
    resumen: 'Los envases de bagazo, papel y madera son la alternativa permitida y pueden diferenciarte.',
    fuente: 'La República (Ley 30884)', url: 'https://larepublica.pe/sociedad/2025/08/15/ley-de-plastico-falta-fiscalizacion-contra-el-tecnopor-y-sorbetes-en-mercados-1393875',
    fecha: '2025-08-15', probabilidad: 3, impacto: 3, afecta: '15:0.05',
    accion: 'Si aún usas tecnopor, cambia por envases permitidos antes de una fiscalización.' },
  { id: 'yape-3t26', tipo: 'tecnologia', alcance: 'nacional', titulo: 'Yape llegó a 17 millones de usuarios activos al cierre del tercer trimestre',
    resumen: 'El pago con billetera ya es común entre clientes y proveedores.',
    fuente: 'Perú Retail', url: 'https://www.peru-retail.com/?p=426913', fecha: '2026-11-10', probabilidad: 4, impacto: 2, afecta: '',
    accion: 'Registra tus pagos en el pedido: te sirve de comprobante y para ordenar tus cuentas.' },
];

/** Series publicadas que se muestran junto a las señales. */
export const SERIES = [
  { series: 'tipo_cambio', day: '2026-11-30', value: 3.46, source: 'BCRP (referencia)' },
  { series: 'tipo_cambio', day: '2026-12-02', value: 3.476, source: 'SUNAT (venta)' },
  { series: 'fao_alimentos', day: '2026-09-30', value: 135.5, source: 'FAO (derivado de la variación de octubre)' },
  { series: 'fao_alimentos', day: '2026-10-31', value: 133.9, source: 'FAO' },
  { series: 'inflacion_anual', day: '2026-10-31', value: 5.25, source: 'INEI' },
] as const;

export const SERIE_NOMBRES: Record<string, string> = {
  tipo_cambio: 'Tipo de cambio (S/ por US$)',
  fao_alimentos: 'Índice FAO de alimentos',
  inflacion_anual: 'Inflación anual de Lima (%)',
  lluvia_piura: 'Lluvia prevista en Piura, 7 días (mm)',
  lluvia_lima: 'Lluvia prevista en Lima, 7 días (mm)',
  mar_nino: 'Temperatura del mar frente a la costa norte (°C)',
};

export function presionPorProducto(senales: readonly { affects: string; title: string }[], n: number) {
  let pct = 0;
  const razones: string[] = [];
  for (const s of senales) {
    for (const par of (s.affects || '').split(',')) {
      const [sku, valor] = par.split(':');
      if (Number(sku) === n && Number.isFinite(Number(valor))) {
        pct += Number(valor);
        razones.push(`${Number(valor) > 0 ? '↑' : '↓'} ${s.title}`);
      }
    }
  }
  return { pct: Math.max(-1, Math.min(1, Math.round(pct * 100) / 100)), razones };
}
