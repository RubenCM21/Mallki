// S5: propósito, identidad, políticas con su comprobación en vivo, votos pendientes y bitácora del equipo.
import { Link } from 'react-router-dom';
import { Ban, Check, CircleCheck, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { AlertaAlgedonica, Auditorias, Estrategia, Marcador, Protocolo, Registro } from './types';
import { useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Seccion, cx } from '../ui/kit';
import { fechaHora } from '../ui/format';
import { ES_NO_ES, IDENTIDAD, POLITICAS, PROPOSITO, REGLA_ROJA } from '../shared/gobierno.ts';
import { Avatar, Cabecera, nombreFundador, useFundador, useGestion } from './comun';

export default function PantallaIdentidad() {
  useTitulo('Identidad');
  const sondeos = useGestion<Auditorias>('/admin/audits');
  const alertas = useGestion<AlertaAlgedonica[]>('/admin/alerts');
  const marcador = useGestion<Marcador>('/admin/scorecard');
  const estrategia = useGestion<Estrategia>('/admin/s4');
  const protocolos = useGestion<Protocolo[]>('/admin/protocols');
  const bitacora = useGestion<Registro[]>('/admin/log');
  const yo = useFundador();

  // Comprobación en vivo de cada política: lo que la vigila, con el dato de hoy.
  const ultimo = (probe: number) => sondeos.data?.records.find((r) => r.probe === probe);
  const sondeo = (probe: number) => {
    const r = ultimo(probe);
    return r ? { ok: r.result === 'ok' || !!r.corrected_at, texto: r.result === 'ok' ? `Sondeo ${probe} sin hallazgos` : r.corrected_at ? `Sondeo ${probe}: hallazgo corregido` : `Sondeo ${probe} con hallazgo` } : null;
  };
  const indicador = (n: number) => marcador.data?.indicators.find((i) => i.n === n);
  const fugas = alertas.data?.filter((a) => a.signal === 3 && a.status === 'abierta').length;
  const logisticas = estrategia.data?.proposals.filter((p) => p.id === 'P8' && p.status === 'aprobada').length;
  const estado: Record<string, { ok: boolean; texto: string } | null> = {
    PI1: logisticas === undefined ? null : { ok: logisticas === 0, texto: `${logisticas} propuestas logísticas aprobadas` },
    PI2: sondeo(2),
    PI3: fugas === undefined ? null : { ok: fugas === 0, texto: fugas ? `${fugas} incidente de datos abierto` : 'Sin incidentes de datos abiertos' },
    PI4: indicador(2) ? { ok: indicador(2)!.zone === 'meta', texto: `Activación ${indicador(2)!.display}` } : null,
    PR1: { ok: true, texto: 'Dos categorías no perecibles en Lima Centro' },
    PR2: sondeo(4),
  };

  const porVotar = [
    ...(estrategia.data?.proposals.filter((p) => p.id !== 'P8' && (p.status === 'disparador_cumplido' || p.status === 'votacion' || (p.trigger === true && p.status === 'registrada'))
      && !p.votes.some((v) => v.founder_no === yo) && !(yo === 3 && ['P3', 'P5'].includes(p.id))).map((p) => ({ id: p.id, texto: `${p.id}. ${p.title}`, ir: '/gestion/entorno?tab=propuestas' })) ?? []),
    ...(protocolos.data?.filter((p) => p.status === 'inactivo' && !p.votes.some((v) => v.founder_no === yo)).map((p) => ({ id: p.id, texto: p.title, ir: '/gestion/entorno?tab=protocolos' })) ?? []),
  ];

  return <div>
    <Cabecera sistema="S5" titulo="Identidad y políticas" fundadores={[1, 2, 3, 4, 5]} bajada="Los cinco fundadores forman el S5: deciden qué es Mallki y qué no hará nunca, aunque convenga en el corto plazo." />

    <section className="overflow-hidden rounded-tarjeta bg-mallki-900 p-6 text-blanco shadow-alzada sm:p-8">
      <p className="text-[13px] text-mallki-200">Nuestro propósito</p>
      <p className="mt-1 max-w-3xl font-titulo text-[24px] font-bold leading-tight sm:text-[30px]">{PROPOSITO}</p>
      <p className="mt-3 max-w-2xl text-mallki-100">{IDENTIDAD}</p>
    </section>

    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card className="!p-0 overflow-hidden">
        <div className="grid grid-cols-2 text-[13.5px]">
          <p className="bg-verde-suave px-4 py-2 font-semibold text-verde">Mallki es</p><p className="bg-rojo-suave px-4 py-2 font-semibold text-rojo">Mallki no es</p>
          {ES_NO_ES.map(([es, no]) => <div key={es} className="contents">
            <p className="flex gap-2 border-t border-linea px-4 py-3"><Check size={16} className="mt-0.5 shrink-0 text-verde" aria-hidden />{es}</p>
            <p className="flex gap-2 border-t border-linea px-4 py-3 text-piedra"><Ban size={16} className="mt-0.5 shrink-0 text-rojo" aria-hidden />{no}</p>
          </div>)}
        </div>
      </Card>
      <Card className="flex flex-col justify-center !bg-rojo-suave">
        <p className="flex items-center gap-2 font-titulo text-[17px] font-bold text-rojo"><ShieldCheck size={20} aria-hidden />Regla roja</p>
        <p className="mt-2 text-[15px]">{REGLA_ROJA}</p>
        <p className="mt-2 text-[13px] text-piedra">Si alguien ofrece pagar por salir primero, o exige trato preferente, la señal llega directo al S5.</p>
        <Link to="/gestion/algedonico" className="btn-secundario btn-chico mt-3 self-start">Levantar una señal</Link>
      </Card>
    </div>

    <Seccion titulo="Políticas y cómo se defienden" nota="Cada política tiene algo que la vigila. Aquí está el dato de hoy.">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{POLITICAS.map((p) => {
        const e = estado[p.id];
        return <li key={p.id} className={cx('tarjeta flex flex-col p-4', e && !e.ok && 'ring-2 ring-ambar/60')}>
          <p className="text-[12.5px] font-bold text-mallki-600">{p.id}</p>
          <h3>{p.nombre}</h3>
          <p className="mt-1 text-[13.5px]">{p.regla}</p>
          <p className="mt-2 text-[12.5px] text-piedra">La vigila: {p.vigila}</p>
          <p className="mt-auto pt-3">{e ? <Badge tono={e.ok ? 'verde' : 'ambar'} icono={e.ok ? <CircleCheck size={11} aria-hidden /> : <TriangleAlert size={11} aria-hidden />} className="!whitespace-normal">{e.texto}</Badge> : <Badge>Sin comprobar todavía</Badge>}</p>
        </li>;
      })}</ul>
    </Seccion>

    <Seccion titulo={yo ? `Esperan tu voto (${porVotar.length})` : 'Votaciones'}>
      {!porVotar.length ? <p className="text-piedra">{yo ? 'No tienes votos pendientes.' : 'Entra con una cuenta de fundador para votar.'}</p> : <ul className="grid gap-2 sm:grid-cols-2">{porVotar.map((v) => <li key={v.id}>
        <Link to={v.ir} className="tarjeta flex items-center justify-between gap-3 p-3.5 transition-shadow hover:shadow-alzada"><span className="font-medium">{v.texto}</span><span className="btn-suave btn-chico">Votar</span></Link>
      </li>)}</ul>}
    </Seccion>

    <Seccion titulo="Bitácora del equipo" nota="Cada acción de gestión queda con quién, cuándo y por qué.">
      {!bitacora.data ? <Cargando error={bitacora.error} filas={2} /> : !bitacora.data.length ? <p className="text-piedra">Todavía no hay acciones registradas.</p> : <ul className="tarjeta divide-y divide-linea">{bitacora.data.slice(0, 25).map((l, i) => <li key={`${l.at}-${i}`} className="flex gap-3 p-3 text-[13px]">
        {l.founder_no ? <Avatar n={l.founder_no} size={28} title={nombreFundador(l.founder_no)} /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-papel text-[11px] font-bold text-piedra">EQ</span>}
        <div className="min-w-0"><p><strong>{l.name ?? 'Equipo Mallki'}</strong>: {l.action.charAt(0).toLowerCase() + l.action.slice(1)}</p>
          <p className="text-piedra">{fechaHora(l.at)}{l.detail ? `. ${l.detail}` : ''}</p></div>
      </li>)}</ul>}
    </Seccion>
  </div>;
}
