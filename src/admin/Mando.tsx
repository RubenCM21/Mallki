// Sala de mando: el Modelo del Sistema Viable de Mallki en vivo, con lo que le toca hoy a cada fundador.
import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ChevronRight, GraduationCap, RotateCcw, Users } from 'lucide-react';
import { api } from '../api';
import type { FundadorCard, Mando, UnidadCard, Zona } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Nota, Seccion, cx } from '../ui/kit';
import { plural, soles } from '../ui/format';
import { iniciarRecorrido } from '../shell/Tour';
import { Avatar, Sistema, ZonaBadge, ZONAS, useGestion } from './comun';

type Estado = 'bien' | 'atento' | 'urgente';
const BORDE: Record<Estado, string> = { bien: 'before:bg-verde', atento: 'before:bg-maiz-500', urgente: 'before:bg-rojo' };
const PALABRA: Record<Estado, string> = { bien: 'Estable', atento: 'Atender', urgente: 'Urgente' };

function Bloque({ sistema, titulo, estado, to, fundadores, children, className }: { sistema: string; titulo: string; estado: Estado; to: string; fundadores: number[]; children: ReactNode; className?: string }) {
  return <Link to={to} className={cx('tarjeta group relative block overflow-hidden p-4 pl-5 transition-all hover:-translate-y-0.5 hover:shadow-alzada before:absolute before:inset-y-0 before:left-0 before:w-1.5', BORDE[estado], className)}>
    <div className="flex flex-wrap items-center gap-2">
      <Sistema s={sistema} />
      <h3 className="min-w-0 flex-1 text-[15px]">{titulo}</h3>
      <span className="flex -space-x-1">{fundadores.map((n) => <Avatar key={n} n={n} size={22} />)}</span>
    </div>
    <div className="mt-2 text-[13px] text-piedra">{children}</div>
    <p className={cx('mt-2 flex items-center gap-1 text-[12.5px] font-semibold', estado === 'urgente' ? 'text-rojo' : estado === 'atento' ? 'text-maiz-600' : 'text-verde')}>
      {estado !== 'bien' && <span className={cx('h-2 w-2 rounded-full', estado === 'urgente' ? 'animate-pulso bg-rojo' : 'bg-maiz-500')} aria-hidden />}
      {PALABRA[estado]}<ChevronRight size={14} className="ml-auto text-piedra transition-transform group-hover:translate-x-0.5" aria-hidden />
    </p>
  </Link>;
}

const Cifra = ({ k, v }: { k: string; v: ReactNode }) => <div className="flex items-baseline justify-between gap-3 py-0.5"><span>{k}</span><strong className="cifra text-tinta">{v}</strong></div>;

function estadoUnidad(u: UnidadCard): Estado {
  const zonas = u.indicators.map((i) => i.zone);
  if (zonas.includes('accion') || zonas.includes('amenaza')) return 'urgente';
  return zonas.includes('alerta') ? 'atento' : 'bien';
}

