// Todas las alertas de la cuenta, con nivel, motivo y a dónde ir para resolver.
import { useMemo, useState } from 'react';
import { BellOff, CheckCheck } from 'lucide-react';
import type { Alerts } from '../types';
import { api } from '../api';
import { emitir, useAction, useEvento, useLoad, usePulso, useSesion, useTitulo } from '../ui/hooks';
import { Cargando, Chips, PageHeader, Vacio, cx } from '../ui/kit';
import { Alerta, NIVELES } from '../shell/AlertItem';

const NIVEL_ORDEN = ['critica', 'alta', 'media', 'info'] as const;

export default function AlertsPage() {
  useTitulo('Alertas');
  const { account } = useSesion();
  const ev = useEvento('alertas');
  const pulso = usePulso(30);
  const { data, error } = useLoad<Alerts>('/account/alerts', `${ev}-${pulso}`);
  const [nivel, setNivel] = useState<'todas' | (typeof NIVEL_ORDEN)[number]>('todas');
  const [tipo, setTipo] = useState('todos');
  const [soloNuevas, setSoloNuevas] = useState(false);
  const { busy, run } = useAction();
  const tipos = useMemo(() => [...new Set(data?.alerts.map((a) => a.type) ?? [])], [data]);
  if (!data) return <Cargando error={error} />;
  const visibles = data.alerts.filter((a) => (nivel === 'todas' || a.level === nivel) && (tipo === 'todos' || a.type === tipo) && (!soloNuevas || !a.read));
  const sinLeer = data.alerts.filter((a) => !a.read);
  const leerTodas = () => void run(async () => {
    await api('/account/alerts/read', { keys: sinLeer.map((a) => a.key) });
    emitir('alertas');
  }, 'Marcadas como leídas.');

  return <div>
    <PageHeader titulo="Alertas" bajada={account?.role === 'admin'
      ? 'Señales algedónicas, indicadores fuera de meta, reclamos, vencimientos y tareas de cada fundador.'
      : 'Vigencia de precios, entregas, vencimientos, pagos, reclamos, mercado y avisos de Mallki.'}
      acciones={sinLeer.length > 0 && <button type="button" className="btn-secundario" disabled={busy} onClick={leerTodas}><CheckCheck size={16} aria-hidden />Marcar todas leídas</button>} />

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {NIVEL_ORDEN.map((n) => {
        const total = data.alerts.filter((a) => a.level === n).length;
        const Icono = NIVELES[n].icono;
        return <button key={n} type="button" aria-pressed={nivel === n} onClick={() => setNivel(nivel === n ? 'todas' : n)}
          className={cx('tarjeta flex items-center gap-3 p-3 text-left transition-shadow hover:shadow-alzada', nivel === n && 'ring-2 ring-mallki-600')}>
          <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full', NIVELES[n].fondo, NIVELES[n].color)}><Icono size={17} aria-hidden /></span>
          <span><span className="precio block text-[20px] leading-none">{total}</span><span className="text-[12.5px] text-piedra">{NIVELES[n].texto}</span></span>
        </button>;
      })}
    </div>

    <div className="my-4 flex flex-wrap items-center gap-2">
      <Chips label="Nivel" value={nivel} onChange={setNivel} items={[{ id: 'todas', label: `Todas (${data.alerts.length})` }, ...NIVEL_ORDEN.map((n) => ({ id: n, label: NIVELES[n].texto }))]} />
      <select className="control w-auto" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Motivo">
        <option value="todos">Todos los motivos</option>
        {tipos.map((t) => <option key={t} value={t}>{data.types[t] ?? t}</option>)}
      </select>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="h-4 w-4 accent-mallki-600" checked={soloNuevas} onChange={(e) => setSoloNuevas(e.target.checked)} />Solo sin leer</label>
    </div>

    {!visibles.length ? <Vacio icono={<BellOff size={22} />} titulo="No hay alertas con ese filtro">Las alertas aparecen solas cuando algo necesita tu atención.</Vacio>
      : <ul className="space-y-2">{visibles.map((a) => <Alerta key={a.key} a={a} now={data.now} tipo={data.types[a.type]} />)}</ul>}
  </div>;
}
