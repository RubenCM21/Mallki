import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from './kit';

export const COLOR_SERIE = { observado: '#12804A', pronostico: '#B57A12', otro: '#2E6FB7' };

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(560);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setAncho(Math.max(240, e.contentRect.width)));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, ancho] as const;
}

export interface SerieLinea { nombre: string; color: string; punteada?: boolean; valores: (number | null)[] }

/** Líneas en un solo eje, con banda opcional, guía al pasar el cursor y vista de tabla. */
/** Siguiente paso «redondo» (1, 2, 2.5, 5 × 10ⁿ) para las marcas del eje. */
function pasoRedondo(v: number) {
  const base = 10 ** Math.floor(Math.log10(v || 1));
  return ([1, 2, 2.5, 5, 10].find((m) => m * base >= v) ?? 10) * base;
}

export function LineChart({ etiquetas, series, banda, formato, alto = 220, titulo, tabla = true }: {
  etiquetas: string[]; series: SerieLinea[]; banda?: { nombre: string; bajo: (number | null)[]; alto: (number | null)[] };
  formato: (v: number) => string; alto?: number; titulo: string; tabla?: boolean;
}) {
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [i, setI] = useState<number | null>(null);
  const [verTabla, setVerTabla] = useState(false);
  const todos = [...series.flatMap((s) => s.valores), ...(banda ? [...banda.bajo, ...banda.alto] : [])].filter((v): v is number => v !== null);
  if (!todos.length || etiquetas.length < 2) return <p className="text-[13px] text-piedra">Todavía no hay datos suficientes para el gráfico.</p>;
  let min = Math.min(...todos);
  let max = Math.max(...todos);
  const margen = (max - min || Math.abs(max) * 0.05 || 1) * 0.12;
  const paso = pasoRedondo((max - min + 2 * margen) / 3);
  min = Math.floor((min - margen) / paso) * paso;
  max = Math.ceil((max + margen) / paso) * paso;
  const iz = 62;
  const der = 12;
  const ar = 10;
  const ab = 24;
  const w = ancho - iz - der;
  const h = alto - ar - ab;
  const X = (k: number) => iz + (w * k) / (etiquetas.length - 1);
  const Y = (v: number) => ar + h - ((v - min) / (max - min)) * h;
  const camino = (valores: (number | null)[]) => {
    let d = '';
    let abierto = false;
    valores.forEach((v, k) => {
      if (v === null) { abierto = false; return; }
      d += `${abierto ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(v).toFixed(1)} `;
      abierto = true;
    });
    return d;
  };
  const area = banda ? (() => {
    const ks = etiquetas.map((_, k) => k).filter((k) => banda.alto[k] !== null && banda.bajo[k] !== null);
    if (!ks.length) return '';
    return `M${ks.map((k) => `${X(k)} ${Y(banda.alto[k]!)}`).join(' L')} L${[...ks].reverse().map((k) => `${X(k)} ${Y(banda.bajo[k]!)}`).join(' L')} Z`;
  })() : '';
  const marcas = Array.from({ length: Math.round((max - min) / paso) + 1 }, (_, t) => min + paso * t);
  const cada = Math.max(1, Math.ceil(etiquetas.length / Math.max(3, Math.floor(w / 74))));
  const mover = (clientX: number, caja: DOMRect) => {
    const k = Math.round(((clientX - caja.left - iz) / w) * (etiquetas.length - 1));
    setI(Math.max(0, Math.min(etiquetas.length - 1, k)));
  };
  return <figure className="m-0">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-piedra">
        {series.map((s) => <li key={s.nombre} className="flex items-center gap-1.5">
          <svg width="18" height="8" aria-hidden><line x1="0" y1="4" x2="18" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.punteada ? '5 3' : undefined} /></svg>{s.nombre}
        </li>)}
        {banda && <li className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-maiz-100" aria-hidden />{banda.nombre}</li>}
      </ul>
      {tabla && <button type="button" className="btn-texto btn-chico" onClick={() => setVerTabla((v) => !v)} aria-pressed={verTabla}>{verTabla ? 'Ver gráfico' : 'Ver como tabla'}</button>}
    </div>
    <div ref={ref} className="relative w-full">
      {verTabla ? <div className="max-h-64 overflow-auto rounded-control border border-linea">
        <table className="tabla cifra"><thead><tr><th>Fecha</th>{series.map((s) => <th key={s.nombre}>{s.nombre}</th>)}{banda && <th>{banda.nombre}</th>}</tr></thead>
          <tbody>{etiquetas.map((e, k) => <tr key={`${e}-${k}`}><td>{e}</td>{series.map((s) => <td key={s.nombre}>{s.valores[k] === null ? '—' : formato(s.valores[k]!)}</td>)}
            {banda && <td>{banda.bajo[k] === null || banda.alto[k] === null ? '—' : `${formato(banda.bajo[k]!)} a ${formato(banda.alto[k]!)}`}</td>}</tr>)}</tbody></table>
      </div> : <>
        <svg width={ancho} height={alto} role="img" aria-label={titulo} className="block touch-pan-y select-none"
          onMouseMove={(e) => mover(e.clientX, e.currentTarget.getBoundingClientRect())} onMouseLeave={() => setI(null)}
          onTouchStart={(e) => mover(e.touches[0].clientX, e.currentTarget.getBoundingClientRect())}
          onTouchMove={(e) => mover(e.touches[0].clientX, e.currentTarget.getBoundingClientRect())}>
          {marcas.map((v) => <g key={v}>
            <line x1={iz} x2={ancho - der} y1={Y(v)} y2={Y(v)} stroke="#E8ECE9" />
            <text x={iz - 8} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#56645C" className="cifra">{formato(Math.round(v))}</text>
          </g>)}
          {etiquetas.map((e, k) => (k % cada === 0 && X(k) < ancho - 30 ? <text key={k} x={X(k)} y={alto - 6} textAnchor="middle" fontSize="11" fill="#56645C">{e}</text> : null))}
          {area && <path d={area} fill="#FAEBC5" opacity=".75" />}
          {series.map((s) => <path key={s.nombre} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.punteada ? '6 4' : undefined} />)}
          {i !== null && <>
            <line x1={X(i)} x2={X(i)} y1={ar} y2={ar + h} stroke="#56645C" strokeDasharray="3 3" />
            {series.map((s) => s.valores[i] !== null && <circle key={s.nombre} cx={X(i)} cy={Y(s.valores[i]!)} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />)}
          </>}
        </svg>
        {i !== null && <div className="pointer-events-none absolute top-1 z-10 min-w-[132px] rounded-control bg-mallki-950 px-3 py-2 text-[12px] text-blanco shadow-flotante"
          style={X(i) > ancho / 2 ? { right: ancho - X(i) + 10 } : { left: X(i) + 10 }}>
          <p className="font-semibold">{etiquetas[i]}</p>
          {series.map((s) => s.valores[i] !== null && <p key={s.nombre} className="cifra flex justify-between gap-3"><span className="text-blanco/70">{s.nombre}</span>{formato(s.valores[i]!)}</p>)}
          {banda && banda.bajo[i] !== null && banda.alto[i] !== null && <p className="cifra text-blanco/70">{formato(banda.bajo[i]!)} a {formato(banda.alto[i]!)}</p>}
        </div>}
      </>}
    </div>
  </figure>;
}