/** El diagrama del MSV como mapa navegable: cada bloque muestra su estado real y abre su pantalla. */
function Mapa({ d }: { d: Mando }) {
  const nino = d.s5.protocols.find((p) => p.id === 'nino');
  const s4Estado: Estado = d.s4.proposals.some((p) => p.status === 'disparador_cumplido' || p.status === 'votacion') || d.s4.sources.some((s) => s.ok === 0) ? 'atento' : 'bien';
  const s3Estado: Estado = d.s3.openAlerts || d.s3.zones.amenaza || d.s3.zones.accion ? 'urgente' : d.s3.zones.alerta ? 'atento' : 'bien';
  const viejos = d.s3x.probes.filter((p) => !p.last || d.now - p.last.created_at > 14 * 86400).length;
  const s2Estado: Estado = !d.s2.meetingDone || d.s2.open ? 'atento' : 'bien';
  const s5Estado: Estado = d.s5.algedonic ? 'urgente' : d.s5.votes ? 'atento' : 'bien';
  return <div className="relative">
    <div className="grid gap-3 lg:grid-cols-6">
      <Bloque sistema="S5" titulo="Identidad y política" estado={s5Estado} to="/gestion/identidad" fundadores={[1, 2, 3, 4, 5]} className="lg:col-span-4 lg:col-start-2">
        <p className="font-medium text-tinta">«Que ningún negocio gastronómico vuelva a comprar a ciegas.»</p>
        <p className="mt-1">{d.s5.votes ? `${plural(d.s5.votes, 'propuesta espera', 'propuestas esperan')} voto.` : 'Sin votaciones pendientes.'} {nino?.status === 'activo' ? 'Protocolo El Niño activo.' : `Protocolo El Niño: ${nino?.votes.filter((v) => v.vote).length ?? 0} de ${nino?.required ?? 4} votos.`}</p>
      </Bloque>

      <Bloque sistema="S4" titulo="Entorno y futuro" estado={s4Estado} to="/gestion/entorno" fundadores={[3]} className="lg:col-span-3">
        <Cifra k="Acierto del pronóstico" v={d.s4.accuracy.hit === null ? '—' : `${d.s4.accuracy.hit} %`} />
        <p className="truncate">{d.s4.signals[0]?.title ?? 'Sin señales activas.'}</p>
      </Bloque>
      <Bloque sistema="S3" titulo="Control y recursos" estado={s3Estado} to="/gestion/indicadores" fundadores={[5]} className="lg:col-span-3">
        <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label="Indicadores por zona">
          {(['meta', 'alerta', 'accion', 'amenaza', 'sin_datos'] as Zona[]).map((z) => d.s3.zones[z] > 0 && <span key={z} className={cx('border-r-2 border-blanco last:border-0', ZONAS[z].barra)} style={{ flex: d.s3.zones[z] }} />)}
        </div>
        <p className="mt-1.5">{d.s3.zones.meta} en meta, {d.s3.zones.alerta} en alerta, {d.s3.zones.accion} requieren acción, {d.s3.zones.amenaza} amenazados.</p>
        <Cifra k="Intervenciones abiertas" v={d.s3.interventions} />
      </Bloque>
      <p className="-my-1 flex items-center justify-center gap-2 text-[12px] font-semibold text-piedra lg:col-span-6"><ArrowLeftRight size={14} aria-hidden />El S3 (hoy) y el S4 (mañana) se equilibran; el S5 decide cuando no se ponen de acuerdo.</p>

      <Bloque sistema="S3*" titulo="Auditoría directa" estado={d.s3x.findings || viejos ? 'atento' : 'bien'} to="/gestion/sondeos" fundadores={[1, 2, 3, 4, 5]} className="lg:col-span-3">
        <Cifra k="Hallazgos sin corregir" v={d.s3x.findings} />
        <Cifra k="Sondeos por ejecutar" v={viejos} />
      </Bloque>
      <Bloque sistema="S2" titulo="Coordinación" estado={s2Estado} to="/gestion/coordinacion" fundadores={[1, 2, 3]} className="lg:col-span-3">
        <Cifra k="Oscilaciones abiertas" v={d.s2.open} />
        <Cifra k="Reunión de esta semana" v={d.s2.meetingDone ? 'Registrada' : 'Pendiente'} />
        <Cifra k="Mecanismos en orden" v={`${d.s2.mechanisms.filter((m) => m.ok).length} de ${d.s2.mechanisms.length}`} />
      </Bloque>

      {d.units.map((u) => <Bloque key={u.id} sistema="S1" titulo={`${u.id}, ${u.name}`} estado={estadoUnidad(u)} to={u.id === 'U1' ? '/gestion/reclamos' : u.id === 'U2' ? '/gestion/proveedores' : '/gestion/catalogo'} fundadores={[u.founder]} className="lg:col-span-2">
        {u.open.map(([k, v]) => <Cifra key={k} k={k} v={v} />)}
      </Bloque>)}
      <Bloque sistema="S1" titulo="Servicios compartidos: pagos, plataforma y cumplimiento" estado={d.shared.empty ? 'atento' : 'bien'} to="/gestion/finanzas" fundadores={[4]} className="lg:col-span-6">
        <div className="grid gap-x-8 sm:grid-cols-4">
          <Cifra k="Comisión del mes" v={soles(d.shared.commission)} />
          <Cifra k="Suscripciones" v={soles(d.shared.subscriptions)} />
          <Cifra k="Recargas" v={soles(d.shared.recharges)} />
          <Cifra k="Proveedores sin saldo" v={d.shared.empty} />
        </div>
      </Bloque>
    </div>
  </div>;
}

