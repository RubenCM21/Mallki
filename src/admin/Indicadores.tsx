// S3: indicadores del proyecto y de la operación diaria, con zona, meta, método y qué hacer; intervenciones C3 y C4.
import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api';
import type { Indicador, Intervencion, Marcador, Zona } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Field, Nota, Seccion, Tabs, cx } from '../ui/kit';
import { diaISO, fecha, faltan, soles } from '../ui/format';
import { Avatar, Cabecera, ModalMotivo, Reservado, ZonaBadge, ZONAS, useGestion } from './comun';

/** Barra tipo «bala»: franjas de acción, alerta y meta, y una marca en el valor actual. */
function Bala({ i }: { i: Indicador }) {
  if (i.value === null || i.n === 9 || i.n === 8) return null;
  const sube = i.direction === 'up';
  const tope = Math.max(i.value, i.goal, i.alert) * 1.2 || 1;
  const p = (v: number) => `${Math.max(0, Math.min(100, (v / tope) * 100))}%`;
  const [a, b] = sube ? [i.alert, i.goal] : [i.goal, i.alert];
  const colores = sube ? ['bg-rojo/25', 'bg-ambar/25', 'bg-verde/25'] : ['bg-verde/25', 'bg-ambar/25', 'bg-rojo/25'];
  return <div className="relative mt-2 h-3" role="img" aria-label={`Valor ${i.display}; meta ${i.target}`}>
    <div className="absolute inset-y-0.5 left-0 flex w-full overflow-hidden rounded-full">
      <span className={colores[0]} style={{ width: p(a) }} />
      <span className={colores[1]} style={{ width: p(b - a) }} />
      <span className={cx('flex-1', colores[2])} />
    </div>
    <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-mallki-950 transition-[left] duration-700" style={{ left: p(i.value) }} />
  </div>;
}

function Tarjeta({ i }: { i: Indicador }) {
  const zona = i.zone ?? 'sin_datos';
  return <li className="tarjeta relative overflow-hidden p-4 pl-5">
    <span className={cx('absolute inset-y-0 left-0 w-1.5', ZONAS[zona].barra)} aria-hidden />
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{i.n ? `${i.n}. ` : ''}{i.name}</p>
        <p className="text-[12.5px] text-piedra">Meta {i.target}</p>
      </div>
      <ZonaBadge zona={zona} />
    </div>
    <div className="mt-2 flex items-end justify-between gap-2">
      <p className="precio text-[28px] leading-none">{i.display}</p>
      <span className="flex items-center gap-1.5 text-[12px] text-piedra">{i.unit}<Avatar n={i.founder} size={22} /></span>
    </div>
    <Bala i={i} />
    {i.trend && <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">{i.trend.map((v, k) => <div key={k} className="rounded-control bg-papel px-1 py-1.5">
      <p className="text-[11px] text-piedra">{['Hace 60 a 90', 'Hace 30 a 60', 'Últimos 30'][k]} días</p><p className="cifra text-[13px] font-semibold">{soles(v)}</p>
    </div>)}</div>}
    {!i.trend && <p className="mt-2 text-[12.5px] text-piedra">{i.sample.replaceAll(' · ', ', ')}{i.source === 'simulado' ? '. Incluye datos de demostración.' : '.'}</p>}
    <details className="mt-1.5 text-[13px]">
      <summary className="font-semibold text-mallki-700">Cómo se mide y qué hacer</summary>
      <p className="mt-1">{i.how}</p>
      <p className="mt-1"><strong>Si no se cumple:</strong> {i.todo}</p>
      {i.gap && <p className="mt-1 text-piedra">Cierra la brecha {i.gap} del diagnóstico.</p>}
    </details>
  </li>;
}

const ORDEN: Zona[] = ['amenaza', 'accion', 'alerta', 'meta', 'sin_datos'];

export default function Indicadores() {
  useTitulo('Indicadores');
  const marcador = useGestion<Marcador>('/admin/scorecard');
  const [grupo, setGrupo] = useState<'proyecto' | 'operacion'>('proyecto');
  const [zona, setZona] = useState<Zona | 'todas'>('todas');
  const [unidad, setUnidad] = useState('todas');
  if (!marcador.data) return <Cargando error={marcador.error} />;
  const m = marcador.data;
  const lista = grupo === 'proyecto' ? m.indicators : m.operational;
  const cuenta = (z: Zona) => lista.filter((i) => (i.zone ?? 'sin_datos') === z).length;
  const visibles = lista
    .filter((i) => (zona === 'todas' || (i.zone ?? 'sin_datos') === zona) && (unidad === 'todas' || i.unit === unidad))
    .sort((a, b) => ORDEN.indexOf(a.zone ?? 'sin_datos') - ORDEN.indexOf(b.zone ?? 'sin_datos'));
  const unidades = [...new Set(lista.map((i) => i.unit))].sort();

  return <div>
    <Cabecera sistema="S3" titulo="Indicadores" fundadores={[5]} bajada="Cada cifra tiene meta, zona, dueño y una acción para cuando no se cumple." />
    {m.openAlerts > 0 && <Nota tono="rojo" className="mb-3" titulo="Hay señales algedónicas abiertas">Los indicadores afectados aparecen como «Amenaza» aunque el número se vea bien.</Nota>}
    {m.lossOfAutonomy.length > 0 && <Nota tono="ambar" className="mb-3" titulo="Pérdida de autonomía">El S3 intervino demasiado en {m.lossOfAutonomy.join(', ')} dos meses seguidos.</Nota>}

    <Tabs value={grupo} onChange={(g) => { setGrupo(g); setZona('todas'); setUnidad('todas'); }} items={[{ id: 'proyecto', label: `Metas del proyecto (${m.indicators.length})` }, { id: 'operacion', label: `Operación de cada día (${m.operational.length})` }]} />

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {ORDEN.map((z) => { const Icono = ZONAS[z].icono; return <button key={z} type="button" aria-pressed={zona === z} onClick={() => setZona(zona === z ? 'todas' : z)}
        className={cx('tarjeta flex items-center gap-2.5 p-3 text-left transition-all', zona === z ? 'ring-2 ring-mallki-600' : 'hover:shadow-alzada')}>
        <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full text-blanco', ZONAS[z].barra, z === 'sin_datos' && '!text-piedra')}><Icono size={17} aria-hidden /></span>
        <span><span className="precio block text-[20px] leading-none">{cuenta(z)}</span><span className="text-[12px] text-piedra">{ZONAS[z].label}</span></span>
      </button>; })}
    </div>

    <div className="mt-3"><Chips label="Filtrar por responsable" value={unidad} onChange={setUnidad} items={[{ id: 'todas', label: 'Todos' }, ...unidades.map((u) => ({ id: u, label: u }))]} /></div>

    <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visibles.map((i) => <Tarjeta key={i.id ?? i.n} i={i} />)}</ul>
    {!visibles.length && <p className="mt-3 text-piedra">Ningún indicador con ese filtro.</p>}
    {grupo === 'proyecto' && <p className="mt-3 text-[12.5px] text-piedra">Reclamos fuera de plazo este mes: {m.lateClaims === null ? 'sin reclamos' : `${m.lateClaims.toFixed(0)} %`}.</p>}

    <Intervenciones />
  </div>;
}

