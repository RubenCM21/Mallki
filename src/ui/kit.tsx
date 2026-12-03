import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Info, Minus, OctagonAlert, Plus, Star, X, CircleCheck } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------- Estructura
export function PageHeader({ titulo, bajada, acciones, children }: { titulo: ReactNode; bajada?: ReactNode; acciones?: ReactNode; children?: ReactNode }) {
  return <header className="mb-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 max-w-2xl">
        <h1>{titulo}</h1>
        {bajada && <p className="mt-1.5 text-piedra">{bajada}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
    {children}
  </header>;
}

export function Card({ children, className = '', id, as: Tag = 'section' }: { children: ReactNode; className?: string; id?: string; as?: 'section' | 'div' | 'article' }) {
  return <Tag id={id} className={cx('tarjeta p-4 sm:p-5', className)}>{children}</Tag>;
}

export function Seccion({ titulo, nota, accion, children, className = '', id }: { titulo: ReactNode; nota?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cx('mt-8 scroll-mt-24', className)}>
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2>{titulo}</h2>
        {nota && <p className="mt-0.5 text-[13px] text-piedra">{nota}</p>}
      </div>
      {accion}
    </div>
    {children}
  </section>;
}

// ---------------------------------------------------------------- Estados
export type Tono = 'verde' | 'ambar' | 'rojo' | 'azul' | 'gris' | 'mallki' | 'maiz';
const TONO: Record<Tono, string> = {
  verde: 'bg-verde-suave text-verde', ambar: 'bg-ambar-suave text-ambar', rojo: 'bg-rojo-suave text-rojo', azul: 'bg-azul-suave text-azul',
  gris: 'bg-papel text-piedra ring-1 ring-inset ring-linea', mallki: 'bg-mallki-50 text-mallki-700', maiz: 'bg-maiz-100 text-maiz-800',
};

export function Badge({ children, tono = 'gris', icono, className = '' }: { children: ReactNode; tono?: Tono; icono?: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold leading-[18px]', TONO[tono], className)}>{icono}{children}</span>;
}

export function Nota({ tono = 'azul', titulo, children, accion, className = '' }: { tono?: 'azul' | 'verde' | 'ambar' | 'rojo' | 'maiz'; titulo?: ReactNode; children?: ReactNode; accion?: ReactNode; className?: string }) {
  const Icono = tono === 'rojo' ? OctagonAlert : tono === 'ambar' ? AlertTriangle : tono === 'verde' ? CircleCheck : Info;
  const color = { azul: 'bg-azul-suave text-azul', verde: 'bg-verde-suave text-verde', ambar: 'bg-ambar-suave text-ambar', rojo: 'bg-rojo-suave text-rojo', maiz: 'bg-maiz-50 text-maiz-800' }[tono];
  return <div className={cx('flex gap-3 rounded-tarjeta p-3.5', color, className)} role={tono === 'rojo' ? 'alert' : undefined}>
    <Icono size={18} className="mt-0.5 shrink-0" aria-hidden />
    <div className="min-w-0 flex-1 text-[13.5px] text-tinta">
      {titulo && <p className="font-semibold">{titulo}</p>}
      {children}
    </div>
    {accion && <div className="shrink-0 self-center">{accion}</div>}
  </div>;
}

export function Vacio({ icono, titulo, children, accion }: { icono?: ReactNode; titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return <div className="tarjeta flex flex-col items-center px-6 py-10 text-center">
    {icono && <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-mallki-50 text-mallki-600">{icono}</div>}
    <h3>{titulo}</h3>
    {children && <p className="mt-1 max-w-sm text-piedra">{children}</p>}
    {accion && <div className="mt-4">{accion}</div>}
  </div>;
}

/** Botón para seguir viendo una lista larga sin mostrarla entera de golpe. */
export function Mas({ quedan, onClick }: { quedan: number; onClick: () => void }) {
  if (quedan <= 0) return null;
  return <div className="mt-3 flex justify-center"><button type="button" className="btn-secundario" onClick={onClick}>Ver más (quedan {quedan})</button></div>;
}

export function Cargando({ error, filas = 3 }: { error?: string; filas?: number }) {
  if (error) return <Nota tono="rojo" titulo="No se pudo cargar">{error}</Nota>;
  return <div role="status" aria-label="Cargando" className="space-y-3">
    <div className="esqueleto h-7 w-48" />
    {Array.from({ length: filas }, (_, i) => <div key={i} className="esqueleto h-20 w-full" />)}
  </div>;
}

// ---------------------------------------------------------------- Cifras
export function Stat({ label, valor, nota, tono, icono, to }: { label: string; valor: ReactNode; nota?: ReactNode; tono?: 'verde' | 'ambar' | 'rojo'; icono?: ReactNode; to?: string }) {
  const cuerpo = <>
    <div className="flex items-start justify-between gap-2">
      <p className="text-[13px] font-medium text-piedra">{label}</p>
      {icono && <span className="text-mallki-400">{icono}</span>}
    </div>
    <p className={cx('precio mt-1 text-[24px] leading-tight', tono === 'rojo' && 'text-rojo', tono === 'ambar' && 'text-ambar', tono === 'verde' && 'text-verde')}>{valor}</p>
    {nota && <p className="mt-0.5 text-[12.5px] text-piedra">{nota}</p>}
  </>;
  return to ? <Link to={to} className="tarjeta block p-4 transition-shadow hover:shadow-alzada">{cuerpo}</Link> : <div className="tarjeta p-4">{cuerpo}</div>;
}

export function Meter({ value, max = 100, tono = 'mallki', label }: { value: number; max?: number; tono?: 'mallki' | 'verde' | 'ambar' | 'rojo' | 'maiz'; label: string }) {
  const p = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const color = { mallki: 'bg-mallki-500', verde: 'bg-verde', ambar: 'bg-ambar', rojo: 'bg-rojo', maiz: 'bg-maiz-500' }[tono];
  return <div className="h-2 w-full overflow-hidden rounded-full bg-papel ring-1 ring-inset ring-linea" role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
    <div className={cx('h-full rounded-full transition-[width] duration-700', color)} style={{ width: `${p}%` }} />
  </div>;
}

export function Anillo({ value, size = 112, label, nota }: { value: number; size?: number; label: string; nota?: string }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => setV(value), 80); return () => window.clearTimeout(t); }, [value]);
  const color = value >= 75 ? '#15803D' : value >= 55 ? '#B45309' : '#B91C1C';
  return <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value} de 100`}>
    <svg viewBox="0 0 112 112" width={size} height={size} className="-rotate-90">
      <circle cx="56" cy="56" r={r} fill="none" stroke="#E5EAE6" strokeWidth="10" />
      <circle cx="56" cy="56" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c}
        strokeDashoffset={c - (c * Math.max(0, Math.min(100, v))) / 100} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.7,.2,1)' }} />
    </svg>
    <div className="absolute text-center">
      <p className="precio text-[28px] leading-none">{value}</p>
      {nota && <p className="text-[11.5px] text-piedra">{nota}</p>}
    </div>
  </div>;
}

export function Estrellas({ value, size = 14 }: { value: number; size?: number }) {
  return <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} de 5 estrellas`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(value) ? 'fill-maiz-500 text-maiz-500' : 'fill-linea text-linea'} aria-hidden />)}
  </span>;
}

