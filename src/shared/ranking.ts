// Orden del comparador (S2-M4): costo total puesto en tu local, luego plazo y luego confirmación más reciente.
// No existe posición pagada. Cambiar este criterio exige aviso con 72 horas.
import { flete } from './entrega.ts';
import type { Condiciones } from './entrega.ts';

export interface OfertaOrdenable extends Condiciones {
  id: string;
  price: number;
  delivery_hours: number;
  confirmed_at: number | null;
  min_qty?: number | null;
  stock?: number | null;
}

export interface Costo {
  cantidad: number;
  subtotal: number;
  flete: number;
  total: number;
  /** Cantidad pedida menor al mínimo de la oferta o del proveedor. */
  bajoMinimo: boolean;
  sinStock: boolean;
}

export function costo(oferta: OfertaOrdenable, cantidad: number): Costo {
  const q = Math.max(1, Math.floor(cantidad));
  const subtotal = oferta.price * q;
  const envio = flete(subtotal, oferta);
  return {
    cantidad: q,
    subtotal,
    flete: envio,
    total: subtotal + envio,
    bajoMinimo: q < (oferta.min_qty || 1) || subtotal < (oferta.min_order || 0),
    sinStock: oferta.stock != null && q > oferta.stock,
  };
}

export function ordenar<T extends OfertaOrdenable>(ofertas: readonly T[], cantidad: number): T[] {
  return [...ofertas].sort((a, b) => {
    const x = costo(a, cantidad);
    const y = costo(b, cantidad);
    return Number(x.sinStock) - Number(y.sinStock)
      || x.total - y.total
      || a.delivery_hours - b.delivery_hours
      || (b.confirmed_at || 0) - (a.confirmed_at || 0)
      || a.id.localeCompare(b.id);
  });
}

export const CRITERIOS_RANKING = [
  'Primero las ofertas con stock para tu cantidad.',
  'Luego el menor costo total puesto en tu local: precio × cantidad más flete.',
  'Si hay empate, el menor plazo de entrega.',
  'Si sigue el empate, la confirmación de precio más reciente.',
  'Nadie puede pagar para subir de posición.',
] as const;
