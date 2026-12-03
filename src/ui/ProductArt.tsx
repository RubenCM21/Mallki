import type { ReactNode } from 'react';
import { ficha } from '../shared/catalogo.ts';

// Ilustraciones propias del empaque de cada referencia. No son fotos del producto:
// muestran en qué presentación llega. La foto real la sube el proveedor.

const TONOS: Record<number, [string, string]> = {
  1: ['#E9B73B', '#8A5A07'], 2: ['#EFE6CF', '#1F5F3F'], 3: ['#F1E2BE', '#B57A12'], 4: ['#F3EEE2', '#8B6B45'],
  5: ['#F4F6F7', '#2E6FA8'], 6: ['#DCCBA4', '#6B5321'], 7: ['#E8C77B', '#A8332A'], 8: ['#D5E3F0', '#1D5FA8'],
  9: ['#F6EBB8', '#B8860B'], 10: ['#EFE3C6', '#9A7B3F'], 11: ['#F3DFA6', '#B0661A'], 12: ['#6B4A33', '#E8C77B'],
  13: ['#D9EAF2', '#3A7D9C'], 14: ['#D9EAF2', '#3A7D9C'], 15: ['#E6D6B3', '#7A6130'], 16: ['#EDE7DA', '#1F5F3F'],
  17: ['#E4E8EA', '#5B6B73'], 18: ['#CFA673', '#7A5527'], 19: ['#CFA673', '#7A5527'], 20: ['#C99A63', '#6F4A21'],
  21: ['#E9E4D8', '#8E6B4C'], 22: ['#D9B98A', '#8A6335'], 23: ['#F5F4EF', '#8A948D'], 24: ['#C9D1D6', '#59666E'], 25: ['#EFE3CC', '#A77B3B'],
};