// ---------------------------------------------------------------- Controles
export function Field({ label, hint, error, children, className = '' }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}>
    <span className="mb-1 block text-[13px] font-semibold">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[12px] text-piedra">{hint}</span>}
    {error && <span className="mt-1 block text-[12px] font-semibold text-rojo">{error}</span>}
  </label>;
}

export function Tabs<T extends string>({ value, onChange, items, className = '' }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode; count?: number }[]; className?: string }) {
  return <div role="tablist" className={cx('sin-barra mb-4 flex gap-1 overflow-x-auto border-b border-linea', className)}>
    {items.map((t) => <button key={t.id} role="tab" type="button" aria-selected={value === t.id} onClick={() => onChange(t.id)}
      className={cx('-mb-px flex min-h-[42px] shrink-0 items-center gap-1.5 border-b-2 px-3 text-[13.5px] font-semibold transition-colors',
        value === t.id ? 'border-mallki-600 text-mallki-700' : 'border-transparent text-piedra hover:text-tinta')}>
      {t.label}
      {!!t.count && <span className={cx('rounded-full px-1.5 text-[11.5px] leading-[18px]', value === t.id ? 'bg-mallki-600 text-blanco' : 'bg-linea text-tinta')}>{t.count}</span>}
    </button>)}
  </div>;
}