function TarjetaFundador({ f, yo }: { f: FundadorCard; yo: boolean }) {
  const pendientes = f.tasks.filter((t) => t.count > 0).sort((a, b) => Number(b.urgent) - Number(a.urgent));
  return <Card className={cx('flex flex-col', yo && 'ring-2 ring-mallki-600')}>
    <div className="flex items-center gap-3">
      <Avatar n={f.n} size={38} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-titulo font-semibold">{f.corto.replace(' · ', ', ')}</p>
        <p className="truncate text-[12.5px] text-piedra">{f.name}{yo ? ' (tú)' : ''}</p>
      </div>
      {f.urgent > 0 ? <Badge tono="rojo">{plural(f.urgent, 'urgente', 'urgentes')}</Badge> : <Badge tono={f.pending ? 'maiz' : 'verde'}>{f.pending ? plural(f.pending, 'pendiente') : 'Al día'}</Badge>}
    </div>
    <p className="mt-2 text-[12.5px] text-piedra">{f.mision}</p>
    <ul className="mt-2 flex-1 space-y-0.5">
      {pendientes.slice(0, 4).map((t) => <li key={t.label}><Link to={t.link} className="flex items-center gap-2 rounded-control px-1.5 py-1 text-[13px] hover:bg-papel">
        <span className={cx('cifra grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11.5px] font-bold', t.urgent ? 'bg-rojo text-blanco' : 'bg-papel text-tinta')}>{t.count}</span>
        <span className="min-w-0 flex-1 leading-snug">{t.label}</span>
      </Link></li>)}
      {!pendientes.length && <li className="text-[13px] text-piedra">Nada pendiente.</li>}
    </ul>
    <Link to={`/gestion/mi-rol?f=${f.n}`} className="btn-secundario btn-chico mt-3">Ver su trabajo en cada sistema</Link>
  </Card>;
}

export default function SalaDeMando() {
  useTitulo('Sala de mando');
  const { data, error, hecho } = useGestion<Mando>('/admin/command');
  const { busy, run } = useAction();
  if (!data) return <Cargando error={error} />;
  const yo = data.founders.find((f) => f.n === data.me);
  const [anio, semana] = data.week.split('-W');
  return <div>
    <section className="flex flex-col gap-4 rounded-[18px] bg-mallki-900 p-5 text-blanco sm:flex-row sm:items-center sm:p-6">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-mallki-200">Semana {Number(semana)} de {anio}</p>
        <h1 className="text-blanco">Sala de mando</h1>
        {yo && <p className="mt-1 text-mallki-100">Entraste como Fundador {yo.n}, {yo.corto.replace(' · ', ', ')}. Tienes {plural(yo.pending, 'pendiente')}{yo.urgent ? `, ${plural(yo.urgent, 'urgente', 'urgentes')}` : ''}.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/gestion/mi-rol" className="btn-maiz"><Users size={17} aria-hidden />Mi rol</Link>
        <button type="button" className="btn bg-blanco/10 text-blanco hover:bg-blanco/20" onClick={() => iniciarRecorrido('admin')}><GraduationCap size={17} aria-hidden />Recorrido guiado</button>
      </div>
    </section>

    {data.s3.openAlerts > 0 && <Link to="/gestion/algedonico" className="mt-4 block">
      <Nota tono="rojo" titulo={`${plural(data.s3.openAlerts, 'señal algedónica abierta', 'señales algedónicas abiertas')}`} accion={<ChevronRight size={18} aria-hidden />}>
        Dolor que no espera al informe mensual: revisa plazos y responsable.
      </Nota>
    </Link>}

    <Seccion titulo="El sistema viable, ahora" nota="Cada bloque muestra su estado real y abre la pantalla donde se actúa.">
      <Mapa d={data} />
    </Seccion>

    <Seccion titulo="Qué le toca a cada fundador" nota="Las tareas se calculan con lo que está pasando en la plataforma.">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.founders.map((f) => <TarjetaFundador key={f.n} f={f} yo={f.n === data.me} />)}</div>
    </Seccion>

    <Seccion titulo="Indicadores de las unidades" accion={<Link to="/gestion/indicadores" className="enlace text-[13px]">Ver todos</Link>}>
      <div className="grid gap-3 lg:grid-cols-3">{data.units.map((u) => <Card key={u.id}>
        <div className="mb-2 flex items-center gap-2"><Avatar n={u.founder} size={24} /><h3 className="text-[14.5px]">{u.id}, {u.name}</h3></div>
        <ul className="divide-y divide-linea">{u.indicators.map((i) => <li key={i.id} className="flex items-center gap-2 py-1.5 text-[13px]">
          <span className="min-w-0 flex-1 leading-snug" title={`Meta: ${i.target}`}>{i.name}</span>
          <strong className="cifra">{i.display}</strong><ZonaBadge zona={i.zone} />
        </li>)}</ul>
        {u.resources.length > 0 && <p className="mt-2 text-[12.5px] text-piedra">Recursos asignados: {u.resources.map((r) => `${r.resource} ${r.pct} %`).join(', ')}.</p>}
      </Card>)}</div>
    </Seccion>

    <p className="mt-6 text-right">
      <button type="button" className="btn-texto btn-chico" disabled={busy} onClick={() => void run(async () => { await api('/admin/demo/reset', {}); hecho(); }, 'Escenario de harina cargado.')}>
        <RotateCcw size={14} aria-hidden />Cargar escenario de demostración: proveedor ancla en harinas
      </button>
    </p>
  </div>;
}
