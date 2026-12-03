import { formatearSoles } from '../shared/dinero.ts';

const TZ = 'America/Lima';
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-PE', { timeZone: TZ, ...opts });
const corta = fmt({ day: 'numeric', month: 'short' });
const larga = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const diaSem = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const hora = fmt({ hour: 'numeric', minute: '2-digit' });
const cortaAnio = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const anio = fmt({ year: 'numeric' });
const iso = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

export const DIA = 86400;
export const ahora = () => Math.floor(Date.now() / 1000);

export const soles = (c: number | null | undefined) => (c === null || c === undefined ? '—' : formatearSoles(Math.round(c)));
export const solesCortos = (c: number) => {
  const v = c / 100;
  return v >= 1000 ? `S/ ${(v / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })} mil` : `S/ ${Math.round(v).toLocaleString('es-PE')}`;
};
/** Soles escritos por la persona («118», «118.5») a céntimos; null si no es válido. */
export const aCentimos = (texto: string) => {
  const limpio = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Math.round(Number(limpio) * 100);
};
export const enSoles = (c: number | null | undefined) => (c === null || c === undefined ? '' : (c / 100).toFixed(2));

/** «3 dic»; agrega el año cuando no es el actual para no confundir vencimientos. */
export const fecha = (t: number | null | undefined) => (t ? (anio.format(t * 1000) === anio.format(Date.now()) ? corta : cortaAnio).format(t * 1000).replaceAll('.', '') : '—');
export const fechaLarga = (t: number | null | undefined) => (t ? larga.format(t * 1000) : '—');
export const fechaDia = (t: number | null | undefined) => (t ? diaSem.format(t * 1000).replaceAll('.', '') : '—');
export const fechaHora = (t: number | null | undefined) => (t ? `${fecha(t)}, ${hora.format(t * 1000)}` : '—');
export const diaISO = (t: number) => (Number.isFinite(t) ? iso.format(t * 1000) : '');

export const hace = (t: number | null | undefined, now = ahora()) => {
  if (!t) return 'nunca';
  const s = Math.max(0, now - t);
  if (s < 3600) return `hace ${Math.max(1, Math.round(s / 60))} min`;
  if (s < DIA) return `hace ${Math.round(s / 3600)} h`;
  const d = Math.floor(s / DIA);
  return d === 1 ? 'ayer' : `hace ${d} días`;
};
export const faltan = (t: number | null | undefined, now = ahora()) => {
  if (!t) return '—';
  const s = t - now;
  if (s <= 0) return 'vencido';
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  if (s < 2 * DIA) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / DIA)} días`;
};

export const plural = (n: number, uno: string, varios = `${uno}s`) => `${n} ${n === 1 ? uno : varios}`;
export const pct = (v: number | null | undefined, dec = 0) => (v === null || v === undefined ? '—' : `${v.toLocaleString('es-PE', { maximumFractionDigits: dec })} %`);
export const numero = (id: number) => String(id).padStart(4, '0');
export const estrellas = (decimas: number) => (decimas / 10).toFixed(1);
export const normalizarTexto = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export const CATEGORIAS: Record<string, string> = { abarrotes: 'Abarrotes secos', envases: 'Envases y empaques' };
export const EMPAQUES: Record<string, string> = { balde: 'Balde', saco: 'Saco', caja: 'Caja', galonera: 'Galonera', bolsa: 'Bolsa', paquete: 'Paquete', rollo: 'Rollo' };