function dibujo(n: number, empaque: string, base: string, acento: string): ReactNode {
  const linea = '#15201A';
  const s = { stroke: linea, strokeOpacity: 0.22, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  if (empaque === 'balde') {
    return <>
      <path d="M24 34c0-22 48-22 48 0" fill="none" stroke={linea} strokeOpacity=".45" strokeWidth="2.4" />
      <path d="M22 34h52l-6 46c-.4 3-9 5-20 5s-19.600-2-20-5z" fill={base} {...s} />
      <ellipse cx="48" cy="34" rx="27" ry="7" fill="#FFFFFF" {...s} />
      <ellipse cx="48" cy="33" rx="20" ry="4" fill={acento} fillOpacity=".35" />
      <path d="M27 50h42l-2.4 19H29.400z" fill="#FFFFFF" fillOpacity=".92" />
      <rect x="35" y="55" width="26" height="4" rx="2" fill={acento} />
      <rect x="39" y="62" width="18" height="3" rx="1.500" fill={linea} fillOpacity=".25" />
    </>;
  }
  if (empaque === 'saco') {
    return <>
      <path d="M31 20c8 3 26 3 34 0l-3 9c9 9 13 22 12 38-.6 10-5 16-13 17H35c-8-1-12.400-7-13-17-1-16 3-29 12-38z" fill={base} {...s} />
      <path d="M31 20c4-5 7-7 9-4s5 3 8 0 5-3 8 0 5 1 9 4c-8 3-26 3-34 0z" fill={base} {...s} />
      <path d="M34 29h28" stroke={acento} strokeWidth="2.200" strokeDasharray="3 2.400" />
      <path d="M23.400 51h49.200c.8 5 1.2 10 1.200 16H22.200c0-6 .4-11 1.200-16z" fill={acento} />
      <rect x="34" y="55.500" width="28" height="4" rx="2" fill="#FFFFFF" />
      <rect x="39" y="62.500" width="18" height="3" rx="1.500" fill="#FFFFFF" fillOpacity=".6" />
    </>;
  }
  if (empaque === 'caja') {
    return <>
      <path d="M16 33l32-13 32 13-32 13z" fill={base} {...s} />
      <path d="M16 33v34l32 14V46z" fill={base} {...s} />
      <path d="M80 33v34L48 81V46z" fill={base} {...s} />
      <path d="M80 33v34L48 81V46z" fill={linea} fillOpacity=".10" />
      <path d="M31 26.800l32 13.100v9" fill="none" stroke={acento} strokeOpacity=".75" strokeWidth="6" />
      <path d="M22 48l20 8.600v13L22 61z" fill="#FFFFFF" fillOpacity=".92" />
      <path d="M26 54l12 5" stroke={acento} strokeWidth="3.400" strokeLinecap="round" />
      <path d="M26 60l8 3.400" stroke={linea} strokeOpacity=".3" strokeWidth="2.400" strokeLinecap="round" />
    </>;
  }
  if (empaque === 'galonera') {
    return <>
      <rect x="37" y="12" width="15" height="10" rx="2.500" fill={acento} />
      <path d="M33 22h23l15 14v42c0 4-3 7-7 7H33c-4 0-7-3-7-7V29c0-4 3-7 7-7z" fill={base} {...s} />
      <path d="M56 32c5 0 9 4 9 8s-4 4-6 2l-6-6c-2-2 0-4 3-4z" fill="#F4F6F3" {...s} />
      <rect x="31" y="51" width="35" height="22" rx="3" fill="#FFFFFF" />
      <rect x="36" y="56" width="25" height="4" rx="2" fill={acento} />
      <rect x="40" y="64" width="17" height="3" rx="1.500" fill={linea} fillOpacity=".25" />
    </>;
  }
  if (empaque === 'bolsa') {
    return <>
      <path d="M29 17h38l3 62c.1 3-2 5-5 5H31c-3 0-5.100-2-5-5z" fill={base} {...s} />
      <path d="M29 17h38l.500 9h-39z" fill={linea} fillOpacity=".25" />
      <circle cx="48" cy="34" r="3.500" fill="#FFFFFF" fillOpacity=".35" />
      <rect x="31" y="44" width="34" height="24" rx="4" fill={acento} />
      <ellipse cx="48" cy="56" rx="7" ry="9" fill={base} transform="rotate(35 48 56)" />
      <path d="M44 62c6-3 2-9 8-12" stroke={acento} strokeWidth="2" fill="none" strokeLinecap="round" />
    </>;
  }
  if (empaque === 'rollo') {
    return <>
      <path d="M26 30h40c8 0 12 9 12 20s-4 20-12 20H26z" fill={base} {...s} />
      <ellipse cx="26" cy="50" rx="11" ry="20" fill="#FFFFFF" {...s} />
      <ellipse cx="26" cy="50" rx="4.500" ry="8" fill={acento} />
      <path d="M40 31c5 5 6 30 0 38M54 31c5 5 6 30 0 38" stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="3" fill="none" />
      <path d="M66 70l12 8H46l-8-8z" fill={base} fillOpacity=".7" {...s} />
    </>;
  }
  // Paquetes de envases: el dibujo depende de lo que contienen.
  if (n === 13 || n === 14 || n === 15) {
    return <>
      {[62, 48, 34].map((y, i) => <g key={y}>
        <path d={`M18 ${y}h60l-6 15c-.7 2-2 3-4 3H28c-2 0-3.300-1-4-3z`} fill={base} {...s} />
        <rect x="14" y={y - 4} width="68" height="6" rx="3" fill={i === 2 ? '#FFFFFF' : base} {...s} />
      </g>)}
      <rect x="36" y="38" width="24" height="3.500" rx="1.700" fill={acento} />
    </>;
  }
  if (n === 16) {
    return <>
      <path d="M30 26h36l-5 56c-.2 2-2 3-4 3H39c-2 0-3.800-1-4-3z" fill={base} {...s} />
      <rect x="27" y="20" width="42" height="7" rx="3" fill="#FFFFFF" {...s} />
      <path d="M32.400 46h31.200l-1.800 21H34.200z" fill={acento} />
      <circle cx="48" cy="56.500" r="5" fill={base} />
    </>;
  }
  if (n === 17) {
    return <>
      {[66, 52, 38].map((y) => <g key={y}>
        <ellipse cx="48" cy={y} rx="30" ry="9" fill={base} {...s} />
        <ellipse cx="48" cy={y - 3} rx="20" ry="5.500" fill="#FFFFFF" {...s} />
      </g>)}
      <rect x="42" y="28" width="12" height="5" rx="2.500" fill={acento} />
    </>;
  }
  if (n === 18 || n === 19) {
    return <>
      {n === 18 && <path d="M37 32c0-18 22-18 22 0" fill="none" stroke={acento} strokeWidth="3" />}
      <path d="M24 30h48l4 52c.2 2-1.500 3-3.500 3h-49c-2 0-3.700-1-3.500-3z" fill={base} {...s} />
      <path d="M24 30l6 7 6-7 6 7 6-7 6 7 6-7 6 7 6-7" fill="none" stroke={acento} strokeOpacity=".55" strokeWidth="1.600" />
      <path d="M34 62c8-14 20-14 28 0-10 6-18 6-28 0z" fill={acento} fillOpacity=".5" />
    </>;
  }
  if (n === 20 || n === 21) {
    return <>
      <path d="M17 44l31-12 31 12-31 12z" fill={base} {...s} />
      <path d="M17 44v26l31 13V56z" fill={base} {...s} />
      <path d="M79 44v26L48 83V56z" fill={base} {...s} />
      <path d="M79 44v26L48 83V56z" fill={linea} fillOpacity=".12" />
      <path d="M17 44l-4-16 31-11 4 15zM79 44l4-16-31-11-4 15z" fill={base} {...s} />
      <circle cx="31" cy="62" r="6" fill={acento} fillOpacity=".55" />
    </>;
  }
  if (n === 22) {
    return <g fill={base} {...s}>
      {[30, 48, 66].map((x) => <path key={x} d={`M${x - 7} 16h2.800v16h2.500V16h3.400v16h2.500V16H${x + 7}v20c0 5-2 7-4.500 8l1.500 36c.1 5-8.100 5-8 0l1.500-36c-2.500-1-4.500-3-4.500-8z`} />)}
    </g>;
  }
  return <>
    {[56, 46, 36].map((y) => <path key={y} d={`M14 ${y + 10}l34-14 34 14-34 15z`} fill={base} {...s} />)}
    <path d="M32 46l16-6.500L64 46l-16 7z" fill={acento} fillOpacity=".4" />
  </>;
}

export function ProductArt({ product, size = 72, className = '', plain = false, empaque }: { product: number; size?: number; className?: string; plain?: boolean; empaque?: string }) {
  const f = ficha(product);
  const [base, acento] = TONOS[product] || ['#E6D6B3', '#1F5F3F'];
  return <span
    className={`inline-grid shrink-0 place-items-center ${plain ? '' : 'rounded-control bg-papel'} ${className}`}
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <svg viewBox="0 0 96 96" width={Math.round(size * 0.86)} height={Math.round(size * 0.86)}>
      <ellipse cx="48" cy="86" rx="30" ry="4" fill="#15201A" fillOpacity=".08" />
      {dibujo(product, f?.empaque || empaque || 'paquete', base, acento)}
    </svg>
  </span>;
}

/** Foto real subida por el proveedor, si existe; si no, el dibujo del empaque. */
export function ProductImage({ product, offerId, hasPhoto, size = 72, className = '', empaque }: { product: number; offerId?: string; hasPhoto?: number | boolean; size?: number; className?: string; empaque?: string }) {
  if (hasPhoto && offerId) {
    return <img
      src={`/api/offers/${encodeURIComponent(offerId)}/photo`}
      alt="Foto del producto subida por el proveedor"
      width={size}
      height={size}
      loading="lazy"
      className={`shrink-0 rounded-control bg-papel object-cover ${className}`}
      style={{ width: size, height: size }}
    />;
  }
  return <ProductArt product={product} size={size} className={className} empaque={empaque} />;
}