export function Chips<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[]; label: string }) {
  return <div role="group" aria-label={label} className="sin-barra flex gap-1.5 overflow-x-auto py-0.5">
    {items.map((i) => <button key={i.id} type="button" aria-pressed={value === i.id} onClick={() => onChange(i.id)}
      className={cx('min-h-[34px] shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
        value === i.id ? 'bg-mallki-600 text-blanco' : 'bg-blanco text-piedra shadow-tarjeta hover:text-tinta')}>{i.label}</button>)}
  </div>;
}

export function Stepper({ value, onChange, min = 0, max = 99, label, disabled }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; disabled?: boolean }) {
  return <div className="inline-flex items-center rounded-control border border-linea bg-blanco" role="group" aria-label={label}>
    <button type="button" className="grid h-9 w-9 place-items-center rounded-l-control text-mallki-700 hover:bg-mallki-50 disabled:opacity-35" onClick={() => onChange(Math.max(min, value - 1))} disabled={disabled || value <= min} aria-label={`Quitar uno: ${label}`}><Minus size={15} /></button>
    <input className="cifra h-9 w-10 border-x border-linea text-center font-semibold focus:outline-none" inputMode="numeric" value={value} disabled={disabled} aria-label={label}
      onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); onChange(Math.max(min, Math.min(max, n))); }} />
    <button type="button" className="grid h-9 w-9 place-items-center rounded-r-control text-mallki-700 hover:bg-mallki-50 disabled:opacity-35" onClick={() => onChange(Math.min(max, value + 1))} disabled={disabled || value >= max} aria-label={`Agregar uno: ${label}`}><Plus size={15} /></button>
  </div>;
}

// ---------------------------------------------------------------- Ventanas
function useEscape(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previo = document.activeElement as HTMLElement | null;
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !ref.current) return;
      const focos = [...ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')];
      if (!focos.length) return;
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', f);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', f); document.body.style.overflow = ''; previo?.focus?.(); };
  }, [open]);
  return ref;
}

export function Drawer({ open, onClose, titulo, children, pie, ancho = 'max-w-md' }: { open: boolean; onClose: () => void; titulo: ReactNode; children: ReactNode; pie?: ReactNode; ancho?: string }) {
  const ref = useEscape(open, onClose);
  const id = useId();
  if (!open) return null;
  return createPortal(<div className="fixed inset-0 z-50">
    <div className="absolute inset-0 animate-aparece bg-mallki-950/45" onClick={onClose} aria-hidden />
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
      className={cx('absolute inset-y-0 right-0 flex w-full animate-desliza flex-col bg-papel shadow-flotante outline-none', ancho)}>
      <div className="flex items-center justify-between gap-3 border-b border-linea bg-blanco px-4 py-3">
        <h2 id={id} className="min-w-0 truncate text-[17px]">{titulo}</h2>
        <button type="button" className="rounded-control p-2 text-piedra hover:bg-papel" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
      {pie && <div className="border-t border-linea bg-blanco p-4">{pie}</div>}
    </div>
  </div>, document.body);
}

