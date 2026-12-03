// Piezas que comparten las pantallas de los fundadores: quién responde, en qué sistema y en qué zona está cada cosa.
import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CircleCheck, CircleDashed, Lock, OctagonAlert, Radio } from 'lucide-react';
import type { Zona } from './types';
import { emitir, useAction, useLoad, usePulso, useSesion } from '../ui/hooks';
import { Badge, Field, Modal, Nota, cx, type Tono } from '../ui/kit';
import { FUNDADORES } from '../shared/gobierno.ts';

/** Color propio de cada fundador, el mismo en todas las pantallas. */
export const COLOR_FUNDADOR: Record<number, string> = { 1: '#1F5F3F', 2: '#2E6FB7', 3: '#7A5210', 4: '#4B5C66', 5: '#8A2F45' };
export const nombreFundador = (n: number) => FUNDADORES[n - 1]?.corto.replace(' · ', ', ') ?? `Fundador ${n}`;

const lista = (v: string[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} y ${v[v.length - 1]}`);

export function Avatar({ n, size = 28, title }: { n: number; size?: number; title?: string }) {
  return <span className="inline-grid shrink-0 place-items-center rounded-full font-titulo font-bold text-blanco ring-2 ring-blanco"
    style={{ width: size, height: size, background: COLOR_FUNDADOR[n] ?? '#4B5C66', fontSize: size * 0.42 }}
    title={title ?? `Fundador ${n}: ${nombreFundador(n)}`} aria-label={`Fundador ${n}`}>F{n}</span>;
}

export const ESTADOS: Record<string, [string, Tono]> = {
  pendiente: ['Solicitud nueva', 'azul'], en_revision: ['En revisión', 'ambar'], activo: ['Activo', 'verde'],
  suspendido: ['Suspendido', 'rojo'], rechazado: ['Rechazado', 'gris'],
};

export const SISTEMAS: Record<string, { nombre: string; que: string; ruta: string }> = {
  S1: { nombre: 'Operación', que: 'Las unidades que atienden a cocinas, proveedores y mercado.', ruta: '/gestion/proveedores' },
  S2: { nombre: 'Coordinación', que: 'Evita que las unidades se estorben entre sí.', ruta: '/gestion/coordinacion' },
  S3: { nombre: 'Control y recursos', que: 'Mide, reparte recursos e interviene por excepción.', ruta: '/gestion/indicadores' },
  'S3*': { nombre: 'Auditoría', que: 'Comprueba en terreno lo que reportan los demás.', ruta: '/gestion/sondeos' },
  S4: { nombre: 'Entorno y futuro', que: 'Mira afuera y adelante, y propone cambios.', ruta: '/gestion/entorno' },
  S5: { nombre: 'Identidad', que: 'Decide quién es Mallki y qué no hará nunca.', ruta: '/gestion/identidad' },
};

export function Sistema({ s, claro }: { s: string; claro?: boolean }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold', claro ? 'bg-blanco/15 text-blanco' : 'bg-mallki-900 text-blanco')}>{s}</span>;
}

/** Encabezado que deja claro a qué sistema pertenece la pantalla y qué fundadores responden. */
export function Cabecera({ sistema, titulo, bajada, fundadores = [], acciones }: { sistema: string; titulo: string; bajada: ReactNode; fundadores?: number[]; acciones?: ReactNode }) {
  return <header className="mb-5">
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <Link to={SISTEMAS[sistema]?.ruta ?? '/gestion'} className="inline-flex items-center gap-1.5">
        <Sistema s={sistema} /><span className="text-[13px] font-semibold text-piedra">{SISTEMAS[sistema]?.nombre}</span>
      </Link>
      {fundadores.length > 0 && <span className="flex items-center gap-1.5 text-[13px] text-piedra">
        <span aria-hidden>|</span> A cargo de <span className="flex -space-x-1">{fundadores.map((n) => <Avatar key={n} n={n} size={24} />)}</span>
        <span className="hidden sm:inline">{fundadores.length === 1 ? nombreFundador(fundadores[0]!) : lista(fundadores.map((n) => FUNDADORES[n - 1]?.corto.split(' · ').pop() ?? `F${n}`))}</span>
      </span>}
    </div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 max-w-2xl"><h1>{titulo}</h1><p className="mt-1.5 text-piedra">{bajada}</p></div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  </header>;
}

export const ZONAS: Record<Zona, { label: string; tono: Tono; icono: typeof CircleCheck; barra: string; ayuda: string }> = {
  meta: { label: 'En meta', tono: 'verde', icono: CircleCheck, barra: 'bg-verde', ayuda: 'Cumple la meta.' },
  alerta: { label: 'En alerta', tono: 'ambar', icono: AlertTriangle, barra: 'bg-ambar', ayuda: 'No llega a la meta; vigilar.' },
  accion: { label: 'Requiere acción', tono: 'rojo', icono: OctagonAlert, barra: 'bg-rojo', ayuda: 'Fuera de rango; actuar ya.' },
  amenaza: { label: 'Amenaza', tono: 'rojo', icono: Radio, barra: 'bg-mallki-950', ayuda: 'Hay una señal algedónica abierta que lo pone en riesgo.' },
  sin_datos: { label: 'Sin datos', tono: 'gris', icono: CircleDashed, barra: 'bg-linea', ayuda: 'Todavía no hay datos para medirlo.' },
};

export function ZonaBadge({ zona }: { zona: Zona | null }) {
  const z = ZONAS[zona ?? 'sin_datos'];
  const Icono = z.icono;
  if (zona === 'amenaza') return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-mallki-950 px-2 py-0.5 text-[12px] font-semibold leading-[18px] text-blanco"><Icono size={11} aria-hidden />{z.label}</span>;
  return <Badge tono={z.tono} icono={<Icono size={11} aria-hidden />}>{z.label}</Badge>;
}

/** Lectura de una ruta de gestión que se refresca sola y después de cada acción. */
export function useGestion<T>(path: string) {
  const pulso = usePulso(30);
  const [v, setV] = useState(0);
  const carga = useLoad<T>(path, `${pulso}-${v}`);
  const hecho = useCallback(() => { setV((x) => x + 1); emitir('alertas'); }, []);
  return { ...carga, hecho };
}

export function useFundador() {
  const { account } = useSesion();
  return account?.founder_no ?? null;
}

/** Aviso cuando una acción está reservada a ciertos fundadores. */
export function Reservado({ solo, children }: { solo: number[]; children: ReactNode }) {
  const yo = useFundador();
  if (yo && solo.includes(yo)) return <>{children}</>;
  return <p className="flex items-center gap-2 rounded-control bg-papel px-3 py-2 text-[13px] text-piedra">
    <Lock size={14} aria-hidden />Esta acción la hace {solo.length === 5 ? 'alguien con cuenta de fundador' : solo.length === 1 ? `el Fundador ${solo[0]}` : `uno de los Fundadores ${solo.slice(0, -1).join(', ')} o ${solo[solo.length - 1]}`}.
  </p>;
}

export interface CampoExtra { name: string; label: string; type?: 'text' | 'number' | 'select'; options?: { value: string; label: string }[]; defaultValue?: string; hint?: string }

/** Ventana para las acciones que exigen dejar escrito el motivo. */
export function ModalMotivo({ open, onClose, titulo, descripcion, etiqueta = 'Motivo', min = 5, boton, peligro, campos = [], onConfirm, ok }: {
  open: boolean; onClose: () => void; titulo: string; descripcion?: ReactNode; etiqueta?: string; min?: number; boton: string; peligro?: boolean;
  campos?: CampoExtra[]; onConfirm: (texto: string, extra: Record<string, string>) => Promise<unknown>; ok?: string;
}) {
  const { busy, run } = useAction();
  if (!open) return null;
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const extra = Object.fromEntries(campos.map((c) => [c.name, String(datos.get(c.name) ?? '')]));
    void run(async () => { await onConfirm(String(datos.get('texto') ?? '').trim(), extra); onClose(); }, ok);
  };
  return <Modal open onClose={onClose} titulo={titulo}>
    <form onSubmit={enviar} className="space-y-3">
      {descripcion && <div className="text-[13.5px] text-piedra">{descripcion}</div>}
      {campos.map((c) => <Field key={c.name} label={c.label} hint={c.hint}>
        {c.type === 'select' ? <select name={c.name} className="control" defaultValue={c.defaultValue}>{c.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          : <input name={c.name} className="control" inputMode={c.type === 'number' ? 'decimal' : undefined} defaultValue={c.defaultValue} required />}
      </Field>)}
      <Field label={etiqueta} hint={`Mínimo ${min} caracteres. Queda registrado con tu nombre.`}>
        <textarea name="texto" className="control" rows={3} minLength={min} maxLength={400} required />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secundario" onClick={onClose}>Cancelar</button>
        <button type="submit" className={peligro ? 'btn-peligro' : 'btn-primario'} disabled={busy}>{boton}</button>
      </div>
    </form>
  </Modal>;
}

export function SinPermiso() {
  return <Nota tono="ambar" titulo="Entra con una cuenta de fundador">Esta sección es del equipo de Mallki.</Nota>;
}