const CANAL = { C3: 'Intervención (C3)', C4: 'Pedido o acuerdo de recursos (C4)' };

export function Intervenciones() {
  const lista = useGestion<Intervencion[]>('/admin/interventions');
  const [abrir, setAbrir] = useState(false);
  const [cerrar, setCerrar] = useState<Intervencion | null>(null);
  const { busy, run } = useAction();
  const crear = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const plazo = String(f.get('deadline') || '');
    void run(async () => {
      await api('/admin/interventions', { channel: f.get('channel'), unit: f.get('unit'), cause: f.get('cause'), deadline: plazo ? Math.floor(new Date(`${plazo}T18:00:00-05:00`).getTime() / 1000) : undefined });
      setAbrir(false); lista.hecho();
    }, 'Intervención registrada.');
  };
  const ahora = Math.floor(Date.now() / 1000);
  const abiertas = (lista.data ?? []).filter((i) => !i.closed_at);
  const cerradas = (lista.data ?? []).filter((i) => i.closed_at);
  return <Seccion titulo="Intervenciones y pedidos de recursos" nota="El S3 interviene solo por excepción y siempre deja la causa y la decisión."
    accion={<button type="button" className="btn-secundario btn-chico" onClick={() => setAbrir((x) => !x)} aria-expanded={abrir}><Plus size={15} aria-hidden />Registrar</button>}>
    {abrir && <Card className="mb-3"><Reservado solo={[1, 2, 3, 4, 5]}>
      <form onSubmit={crear} className="grid gap-3 sm:grid-cols-2">
        <Field label="Canal"><select name="channel" className="control"><option value="C3">{CANAL.C3}</option><option value="C4">{CANAL.C4}</option></select></Field>
        <Field label="Unidad"><select name="unit" className="control"><option>U1</option><option>U2</option><option>U3</option><option>Pagos</option></select></Field>
        <Field label="Causa" className="sm:col-span-2"><textarea name="cause" className="control" rows={2} required minLength={5} maxLength={400} /></Field>
        <Field label="Plazo (opcional)"><input type="date" name="deadline" className="control" min={diaISO(ahora)} /></Field>
        <div className="self-end text-right"><button className="btn-primario" disabled={busy}>Registrar</button></div>
      </form>
    </Reservado></Card>}
    <ul className="space-y-2">
      {abiertas.map((i) => <li key={i.id} className="tarjeta flex flex-wrap items-center gap-3 p-3.5">
        <Badge tono={i.channel === 'C3' ? 'ambar' : 'azul'}>{CANAL[i.channel]}</Badge>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{i.unit}: {i.cause}</p>
          <p className="text-[12.5px] text-piedra">Abierta {fecha(i.created_at)}{i.deadline ? `, plazo ${fecha(i.deadline)}${i.deadline < ahora ? ' (vencido)' : ` (${faltan(i.deadline)})`}` : ''}.</p>
        </div>
        <button type="button" className="btn-primario btn-chico" onClick={() => setCerrar(i)}>Cerrar con decisión</button>
      </li>)}
      {!abiertas.length && <li className="text-piedra">No hay intervenciones abiertas.</li>}
    </ul>
    {cerradas.length > 0 && <details className="mt-3">
      <summary className="font-semibold text-mallki-700">Historial ({cerradas.length})</summary>
      <ul className="mt-2 divide-y divide-linea">{cerradas.slice(0, 20).map((i) => <li key={i.id} className="py-2 text-[13px]">
        <p><strong>{i.unit}</strong>, {CANAL[i.channel]}: {i.cause}</p>
        <p className="text-piedra">Decisión: {i.decision} ({fecha(i.closed_at)})</p>
      </li>)}</ul>
    </details>}
    <ModalMotivo open={!!cerrar} onClose={() => setCerrar(null)} titulo="Cerrar intervención" descripcion={cerrar?.cause} etiqueta="Decisión tomada" boton="Cerrar" ok="Intervención cerrada."
      onConfirm={async (decision) => { await api(`/admin/interventions/${cerrar!.id}/close`, { decision }); lista.hecho(); }} />
  </Seccion>;
}
