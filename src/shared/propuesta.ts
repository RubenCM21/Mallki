// Productos fuera del catálogo: el proveedor propone, el equipo crea una sola ficha estándar.

export const EMPAQUES = [
  { id: 'saco', texto: 'Saco' }, { id: 'caja', texto: 'Caja' }, { id: 'balde', texto: 'Balde' },
  { id: 'galonera', texto: 'Galonera o botella' }, { id: 'bolsa', texto: 'Bolsa' },
  { id: 'paquete', texto: 'Paquete' }, { id: 'rollo', texto: 'Rollo' },
] as const;

/** Lo que escribe la persona y cómo se guarda (g, ml, un, m). */
export const MEDIDAS_PROPUESTA = [
  { id: 'kg', texto: 'kg', base: 'g', factor: 1000 }, { id: 'g', texto: 'g', base: 'g', factor: 1 },
  { id: 'l', texto: 'litros', base: 'ml', factor: 1000 }, { id: 'ml', texto: 'ml', base: 'ml', factor: 1 },
  { id: 'un', texto: 'unidades', base: 'un', factor: 1 }, { id: 'm', texto: 'metros', base: 'm', factor: 1 },
] as const;

export function aBase(contenido: number, medida: string): { contenido: number; unidad: string } | null {
  const m = MEDIDAS_PROPUESTA.find((x) => x.id === medida);
  if (!m || !Number.isFinite(contenido) || contenido <= 0 || contenido > 100_000) return null;
  return { contenido: Math.round(contenido * m.factor * 1000) / 1000, unidad: m.base };
}

const VACIAS = new Set(['de', 'del', 'la', 'el', 'con', 'para', 'y', 'en', 'x', 'por']);

const palabras = (texto: string) => [...new Set(texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/(\d)([a-z])/g, '$1 $2').split(/[^a-z0-9]+/).filter((p) => p && !VACIAS.has(p)))];

export interface FichaComparable { name: string; package: string; content: number; unit: string }

/** Misma presentación y un nombre que dice lo mismo: no se crea una segunda ficha. */
export function mismaFicha(a: FichaComparable, b: FichaComparable): boolean {
  if (a.package !== b.package || a.unit !== b.unit || Math.abs(a.content - b.content) > 0.001) return false;
  const [corto, largo] = [palabras(a.name), palabras(b.name)].sort((x, y) => x.length - y.length);
  return corto.length > 0 && corto.every((p) => largo.includes(p)) && (corto.length >= 2 || largo.length === 1);
}

/** ¿El texto de un proveedor menciona esta ficha? Sirve solo como sugerencia para la revisión. */
export function mencionaFicha(texto: string, ficha: { name: string }): boolean {
  const dichas = palabras(texto);
  const propias = palabras(ficha.name);
  return propias.length > 0 && propias.every((p) => dichas.includes(p));
}

export function crearSku(categoria: string, nombre: string, empaque: string, contenido: number, unidad: string, usados: readonly string[]): string {
  const tipo = palabras(nombre).filter((p) => /^[a-z]/.test(p)).slice(0, 2).map((p) => p.slice(0, 3)).join('-') || 'pro';
  const medida = unidad === 'g' && contenido >= 1000 ? `${contenido / 1000}k` : unidad === 'ml' && contenido >= 1000 ? `${contenido / 1000}l` : `${contenido}${unidad}`;
  const base = `${categoria === 'envases' ? 'ENV' : 'ABA'}-${tipo}-${empaque.slice(0, 3)}${medida.replace('.', '')}`.toUpperCase();
  let sku = base;
  for (let i = 2; usados.includes(sku); i++) sku = `${base}-${i}`;
  return sku;
}
