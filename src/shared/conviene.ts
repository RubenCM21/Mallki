// «¿Te conviene?»: compara honestamente lo que pagas hoy con lo mejor que hay en Mallki.
import { costo, ordenar } from './ranking.ts';
import type { OfertaOrdenable } from './ranking.ts';

export interface Habitual {
  price: number;
  freight: number;
  delivery_hours: number;
  monthly_qty: number;
  fails: number;
}

export type Veredicto = 'ahorra' | 'quedate' | 'respaldo' | 'sin_oferta';

export interface Resultado<T> {
  veredicto: Veredicto;
  titulo: string;
  detalle: string;
  /** Ahorro al mes en céntimos (negativo si Mallki sale más caro). */
  ahorroMensual: number;
  habitualMensual: number;
  mallkiMensual: number | null;
  mejor: T | null;
}

const soles = (c: number) => `S/ ${(c / 100).toFixed(2)}`;

export function conviene<T extends OfertaOrdenable>(habitual: Habitual, ofertas: readonly T[]): Resultado<T> {
  const q = Math.max(1, habitual.monthly_qty);
  const habitualMensual = habitual.price * q + habitual.freight;
  const posibles = ordenar(ofertas, q).filter((o) => {
    const c = costo(o, q);
    return !c.sinStock && !c.bajoMinimo;
  });
  const mejor = posibles[0] || null;
  if (!mejor) {
    return { veredicto: 'sin_oferta', titulo: 'Aún no hay oferta vigente para tu cantidad', detalle: 'Quédate con tu proveedor. Te avisaremos cuando aparezca una oferta que cumpla.', ahorroMensual: 0, habitualMensual, mallkiMensual: null, mejor: null };
  }
  const mallkiMensual = costo(mejor, q).total;
  const ahorroMensual = habitualMensual - mallkiMensual;
  const margen = Math.max(200, Math.round(habitualMensual / 100));
  const masRapido = mejor.delivery_hours < habitual.delivery_hours;
  const base = { ahorroMensual, habitualMensual, mallkiMensual, mejor };
  if (ahorroMensual > margen) {
    return { ...base, veredicto: 'ahorra', titulo: `Puedes ahorrar ${soles(ahorroMensual)} en esta compra`, detalle: `Con flete incluido pagarías ${soles(mallkiMensual)} en lugar de ${soles(habitualMensual)}${masRapido ? ' y llegaría antes' : ''}.` };
  }
  if (habitual.fails) {
    return { ...base, veredicto: 'respaldo', titulo: 'Busca un respaldo, sin dejar a tu casero', detalle: `Tu proveedor te ha fallado. Guarda esta alternativa (${soles(mallkiMensual)} con flete) para cuando no te cumpla.` };
  }
  return { ...base, veredicto: 'quedate', titulo: 'Quédate con tu proveedor', detalle: ahorroMensual >= 0 ? `La diferencia es de solo ${soles(ahorroMensual)}: no vale la pena cambiar.` : `Hoy pagas ${soles(-ahorroMensual)} menos que la mejor oferta de Mallki.` };
}
