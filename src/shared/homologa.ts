// Homologación automática: convierte el nombre que escribe cada proveedor en la referencia estándar.
// Es una regla explicable (sin caja negra): tipo de producto, medida, empaque y atributo.
import { FICHAS } from './catalogo.ts';
import type { Medida } from './catalogo.ts';
import { SKUS } from './skus.ts';

interface Regla {
  n: number;
  /** Cada grupo debe aparecer al menos una vez (sinónimos dentro del grupo). */
  tipo: string[][];
  /** Si aparece, no es este producto. */
  excluye?: string[];
  /** Medidas que definen la presentación, en unidad base. */
  medidas: { unidad: Medida | 'oz' | 'lb'; valor: number; clave?: boolean }[];
  empaques: string[];
  atributo?: string[];
}

const REGLAS: Regla[] = [
  { n: 1, tipo: [['aceite']], excluye: ['oliva', 'ajonjoli', 'motor'], medidas: [{ unidad: 'ml', valor: 18000, clave: true }], empaques: ['balde', 'bidon'], atributo: ['vegetal', 'soya'] },
  { n: 2, tipo: [['arroz']], excluye: ['integral', 'chaufa instantaneo'], medidas: [{ unidad: 'g', valor: 50000, clave: true }], empaques: ['saco'], atributo: ['extra', 'anejo', 'superior'] },
  { n: 3, tipo: [['azucar']], excluye: ['blanca', 'impalpable', 'edulcorante'], medidas: [{ unidad: 'g', valor: 50000, clave: true }], empaques: ['saco'], atributo: ['rubia'] },
  { n: 4, tipo: [['harina']], excluye: ['preparada', 'integral', 'maiz', 'chuno'], medidas: [{ unidad: 'g', valor: 50000, clave: true }], empaques: ['saco'], atributo: ['sin preparar', 'trigo'] },
  { n: 5, tipo: [['sal']], excluye: ['parrillera', 'maras'], medidas: [{ unidad: 'g', valor: 25000, clave: true }], empaques: ['saco'], atributo: ['yodada', 'mesa', 'yodo'] },
  { n: 6, tipo: [['lenteja', 'lentejas']], medidas: [{ unidad: 'g', valor: 50000, clave: true }], empaques: ['saco'] },
  { n: 7, tipo: [['fideo', 'fideos', 'spaghetti', 'espagueti', 'tallarin', 'tallarines']], medidas: [{ unidad: 'g', valor: 500, clave: true }, { unidad: 'un', valor: 20 }], empaques: ['caja'], atributo: ['spaghetti', 'espagueti', 'tallarin'] },
  { n: 8, tipo: [['leche']], excluye: ['condensada', 'polvo', 'uht', 'fresca'], medidas: [{ unidad: 'g', valor: 400, clave: true }, { unidad: 'un', valor: 48 }], empaques: ['caja'], atributo: ['evaporada'] },
  { n: 9, tipo: [['mayonesa']], medidas: [{ unidad: 'g', valor: 3800, clave: true }], empaques: ['galonera', 'galon', 'balde'] },
  { n: 10, tipo: [['manteca']], excluye: ['cerdo', 'cacao'], medidas: [{ unidad: 'g', valor: 20000, clave: true }], empaques: ['caja'], atributo: ['vegetal'] },
  { n: 11, tipo: [['levadura']], excluye: ['fresca', 'cerveza'], medidas: [{ unidad: 'g', valor: 500, clave: true }, { unidad: 'un', valor: 20 }], empaques: ['caja'], atributo: ['seca', 'instantanea'] },
  { n: 12, tipo: [['cafe']], excluye: ['soluble', 'instantaneo', 'capsulas'], medidas: [{ unidad: 'g', valor: 1000, clave: true }], empaques: ['bolsa'], atributo: ['molido', 'tostado'] },
  { n: 13, tipo: [['taper', 'tapers', 'envase', 'contenedor', 'tupper']], excluye: ['bagazo', 'aluminio', 'tecnopor'], medidas: [{ unidad: 'lb', valor: 1, clave: true }, { unidad: 'un', valor: 50 }], empaques: ['paquete'], atributo: ['polipropileno', 'pp', 'plastico'] },
  { n: 14, tipo: [['taper', 'tapers', 'envase', 'contenedor', 'tupper']], excluye: ['bagazo', 'aluminio', 'tecnopor', 'vaso'], medidas: [{ unidad: 'oz', valor: 32, clave: true }, { unidad: 'un', valor: 25 }], empaques: ['paquete'], atributo: ['polipropileno', 'pp', 'plastico'] },
  { n: 15, tipo: [['bagazo', 'biodegradable', 'cana']], excluye: ['plato', 'vaso', 'tenedor'], medidas: [{ unidad: 'lb', valor: 1, clave: true }, { unidad: 'un', valor: 50 }], empaques: ['paquete'], atributo: ['bisagra', 'bagazo'] },
  { n: 16, tipo: [['vaso', 'vasos']], excluye: ['tapa', 'tapas', 'plastico'], medidas: [{ unidad: 'oz', valor: 12, clave: true }, { unidad: 'un', valor: 50 }], empaques: ['paquete', 'manga'], atributo: ['papel', 'carton'] },
  { n: 17, tipo: [['tapa', 'tapas'], ['vaso', 'vasos']], medidas: [{ unidad: 'oz', valor: 12, clave: true }, { unidad: 'un', valor: 50 }], empaques: ['paquete', 'manga'] },
  { n: 18, tipo: [['bolsa', 'bolsas'], ['kraft', 'papel'], ['con asa', 'c asa', 'asas']], excluye: ['sin asa'], medidas: [{ unidad: 'un', valor: 100, clave: true }], empaques: ['paquete', 'ciento'], atributo: ['kraft'] },
  { n: 19, tipo: [['bolsa', 'bolsas'], ['kraft', 'papel'], ['sin asa', 's asa']], medidas: [{ unidad: 'un', valor: 100, clave: true }], empaques: ['paquete', 'ciento'], atributo: ['kraft'] },
  { n: 20, tipo: [['caja', 'cajas'], ['pollo', 'brasa']], medidas: [{ unidad: 'un', valor: 100, clave: true }], empaques: ['paquete', 'ciento'], atributo: ['carton', '1 4', 'cuarto'] },
  { n: 21, tipo: [['caja', 'cajas'], ['torta', 'pastel']], medidas: [{ unidad: 'cm', valor: 20, clave: true }, { unidad: 'un', valor: 25 }], empaques: ['paquete'], atributo: ['carton'] },
  { n: 22, tipo: [['tenedor', 'tenedores'], ['madera', 'bambu']], medidas: [{ unidad: 'un', valor: 100, clave: true }], empaques: ['paquete', 'ciento'] },
  { n: 23, tipo: [['servilleta', 'servilletas']], medidas: [{ unidad: 'un', valor: 300, clave: true }], empaques: ['paquete'], atributo: ['papel'] },
  { n: 24, tipo: [['aluminio', 'alum'], ['papel', 'rollo', 'foil']], excluye: ['envase', 'molde', 'bandeja'], medidas: [{ unidad: 'm', valor: 100, clave: true }, { unidad: 'cm', valor: 30 }], empaques: ['rollo', 'caja'] },
  { n: 25, tipo: [['antigrasa', 'anti grasa']], medidas: [{ unidad: 'un', valor: 100, clave: true }, { unidad: 'cm', valor: 30 }], empaques: ['paquete'], atributo: ['papel'] },
];

