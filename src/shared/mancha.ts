// Compra en mancha: varias cocinas juntan pedidos, los proveedores envían ofertas selladas por tramos
// y nadie paga por encima de su precio tope. Gana el menor precio puesto en cocina.

export interface Tramo { min: number; price: number }

export interface Puja {
  id: string;
  supplier_id: string;
  tiers: Tramo[];
  capacity: number;
  delivery_hours: number;
  created_at: number;
}

export interface Demanda {
  buyer_id: string;
  quantity: number;
  ceiling: number | null;
  confirmed_at: number | null;
}

export interface Evaluacion {
  puja: Puja;
  precio: number;
  unidades: number;
  participantes: string[];
  fueraPorTope: string[];
  fueraPorCupo: string[];
}

export function precioPorVolumen(tiers: readonly Tramo[], unidades: number): number | null {
  const orden = [...tiers].sort((a, b) => a.min - b.min);
  let precio: number | null = null;
  for (const t of orden) if (unidades >= t.min) precio = t.price;
  return precio;
}

export function validarTramos(tiers: unknown): Tramo[] | null {
  if (!Array.isArray(tiers) || tiers.length < 1 || tiers.length > 3) return null;
  const limpio = tiers.map((t) => ({ min: Number((t as Tramo).min), price: Number((t as Tramo).price) }));
  const ok = limpio.every((t, i) => Number.isSafeInteger(t.min) && t.min >= 1 && Number.isSafeInteger(t.price) && t.price > 0
    && (i === 0 || (t.min > limpio[i - 1].min && t.price <= limpio[i - 1].price)));
  return ok ? limpio : null;
}

/** Evalúa una puja con las cocinas confirmadas: quita a quien tiene un tope menor y respeta la capacidad. */
export function evaluar(puja: Puja, demandas: readonly Demanda[]): Evaluacion | null {
  const confirmadas = demandas.filter((d) => d.confirmed_at).sort((a, b) => (a.confirmed_at! - b.confirmed_at!) || a.buyer_id.localeCompare(b.buyer_id));
  let activos = confirmadas;
  const fueraPorTope: string[] = [];
  for (;;) {
    const dentro: Demanda[] = [];
    let unidades = 0;
    for (const d of activos) {
      if (unidades + d.quantity > puja.capacity) continue;
      dentro.push(d);
      unidades += d.quantity;
    }
    const precio = precioPorVolumen(puja.tiers, unidades);
    if (precio === null) return null;
    const caros = dentro.filter((d) => d.ceiling !== null && precio > d.ceiling);
    if (!caros.length) {
      const nombres = new Set(dentro.map((d) => d.buyer_id));
      return {
        puja, precio, unidades,
        participantes: [...nombres],
        fueraPorTope,
        fueraPorCupo: activos.filter((d) => !nombres.has(d.buyer_id)).map((d) => d.buyer_id),
      };
    }
    // Sale primero la cocina con el tope más bajo y se vuelve a calcular el tramo.
    const sale = [...caros].sort((a, b) => a.ceiling! - b.ceiling!)[0];
    fueraPorTope.push(sale.buyer_id);
    activos = activos.filter((d) => d !== sale);
    if (!activos.length) return null;
  }
}

/** Orden de adjudicación: menor precio puesto en cocina, menor plazo y oferta más reciente. */
export function adjudicar(pujas: readonly Puja[], demandas: readonly Demanda[]): Evaluacion[] {
  return pujas.map((p) => evaluar(p, demandas)).filter((x): x is Evaluacion => x !== null)
    .sort((a, b) => a.precio - b.precio
      || a.puja.delivery_hours - b.puja.delivery_hours
      || b.puja.created_at - a.puja.created_at);
}
