import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import { api, type Account } from '../api';

export const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : 'Vuelve a intentar.');

// ---------------------------------------------------------------- Sesión
export interface Sesion { account: Account | null; setAccount: (a: Account | null) => void }
export const SesionContext = createContext<Sesion>({ account: null, setAccount: () => undefined });
export const useSesion = () => useContext(SesionContext);

// ---------------------------------------------------------------- Avisos breves
interface Aviso { id: number; texto: string; mal: boolean }
const AvisoContext = createContext<(texto: string, mal?: boolean) => void>(() => undefined);
export const useAviso = () => useContext(AvisoContext);

export function AvisoProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const seq = useRef(0);
  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const avisar = useCallback((texto: string, mal = false) => {
    seq.current += 1;
    const id = seq.current;
    setAvisos((a) => [...a.slice(-2), { id, texto, mal }]);
    window.setTimeout(() => quitar(id), mal ? 7000 : 3800);
  }, [quitar]);
  return <AvisoContext.Provider value={avisar}>
    {children}
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
      {avisos.map((a) => <div key={a.id} role={a.mal ? 'alert' : 'status'}
        className="pointer-events-auto flex max-w-md animate-entra items-start gap-2.5 rounded-tarjeta bg-mallki-950 px-4 py-3 text-[13.5px] font-medium text-blanco shadow-flotante">
        {a.mal ? <XCircle size={18} className="mt-0.5 shrink-0 text-[#FCA5A5]" aria-hidden /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#86EFAC]" aria-hidden />}
        <span>{a.texto}</span>
        <button className="-mr-1 shrink-0 rounded p-0.5 text-blanco/60 hover:text-blanco" onClick={() => quitar(a.id)} aria-label="Cerrar aviso"><X size={16} /></button>
      </div>)}
    </div>
  </AvisoContext.Provider>;
}

// ---------------------------------------------------------------- Datos
export interface Carga<T> { data?: T; error?: string; cargando: boolean; recargar: () => void }

/** Lee una ruta de la API. Al recargar mantiene lo que ya se veía, sin parpadeos. */
export function useLoad<T>(path: string | null, deps: unknown = 0): Carga<T> {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>();
  const [vuelta, setVuelta] = useState(0);
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setCargando(true);
    api<T>(path, undefined, controller.signal)
      .then((data) => { if (controller.signal.aborted) return; setState({ path, data }); setCargando(false); })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState((prev) => ({ path, data: prev?.path === path ? prev.data : undefined, error: mensajeDe(error) }));
        setCargando(false);
      });
    return () => controller.abort();
  }, [path, deps, vuelta]);
  const actual = state?.path === path ? state : undefined;
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  return { data: actual?.data, error: actual?.error, cargando, recargar };
}

/** Vuelve a consultar cada cierto tiempo mientras la pestaña está visible. */
export function usePulso(segundos: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') setN((x) => x + 1); }, segundos * 1000);
    return () => window.clearInterval(t);
  }, [segundos]);
  return n;
}

/** Ejecuta una acción, muestra el resultado y evita el doble clic. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const avisar = useAviso();
  const run = useCallback(async (action: () => Promise<unknown>, ok?: string) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await action();
      if (ok) avisar(ok);
      return true;
    } catch (error) {
      avisar(mensajeDe(error), true);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [avisar]);
  return { busy, run };
}

export function useTitulo(titulo: string) {
  useEffect(() => { document.title = `${titulo} · Mallki`; }, [titulo]);
}

/** Aviso al resto de la app (carrito, alertas) de que algo cambió. */
export const emitir = (nombre: 'carrito' | 'alertas') => window.dispatchEvent(new Event(`mallki:${nombre}`));
export function useEvento(nombre: 'carrito' | 'alertas') {
  const [n, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((x) => x + 1);
    window.addEventListener(`mallki:${nombre}`, f);
    return () => window.removeEventListener(`mallki:${nombre}`, f);
  }, [nombre]);
  return n;
}
