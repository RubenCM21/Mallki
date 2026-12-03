import { Link } from 'react-router-dom';
import { AlertTriangle, Info, OctagonAlert, ThumbsDown, ThumbsUp, BellRing } from 'lucide-react';
import type { AlertItem } from '../types';
import { api } from '../api';
import { emitir, useAction } from '../ui/hooks';
import { cx } from '../ui/kit';
import { hace } from '../ui/format';

export const NIVELES = {
  critica: { texto: 'Crítica', icono: OctagonAlert, color: 'text-rojo', fondo: 'bg-rojo-suave', borde: 'bg-rojo' },
  alta: { texto: 'Importante', icono: AlertTriangle, color: 'text-ambar', fondo: 'bg-ambar-suave', borde: 'bg-ambar' },
  media: { texto: 'Para revisar', icono: BellRing, color: 'text-azul', fondo: 'bg-azul-suave', borde: 'bg-azul' },
  info: { texto: 'Informativa', icono: Info, color: 'text-piedra', fondo: 'bg-papel', borde: 'bg-linea' },
} as const;

export function Alerta({ a, now, tipo, onNavegar, compacta }: { a: AlertItem; now: number; tipo?: string; onNavegar?: () => void; compacta?: boolean }) {
  const n = NIVELES[a.level];
  const { run } = useAction();
  const leer = () => { if (!a.read) void run(async () => { await api('/account/alerts/read', { key: a.key }); emitir('alertas'); }); };
  const opinar = (useful: boolean) => void run(async () => { await api('/account/alerts/feedback', { key: a.key, useful }); emitir('alertas'); }, 'Gracias. Esto mejora las alertas.');
  return <li className={cx('relative flex gap-3 overflow-hidden rounded-tarjeta bg-blanco p-3 pl-4 shadow-tarjeta', a.read && 'opacity-70')}>
    <span className={cx('absolute inset-y-0 left-0 w-1', n.borde)} aria-hidden />
    <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full', n.fondo, n.color)}><n.icono size={16} aria-label={n.texto} /></span>
    <div className="min-w-0 flex-1">
      <p className="text-[12px] text-piedra"><span className={cx('font-semibold', n.color)}>{n.texto}</span>{tipo ? `, ${tipo}` : ''}{a.at ? `, ${hace(a.at, now)}` : ''}</p>
      <p className="font-semibold leading-snug">{a.title}</p>
      <p className={cx('text-[13px] text-piedra', compacta && 'line-clamp-2')}>{a.detail}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {a.link && <Link className="btn-suave btn-chico" to={a.link} onClick={() => { leer(); onNavegar?.(); }}>Resolver</Link>}
        {!a.read && <button type="button" className="btn-texto btn-chico" onClick={leer}>Marcar leída</button>}
        {!compacta && <span className="ml-auto flex items-center gap-0.5 text-[12px] text-piedra">
          ¿Te sirvió?
          <button type="button" className={cx('rounded p-1.5 hover:bg-papel', a.useful === true && 'text-verde')} onClick={() => opinar(true)} aria-label="Sí me sirvió" aria-pressed={a.useful === true}><ThumbsUp size={14} /></button>
          <button type="button" className={cx('rounded p-1.5 hover:bg-papel', a.useful === false && 'text-rojo')} onClick={() => opinar(false)} aria-label="No me sirvió" aria-pressed={a.useful === false}><ThumbsDown size={14} /></button>
        </span>}
      </div>
    </div>
  </li>;
}
