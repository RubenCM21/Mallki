// Flete, pedido mínimo y fecha prevista de entrega. El servidor y la pantalla usan lo mismo.

export interface Condiciones {
  delivery_days?: string | null;
  window_text?: string | null;
  cutoff_hour?: number | null;
  freight?: number | null;
  free_from?: number | null;
  min_order?: number | null;
  delivery_mode?: string | null;
}

export const DIA = 86400;
/** Lima está en UTC−5 todo el año. */
export const LIMA = -5 * 3600;

export const MODOS_ENTREGA: Record<string, string> = {
  reparto_propio: 'Reparto propio del proveedor',
  courier: 'Envío por transportista contratado por el proveedor',
  recojo: 'Recojo en el local del proveedor',
};

export function flete(subtotal: number, c: Condiciones): number {
  if (c.delivery_mode === 'recojo') return 0;
  if (c.free_from != null && subtotal >= c.free_from) return 0;
  return c.freight || 0;
}

export function faltaParaEnvioGratis(subtotal: number, c: Condiciones): number | null {
  if (c.delivery_mode === 'recojo' || !c.freight || c.free_from == null) return null;
  return Math.max(0, c.free_from - subtotal);
}

export function faltaParaMinimo(subtotal: number, c: Condiciones): number {
  return Math.max(0, (c.min_order || 0) - subtotal);
}

/** Día de la semana ISO (lunes = 1) de un número de día desde 1970-01-01. */
export function diaSemana(numero: number): number {
  return ((numero + 3) % 7) + 1;
}

/**
 * Fecha prevista (fin de la ventana, 18:00 de Lima): si el pedido entra después de la hora de corte,
 * cuenta desde el día siguiente, y solo cae en un día en que el proveedor reparte.
 */
export function fechaPrevista(ahora: number, horas: number, c: Condiciones): number {
  const local = ahora + LIMA;
  const hoy = Math.floor(local / DIA);
  const hora = Math.floor((local - hoy * DIA) / 3600);
  const inicio = hora >= (c.cutoff_hour ?? 17) ? hoy + 1 : hoy;
  const dias = c.delivery_days || '123456';
  let destino = inicio + Math.max(1, Math.ceil(horas / 24));
  for (let i = 0; i < 14 && !dias.includes(String(diaSemana(destino))); i += 1) destino += 1;
  return destino * DIA + 18 * 3600 - LIMA;
}

const NOMBRES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function diasDeReparto(dias: string | null | undefined): string {
  const lista = (dias || '123456').split('').map(Number).filter((n) => n >= 1 && n <= 7);
  if (lista.length === 7) return 'todos los días';
  const seguidos = lista.every((n, i) => i === 0 || n === lista[i - 1] + 1);
  if (seguidos && lista.length > 2) return `de ${NOMBRES[lista[0] - 1]} a ${NOMBRES[lista[lista.length - 1] - 1]}`;
  return lista.map((n) => NOMBRES[n - 1]).join(', ');
}