/** Barras horizontales con el valor escrito al lado. */
export function BarList({ filas, formato, vacio = 'Sin datos todavía.' }: {
  filas: { id: string | number; nombre: ReactNode; valor: number; nota?: ReactNode; resalta?: boolean }[]; formato: (v: number) => string; vacio?: string;
}) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  if (!filas.length) return <p className="text-[13px] text-piedra">{vacio}</p>;
  return <ul className="space-y-2.5">
    {filas.map((f) => <li key={f.id} className="group">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="min-w-0 truncate font-medium">{f.nombre}</span>
        <span className="cifra shrink-0 font-semibold">{formato(f.valor)}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-papel">
        <div className={cx('h-full rounded-full transition-all duration-700 group-hover:opacity-80', f.resalta ? 'bg-maiz-500' : 'bg-[#12804A]')} style={{ width: `${Math.max(2, (f.valor / max) * 100)}%` }} />
      </div>
      {f.nota && <p className="mt-0.5 text-[12px] text-piedra">{f.nota}</p>}
    </li>)}
  </ul>;
}

export function Sparkline({ valores, ancho = 96, alto = 28, label }: { valores: number[]; ancho?: number; alto?: number; label: string }) {
  if (valores.length < 2) return null;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const X = (k: number) => 2 + ((ancho - 4) * k) / (valores.length - 1);
  const Y = (v: number) => alto - 3 - ((v - min) / (max - min || 1)) * (alto - 6);
  return <svg width={ancho} height={alto} role="img" aria-label={label} className="shrink-0">
    <path d={valores.map((v, k) => `${k ? 'L' : 'M'}${X(k)} ${Y(v)}`).join(' ')} fill="none" stroke="#12804A" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx={X(valores.length - 1)} cy={Y(valores[valores.length - 1])} r="2.8" fill="#12804A" />
  </svg>;
}
