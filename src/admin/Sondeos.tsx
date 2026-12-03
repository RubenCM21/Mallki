// S3*: siete sondeos que comprueban en terreno. Cada uno tiene un responsable que no opera lo que revisa.
import { Play, Search, TriangleAlert } from 'lucide-react';
import { api } from '../api';
import type { Auditorias, Sondeo } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Nota, Seccion } from '../ui/kit';
import { fechaHora, hace } from '../ui/format';
import { SONDEOS } from '../shared/gobierno.ts';
import { Avatar, Cabecera, nombreFundador, useFundador, useGestion } from './comun';

export default function PantallaSondeos() {
  useTitulo('Sondeos de auditoría');
  const datos = useGestion<Auditorias>('/admin/audits');
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const { records } = datos.data;
  const now = Math.floor(Date.now() / 1000);
  const abiertos = records.filter((r) => r.result === 'hallazgo' && !r.corrected_at);

  const ejecutar = (s: Sondeo) => void run(async () => { await api('/admin/audits/run', { probe: s.probe }); datos.hecho(); }, 'Sondeo ejecutado. Mira el resultado abajo.');

  return <div>
    <Cabecera sistema="S3*" titulo="Sondeos de auditoría" fundadores={[1, 2, 3, 4, 5]} bajada="Nadie audita lo que opera. Cada sondeo revisa los datos reales de la plataforma, no lo que alguien reporta." />
    {abiertos.length > 0 && <Nota tono="ambar" className="mb-4" titulo={`${abiertos.length} ${abiertos.length === 1 ? 'hallazgo sin corregir' : 'hallazgos sin corregir'}`}>Quien opera esa parte corrige; quien auditó lo marca como corregido.</Nota>}

    <ul className="grid gap-3 md:grid-cols-2">{SONDEOS.map((s) => {
      const ultimo = records.find((r) => r.probe === s.probe);
      const mio = yo === s.founder;
      return <li key={s.probe} className="tarjeta flex flex-col p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mallki-50 text-mallki-700"><Search size={18} aria-hidden /></span>
          <div className="min-w-0 flex-1"><h3 className="leading-snug">{s.probe}. {s.title}</h3><p className="text-[12.5px] text-piedra">Revisa: {s.target}</p></div>
          {ultimo ? <Badge tono={ultimo.result === 'ok' ? 'verde' : ultimo.corrected_at ? 'ambar' : 'rojo'}>{ultimo.result === 'ok' ? 'Sin hallazgos' : ultimo.corrected_at ? 'Corregido' : 'Hallazgo'}</Badge> : <Badge>Sin ejecutar</Badge>}
        </div>
        <p className="mt-2 text-[13.5px]">{s.about}</p>
        {ultimo && <p className="mt-1 text-[12.5px] text-piedra">Última vez {hace(ultimo.created_at, now)}.{ultimo.finding ? ` ${ultimo.finding}` : ''}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-piedra"><Avatar n={s.founder} size={24} />{mio ? 'Te toca a ti' : nombreFundador(s.founder)}</span>
          <button type="button" className={mio ? 'btn-primario btn-chico' : 'btn-secundario btn-chico'} disabled={busy || !mio} onClick={() => ejecutar(s)}><Play size={13} aria-hidden />Ejecutar</button>
        </div>
      </li>;
    })}</ul>

    <Seccion titulo="Registro de sondeos">
      {!records.length ? <p className="text-piedra">Todavía no se ejecutó ningún sondeo.</p> : <ul className="space-y-2">{records.slice(0, 30).map((r) => <li key={r.id} className="tarjeta flex flex-wrap items-center gap-3 p-3">
        <Avatar n={r.founder_no} size={28} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Sondeo {r.probe}: {SONDEOS[r.probe - 1]?.title}</p>
          <p className="text-[13px] text-piedra">{fechaHora(r.created_at)} {r.finding ?? 'Sin hallazgos.'}</p>
        </div>
        {r.result === 'ok' ? <Badge tono="verde">Conforme</Badge> : r.corrected_at ? <Badge tono="ambar">Corregido</Badge> : <>
          <Badge tono="rojo" icono={<TriangleAlert size={11} aria-hidden />}>Hallazgo</Badge>
          <button type="button" className="btn-suave btn-chico" disabled={busy || !yo} onClick={() => void run(async () => { await api(`/admin/audits/${r.id}/correct`, {}); datos.hecho(); }, 'Marcado como corregido.')}>Marcar corregido</button>
        </>}
      </li>)}</ul>}
    </Seccion>
  </div>;
}
