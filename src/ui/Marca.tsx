// La palabra «Mallki» como marca. Sin logo.
import { cx } from './kit';

export function Marca({ claro, grande }: { claro?: boolean; grande?: boolean }) {
  return <span className={cx('font-titulo font-extrabold tracking-tight', grande ? 'text-[30px]' : 'text-[23px]', claro ? 'text-blanco' : 'text-mallki-700')}>Mallki</span>;
}