export const MARCAS = ['Sol Andino', 'Valle Norte', 'Costa Fina', 'Don Fogón', 'Campo Claro', 'EcoPak', 'Kraftia', 'Selva Alta', 'Molino Real', 'Santa Rosa del Valle'];

const PALABRAS_EMPAQUE = ['saco', 'balde', 'bidon', 'galonera', 'galon', 'caja', 'paquete', 'bolsa', 'rollo', 'manga', 'ciento', 'millar'];

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\bc\/\s*/g, 'c ')
    .replace(/\bs\/\s*asa/g, 's asa')
    .replace(/[×*]/g, ' x ')
    .replace(/(\d)\s*x\s*(\d)/g, '$1 x $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/\bx(?=\d)/g, 'x ')
    .replace(/[^a-z0-9./ ]/g, ' ')
    // Los puntos de abreviatura («alum.», «veg.») no son decimales.
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Hallada { unidad: Medida | 'oz' | 'lb'; valor: number; texto: string }

/** Unidades de peso, volumen o largo: un número seguido de una de ellas no es una cantidad por empaque. */
const SUFIJO_MEDIDA = '(?:kilogramos|kilos|kilo|kgs|kg|k|gramos|grs|gr|g|litros|litro|lts|lt|l|mililitros|ml|onzas|onz|oz|libras|libra|lbs|lb|centimetros|cm|metros|mts|mt|m)(?![a-z])';

function medidas(texto: string): Hallada[] {
  const halladas: Hallada[] = [];
  const patron = /(\d+(?:\.\d+)?)\s*(kilogramos|kilos|kilo|kgs|kg|k|gramos|grs|gr|g|litros|litro|lts|lt|l|mililitros|ml|onzas|onz|oz|libras|libra|lbs|lb|centimetros|cm|metros|mts|mt|m|unidades|unid|und|un|u|hojas|latas|botellas|sobres|piezas|pzas)(?![a-z])/g;
  for (const m of texto.matchAll(patron)) {
    const valor = Number(m[1]);
    const u = m[2];
    if (/^k/.test(u)) halladas.push({ unidad: 'g', valor: valor * 1000, texto: m[0] });
    else if (/^g/.test(u)) halladas.push({ unidad: 'g', valor, texto: m[0] });
    else if (/^(litro|lts|lt$|l$)/.test(u)) halladas.push({ unidad: 'ml', valor: valor * 1000, texto: m[0] });
    else if (/^(ml|mili)/.test(u)) halladas.push({ unidad: 'ml', valor, texto: m[0] });
    else if (/^(on|oz)/.test(u)) halladas.push({ unidad: 'oz', valor, texto: m[0] });
    else if (/^(lib|lb)/.test(u)) halladas.push({ unidad: 'lb', valor, texto: m[0] });
    else if (/^(cm|cent)/.test(u)) halladas.push({ unidad: 'cm', valor, texto: m[0] });
    else if (/^(m|mt|mts|metros)$/.test(u)) halladas.push({ unidad: 'm', valor, texto: m[0] });
    else halladas.push({ unidad: 'un', valor, texto: m[0] });
  }
  // «20 x 500 g», «x 100», «ciento», «millar» y fracciones de pollo.
  for (const m of texto.matchAll(/(\d+) x (\d+(?:\.\d+)?)/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a >= 6 && a <= 100 && b > a) halladas.push({ unidad: 'un', valor: a, texto: m[0] });
    if (a === b && a <= 60) halladas.push({ unidad: 'cm', valor: a, texto: m[0] });
  }
  for (const m of texto.matchAll(new RegExp(`(?:^| )x (\\d+)(?![\\d.]| ?${SUFIJO_MEDIDA})`, 'g'))) {
    // «20 x 20» son medidas, no una cantidad por empaque. «1/4 x 100» sí trae una cantidad.
    if (!/(?:^| )\d+(?:\.\d+)?$/.test(texto.slice(0, m.index))) halladas.push({ unidad: 'un', valor: Number(m[1]), texto: m[0].trim() });
  }
  // «paquete de 100», «caja 48»: la cantidad escrita sin «x».
  for (const m of texto.matchAll(new RegExp(`(?:^| )(?:paquete|paq|pqte|pack|caja) (?:de )?(\\d+)(?![\\d./]| ?x(?![a-z])| ?${SUFIJO_MEDIDA})`, 'g'))) {
    halladas.push({ unidad: 'un', valor: Number(m[1]), texto: m[0].trim() });
  }
  if (/\bciento\b/.test(texto)) halladas.push({ unidad: 'un', valor: 100, texto: 'ciento' });
  if (/\bmillar\b/.test(texto)) halladas.push({ unidad: 'un', valor: 1000, texto: 'millar' });
  // La mayonesa y la galonera suelen escribirse en litros.
  return halladas;
}

const contiene = (texto: string, palabra: string) => new RegExp(`(^| )${palabra}( |$)`).test(texto);

function etiquetaMedida(unidad: string, valor: number): string {
  if (unidad === 'g') return valor >= 1000 ? `${valor / 1000} kg` : `${valor} g`;
  if (unidad === 'ml') return valor >= 1000 ? `${valor / 1000} L` : `${valor} ml`;
  if (unidad === 'un') return `${valor} unidades`;
  return `${valor} ${unidad}`;
}

export interface Chequeo { campo: string; esperado: string; encontrado: string; ok: boolean }

export interface Homologacion {
  original: string;
  normalizado: string;
  n: number | null;
  confianza: number;
  resultado: 'automatico' | 'revision' | 'no_reconocido';
  chequeos: Chequeo[];
  observaciones: string[];
  marca: string | null;
  precio: number | null;
}

/** Precio en céntimos si el texto lo trae («S/ 118», «a 118.00» o «; 118»). */
export function precioEnTexto(texto: string): number | null {
  const m = /s\/\.?\s*(\d+(?:[.,]\d{1,2})?)/i.exec(texto) || /[;|\t]\s*(\d+(?:[.,]\d{1,2})?)\s*$/.exec(texto);
  if (!m) return null;
  const valor = Math.round(Number(m[1].replace(',', '.')) * 100);
  return valor > 0 && valor <= 10_000_000 ? valor : null;
}

function evaluar(regla: Regla, texto: string, halladas: Hallada[]) {
  const sku = SKUS.find((s) => s.n === regla.n)!;
  if (!regla.tipo.every((grupo) => grupo.some((p) => contiene(texto, p) || (p.includes(' ') && texto.includes(p))))) return null;
  const excluida = regla.excluye?.find((p) => contiene(texto, p) || (p.includes(' ') && texto.includes(p)));
  if (excluida) return null;
  const chequeos: Chequeo[] = [{ campo: 'Producto', esperado: sku.nombre, encontrado: sku.nombre, ok: true }];
  const observaciones: string[] = [];
  let puntos = 0.5;
  const clave = regla.medidas.find((m) => m.clave)!;
  // Equivalencias frecuentes: 1 lb ≈ 454 g; mayonesa en litros.
  const candidatas = halladas.filter((h) => h.unidad === clave.unidad
    || (regla.n === 9 && h.unidad === 'ml')
    || (clave.unidad === 'ml' && h.unidad === 'g' && regla.n === 1));
  const coincide = candidatas.find((h) => Math.abs(h.valor - clave.valor) < 0.001 || (regla.n === 9 && Math.abs(h.valor - 3800) <= 200));
  if (coincide) {
    puntos += 0.3;
    chequeos.push({ campo: 'Presentación', esperado: etiquetaMedida(clave.unidad, clave.valor), encontrado: coincide.texto, ok: true });
  } else if (candidatas.length) {
    observaciones.push(`La medida no coincide: dice ${candidatas[0].texto} y la referencia es de ${etiquetaMedida(clave.unidad, clave.valor)}.`);
    chequeos.push({ campo: 'Presentación', esperado: etiquetaMedida(clave.unidad, clave.valor), encontrado: candidatas[0].texto, ok: false });
  } else {
    observaciones.push(`Falta indicar la medida (${etiquetaMedida(clave.unidad, clave.valor)}).`);
    chequeos.push({ campo: 'Presentación', esperado: etiquetaMedida(clave.unidad, clave.valor), encontrado: 'no indicada', ok: false });
  }
  const otra = regla.medidas.find((m) => !m.clave);
  if (otra) {
    const dichas = halladas.filter((h) => h.unidad === otra.unidad);
    if (dichas.length && !dichas.some((h) => h.valor === otra.valor)) {
      observaciones.push(`La cantidad por empaque no coincide: ${dichas[0].texto} en lugar de ${etiquetaMedida(otra.unidad, otra.valor)}.`);
      puntos -= 0.25;
    }
  }
  const empaque = PALABRAS_EMPAQUE.find((p) => contiene(texto, p) && regla.empaques.includes(p));
  const ajeno = PALABRAS_EMPAQUE.find((p) => contiene(texto, p) && !regla.empaques.includes(p) && p !== 'caja' && p !== 'bolsa');
  if (empaque) {
    puntos += 0.15;
    chequeos.push({ campo: 'Empaque', esperado: regla.empaques[0], encontrado: empaque, ok: true });
  } else if (ajeno) {
    observaciones.push(`El empaque «${ajeno}» no es el de la referencia (${regla.empaques[0]}).`);
    chequeos.push({ campo: 'Empaque', esperado: regla.empaques[0], encontrado: ajeno, ok: false });
  } else {
    puntos += 0.1;
    chequeos.push({ campo: 'Empaque', esperado: regla.empaques[0], encontrado: 'se asume el estándar', ok: true });
  }
  const atributo = regla.atributo?.find((p) => contiene(texto, p) || (p.includes(' ') && texto.includes(p)));
  if (atributo || !regla.atributo) {
    puntos += 0.05;
    if (atributo) chequeos.push({ campo: 'Atributo', esperado: regla.atributo![0], encontrado: atributo, ok: true });
  }
  // El número de reglas de tipo desempata (por ejemplo, tapa para vaso frente a vaso).
  return { n: regla.n, puntos: Math.max(0, Math.min(1, puntos)), especificidad: regla.tipo.length, chequeos, observaciones };
}

export function homologar(original: string): Homologacion {
  const sinPrecio = original.replace(/s\/\.?\s*\d+(?:[.,]\d{1,2})?/ig, ' ').replace(/[;|\t]\s*\d+(?:[.,]\d{1,2})?\s*$/, ' ');
  const marca = MARCAS.find((m) => normalizar(sinPrecio).includes(normalizar(m))) || null;
  const normalizado = normalizar(marca ? normalizar(sinPrecio).replace(normalizar(marca), ' ') : sinPrecio);
  const halladas = medidas(normalizado);
  const candidatos = REGLAS.map((r) => evaluar(r, normalizado, halladas))
    .filter((x) => x !== null)
    .sort((a, b) => b.puntos - a.puntos || b.especificidad - a.especificidad);
  const base = { original, normalizado, marca, precio: precioEnTexto(original) };
  const mejor = candidatos[0];
  if (!mejor) {
    return { ...base, n: null, confianza: 0, resultado: 'no_reconocido', chequeos: [], observaciones: ['No se reconoce como una referencia del catálogo. U3 la revisará para decidir si se agrega.'] };
  }
  const confianza = Math.round(mejor.puntos * 100) / 100;
  const dudoso = candidatos[1] && candidatos[1].puntos === mejor.puntos && candidatos[1].especificidad === mejor.especificidad;
  const observaciones = [...mejor.observaciones];
  if (dudoso) observaciones.push('Hay dos referencias posibles; indica la medida exacta.');
  const resultado = confianza >= 0.85 && !dudoso && mejor.chequeos.every((c) => c.ok) ? 'automatico' : confianza >= 0.5 ? 'revision' : 'no_reconocido';
  return { ...base, n: resultado === 'no_reconocido' ? null : mejor.n, confianza, resultado, chequeos: mejor.chequeos, observaciones };
}

export const nombreEstandar = (n: number) => {
  const sku = SKUS.find((s) => s.n === n);
  const f = FICHAS.find((x) => x.n === n);
  return sku && f ? { nombre: sku.nombre, presentacion: sku.presentacion, sku: f.sku, categoria: sku.categoria } : null;
};

/** Ejemplos por categoría: nombres distintos que terminan en la misma referencia, y uno que debe revisarse. */
export const EJEMPLOS_HOMOLOGACION: Record<'abarrotes' | 'envases', string[]> = {
  abarrotes: [
    'ACEITE VEG. BIDÓN 18LT Sol Andino S/ 118.00',
    'Arroz extra añejo saco x 50 kilos ; 199',
    'azucar rubia sco 50kg',
    'Leche evap. caja 48 latas x 400gr',
    'fideos spaguetti caja 20 x 500 g',
    'Aceite vegetal balde 20 litros',
  ],
  envases: [
    'tapers pp c/tapa 1 lb paq x50',
    'Vasos de cartón 12 onz x 50 und',
    'Bolsas kraft sin asa ciento',
    'tapas p/ vaso 12oz x50',
    'servilletas de papel paq x300',
    'Táper 1 lb con tapa paquete de 100',
  ],
};