export function Modal({ open, onClose, titulo, children, pie, ancho = 'max-w-lg' }: { open: boolean; onClose: () => void; titulo: ReactNode; children: ReactNode; pie?: ReactNode; ancho?: string }) {
  const ref = useEscape(open, onClose);
  const id = useId();
  if (!open) return null;
  return createPortal(<div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
    <div className="absolute inset-0 animate-aparece bg-mallki-950/45" onClick={onClose} aria-hidden />
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
      className={cx('relative flex max-h-[92vh] w-full animate-sube flex-col overflow-hidden rounded-t-[20px] bg-blanco shadow-flotante outline-none sm:animate-entra sm:rounded-[18px]', ancho)}>
      <div className="flex items-center justify-between gap-3 border-b border-linea px-5 py-3.5">
        <h2 id={id} className="min-w-0 text-[17px]">{titulo}</h2>
        <button type="button" className="rounded-control p-2 text-piedra hover:bg-papel" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
      </div>
      <div className="overflow-y-auto px-5 py-4">{children}</div>
      {pie && <div className="flex flex-wrap justify-end gap-2 border-t border-linea px-5 py-3.5">{pie}</div>}
    </div>
  </div>, document.body);
}

// ---------------------------------------------------------------- Líneas de tiempo
export interface Hito { titulo: string; detalle?: ReactNode; estado: 'hecho' | 'actual' | 'pendiente' | 'mal' }
export function Linea({ hitos, horizontal }: { hitos: Hito[]; horizontal?: boolean }) {
  if (horizontal) {
    return <ol className="sin-barra flex overflow-x-auto pb-1">
      {hitos.map((h, i) => <li key={h.titulo} className="relative min-w-[56px] flex-1 pr-1 sm:min-w-[82px] sm:pr-2">
        {i < hitos.length - 1 && <span className={cx('absolute left-6 right-0 top-[11px] h-[3px] rounded-full', h.estado === 'hecho' ? 'bg-mallki-500' : 'bg-linea')} aria-hidden />}
        <Punto estado={h.estado} />
        <p className={cx('mt-1.5 text-[10.5px] font-semibold leading-tight sm:text-[12.5px]', h.estado === 'pendiente' && 'text-piedra')}>{h.titulo}</p>
        {h.detalle && <p className="text-[10.5px] leading-tight text-piedra sm:text-[12px]">{h.detalle}</p>}
      </li>)}
    </ol>;
  }
  return <ol>
    {hitos.map((h, i) => <li key={`${h.titulo}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
      {i < hitos.length - 1 && <span className={cx('absolute bottom-0 left-[11px] top-6 w-[2px]', h.estado === 'hecho' ? 'bg-mallki-300' : 'bg-linea')} aria-hidden />}
      <Punto estado={h.estado} />
      <div className="min-w-0">
        <p className={cx('font-semibold leading-6', h.estado === 'pendiente' && 'text-piedra')}>{h.titulo}</p>
        {h.detalle && <div className="text-[13px] text-piedra">{h.detalle}</div>}
      </div>
    </li>)}
  </ol>;
}
function Punto({ estado }: { estado: Hito['estado'] }) {
  return <span className={cx('relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full',
    estado === 'hecho' && 'bg-mallki-600 text-blanco', estado === 'actual' && 'bg-blanco ring-[3px] ring-inset ring-mallki-600',
    estado === 'pendiente' && 'bg-blanco ring-2 ring-inset ring-linea', estado === 'mal' && 'bg-rojo text-blanco')}>
    {estado === 'hecho' && <Check size={14} aria-label="Completado" />}
    {estado === 'actual' && <span className="h-2 w-2 rounded-full bg-mallki-600" aria-label="En curso" />}
    {estado === 'mal' && <X size={14} aria-label="Con problema" />}
  </span>;
}

export function Dato({ k, children }: { k: ReactNode; children: ReactNode }) {
  return <div className="flex items-baseline justify-between gap-4 border-b border-linea/70 py-2 last:border-0">
    <dt className="shrink-0 text-[13px] text-piedra">{k}</dt>
    <dd className="min-w-0 text-right text-[13.5px] font-medium">{children}</dd>
  </div>;
}

/** Imprime solo un bloque (hoja de despacho, comprobante de pedido). */
export function imprimirSolo(el: Element | null | undefined) {
  if (!el) return;
  const quitar = () => { el.classList.remove('solo-impresion'); document.body.classList.remove('imprimiendo'); window.removeEventListener('afterprint', quitar); };
  el.classList.add('solo-impresion');
  document.body.classList.add('imprimiendo');
  window.addEventListener('afterprint', quitar);
  window.print();
}
