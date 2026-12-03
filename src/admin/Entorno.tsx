// S4: mirar afuera (mercado nacional y mundial), matriz D1–D6, escenarios, propuestas con disparador y protocolos.
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Eye, EyeOff, Plus, RefreshCw, X } from 'lucide-react';
import { api } from '../api';
import type { Estrategia, MercadoAdmin, Propuesta, Protocolo, Voto } from './types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Nota, Seccion, Tabs, cx, type Tono } from '../ui/kit';
import { diaISO, fecha, plural } from '../ui/format';
import { Mercado, MatrizRiesgo, ProximasFuentes, TIPO_SENAL } from '../common/Predictive';
import { DIMENSIONES } from '../shared/gobierno.ts';
import { Avatar, Cabecera, ModalMotivo, Reservado, useFundador, useGestion } from './comun';

type Tab = 'mercado' | 'matriz' | 'propuestas' | 'protocolos';

export default function PantallaEntorno() {
  useTitulo('Entorno y futuro');
  const [params, setParams] = useSearchParams();
  const pedida = params.get('tab') as Tab | null;
  const tab: Tab = pedida && ['mercado', 'matriz', 'propuestas', 'protocolos'].includes(pedida) ? pedida : 'mercado';
  return <div>
    <Cabecera sistema="S4" titulo="Entorno y futuro" fundadores={[3]} bajada="Qué está pasando afuera, qué podría venir y qué conviene cambiar antes de que sea tarde." />
    <Tabs value={tab} onChange={(v) => setParams({ tab: v })} items={[{ id: 'mercado', label: 'Mercado y riesgos' }, { id: 'matriz', label: 'Matriz de entorno' }, { id: 'propuestas', label: 'Escenarios y propuestas' }, { id: 'protocolos', label: 'Protocolos' }]} />
    {tab === 'mercado' && <PestanaMercado />}
    {tab === 'matriz' && <Matriz />}
    {tab === 'propuestas' && <Propuestas />}
    {tab === 'protocolos' && <Protocolos />}
  </div>;
}

// ------------------------------------------------------------------ Mercado
function PestanaMercado() {
  const datos = useGestion<MercadoAdmin>('/admin/market');
  const [riesgo, setRiesgo] = useState<string>();
  const [publicar, setPublicar] = useState(false);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const d = datos.data;
  const mayores = [...d.signals].sort((a, b) => b.probability * b.impact - a.probability * a.impact).slice(0, 9);
  const elegido = mayores.find((s) => s.id === riesgo) ?? mayores[0];

  return <>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-piedra">{plural(d.signals.length, 'señal activa', 'señales activas')}. Las ven los negocios con Plan Predictivo.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secundario" disabled={busy} onClick={() => void run(async () => { await api('/admin/market/refresh', {}); datos.hecho(); }, 'Fuentes consultadas. Revisa su estado más abajo.')}><RefreshCw size={16} className={busy ? 'animate-spin' : ''} aria-hidden />Consultar fuentes ahora</button>
        <button type="button" className="btn-primario" disabled={yo !== 3} onClick={() => setPublicar((x) => !x)} aria-expanded={publicar}><Plus size={16} aria-hidden />Publicar señal</button>
      </div>
    </div>
    {yo !== 3 && <p className="mb-3 text-[12.5px] text-piedra">Publica y oculta señales el Fundador 3, titular del S4.</p>}
    {publicar && yo === 3 && <FormularioSenal onListo={() => { setPublicar(false); datos.hecho(); }} />}

    {mayores.length > 0 && <Card className="mb-4"><h3 className="mb-3">Mapa de riesgos</h3>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <MatrizRiesgo riesgos={mayores} onElegir={setRiesgo} elegido={elegido?.id} />
        <ol className="space-y-1">{mayores.map((s, i) => <li key={s.id}>
          <button type="button" onClick={() => setRiesgo(s.id)} aria-expanded={elegido?.id === s.id} className={cx('flex w-full gap-3 rounded-control p-1.5 text-left', elegido?.id === s.id ? 'bg-papel' : 'hover:bg-papel')}>
            <span className="precio grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mallki-100 text-[12px]">{i + 1}</span>
            <span className="min-w-0"><span className="block text-[13.5px] font-semibold">{s.title}</span>
              {elegido?.id === s.id && <span className="block text-[12.5px] text-piedra">{TIPO_SENAL[s.kind]?.texto}. {s.action}</span>}</span>
          </button>
        </li>)}</ol>
      </div>
    </Card>}

    <Mercado signals={d.signals} series={d.series} sources={d.sources} />
    <div className="mt-3"><ProximasFuentes /></div>

    {yo === 3 && <details className="mt-4"><summary className="font-semibold text-mallki-700">Mostrar u ocultar señales ({d.all.length})</summary>
      <ul className="tarjeta mt-2 divide-y divide-linea">{d.all.map((s) => <li key={s.id} className="flex items-center gap-3 p-2.5 text-[13px]">
        <span className={cx('min-w-0 flex-1', !s.active && 'text-piedra line-through')}>{s.title} <span className="text-piedra">({s.source})</span></span>
        <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/market/${s.id}/toggle`, {}); datos.hecho(); }, 'Señal actualizada.')}>{s.active ? <><EyeOff size={13} aria-hidden />Ocultar</> : <><Eye size={13} aria-hidden />Mostrar</>}</button>
      </li>)}</ul>
    </details>}
  </>;
}

function FormularioSenal({ onListo }: { onListo: () => void }) {
  const { busy, run } = useAction();
  const hoy = diaISO(Math.floor(Date.now() / 1000));
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const t = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      await api('/admin/market/signal', {
        kind: t('kind'), scope: t('scope'), title: t('title'), summary: t('summary'), source: t('source'), url: t('url') || undefined,
        published_on: t('published_on'), probability: Number(t('probability')), impact: Number(t('impact')), affects: '', action: t('action'),
      });
      onListo();
    }, 'Señal publicada.');
  };
  const escala = [1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>);
  return <Card className="mb-4"><form onSubmit={enviar} className="grid gap-3 sm:grid-cols-4">
    <Field label="Tema" className="sm:col-span-2"><select name="kind" className="control">{Object.entries(TIPO_SENAL).map(([v, x]) => <option key={v} value={v}>{x.texto}</option>)}</select></Field>
    <Field label="Alcance" className="sm:col-span-2"><select name="scope" className="control"><option value="nacional">Perú</option><option value="mundial">Mundo</option></select></Field>
    <Field label="Hecho" className="sm:col-span-4"><input name="title" className="control" required minLength={8} maxLength={140} /></Field>
    <Field label="Qué significa" className="sm:col-span-4"><textarea name="summary" className="control" rows={2} required minLength={10} maxLength={400} /></Field>
    <Field label="Fuente" className="sm:col-span-2"><input name="source" className="control" required minLength={3} maxLength={120} /></Field>
    <Field label="Enlace (opcional)" className="sm:col-span-2"><input name="url" type="url" className="control" placeholder="https://" /></Field>
    <Field label="Fecha de la fuente" className="sm:col-span-2"><input name="published_on" type="date" className="control" max={hoy} defaultValue={hoy} required /></Field>
    <Field label="Probabilidad"><select name="probability" className="control" defaultValue="3">{escala}</select></Field>
    <Field label="Impacto"><select name="impact" className="control" defaultValue="3">{escala}</select></Field>
    <Field label="Qué conviene hacer" className="sm:col-span-4"><input name="action" className="control" required minLength={8} maxLength={240} /></Field>
    <div className="text-right sm:col-span-4"><button type="submit" className="btn-primario" disabled={busy}>Publicar</button></div>
  </form></Card>;
}

// ------------------------------------------------------------------ Matriz D1–D6
const ESTADO_SENSOR: Record<string, [string, Tono]> = { alerta: ['Alerta', 'rojo'], observado: ['Observado', 'verde'], sin_datos: ['Sin datos', 'gris'] };

function Matriz() {
  const datos = useGestion<Estrategia>('/admin/s4');
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const d = datos.data;
  const registrar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    void run(async () => {
      await api('/admin/s4/signals', { dimension: f.get('dimension'), event: f.get('event'), source: f.get('source'), impact: f.get('impact') });
      form.reset(); datos.hecho();
    }, 'Registrado en la matriz.');
  };
  return <>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{d.sensors.map((s) => <li key={s.id} className={cx('tarjeta p-4', s.state === 'alerta' && 'ring-2 ring-rojo/50')}>
      <div className="flex items-start justify-between gap-2"><h3>{s.id}. {s.name}</h3><Badge tono={ESTADO_SENSOR[s.state][1]}>{ESTADO_SENSOR[s.state][0]}</Badge></div>
      <p className="mt-2 text-[13.5px]">{s.detail?.replaceAll(' · ', ', ') ?? 'Todavía no se registró nada en esta dimensión.'}</p>
      <p className="mt-3 flex items-center gap-2 text-[12.5px] text-piedra"><Avatar n={s.founder} size={22} />Sensor: Fundador {s.founder}</p>
    </li>)}</ul>

    <Card className="mt-3">
      <p className="text-[13px] text-piedra">Acierto del pronóstico de precios (dirección a 4 semanas)</p>
      <p className="precio text-[24px]">{d.accuracy.hit === null ? 'Sin datos' : `${d.accuracy.hit} %`}</p>
      <p className="text-[12.5px] text-piedra">{d.accuracy.tests} pruebas sobre {d.accuracy.products} productos{d.accuracy.error === null ? '' : `; error medio ${d.accuracy.error} %`}.</p>
    </Card>

    <Seccion titulo="Registro de hechos" nota="El Fundador 3 anota lo que no sale de los datos de la plataforma."
      accion={<Reservado solo={[3]}><button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api('/admin/s4/review', {}); datos.hecho(); }, 'Revisión semanal guardada.')}>Guardar revisión semanal</button></Reservado>}>
      <Card className="mb-3"><Reservado solo={[3]}><form onSubmit={registrar} className="grid gap-3 sm:grid-cols-2">
        <Field label="Dimensión"><select name="dimension" className="control">{DIMENSIONES.filter((x) => ['D3', 'D5', 'D6'].includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.id}. {x.nombre}</option>)}</select></Field>
        <Field label="Fuente"><input name="source" className="control" required minLength={3} maxLength={180} /></Field>
        <Field label="Qué pasó" className="sm:col-span-2"><input name="event" className="control" required minLength={5} maxLength={400} /></Field>
        <Field label="Cómo podría afectar (opcional)" className="sm:col-span-2"><input name="impact" className="control" maxLength={400} /></Field>
        <div className="text-right sm:col-span-2"><button type="submit" className="btn-primario" disabled={busy}>Registrar</button></div>
      </form></Reservado></Card>
      {!d.signals.length ? <p className="text-piedra">Sin hechos registrados.</p> : <ul className="tarjeta divide-y divide-linea">{d.signals.map((s) => <li key={s.id} className="p-3 text-[13px]">
        <p><Badge tono="mallki">{s.dimension}</Badge> <strong className="ml-1">{s.event}</strong></p>
        <p className="text-piedra">{s.impact ? `${s.impact}. ` : ''}Fuente: {s.source}, {fecha(s.created_at)}.</p>
      </li>)}</ul>}
    </Seccion>
  </>;
}

// ------------------------------------------------------------------ Propuestas
const ESTADO_PROPUESTA: Record<string, [string, Tono]> = {
  registrada: ['Esperando su disparador', 'gris'], disparador_cumplido: ['Lista para votar', 'ambar'], votacion: ['En votación', 'azul'],
  aprobada: ['Aprobada', 'verde'], descartada: ['Descartada', 'rojo'],
};

function Votos({ votos, requeridos, recusado }: { votos: Voto[]; requeridos: number; recusado?: number }) {
  const si = votos.filter((v) => v.vote === 1).length;
  return <div className="flex flex-wrap items-center gap-2">
    <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => {
      const v = votos.find((x) => x.founder_no === n);
      return <span key={n} className={cx('relative', !v && 'opacity-35')} title={n === recusado ? `Fundador ${n} se recusa` : v ? `Fundador ${n}: ${v.vote ? 'a favor' : 'en contra'}` : `Fundador ${n}: sin votar`}>
        <Avatar n={n} size={28} />
        {v && <span className={cx('absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full text-blanco', v.vote ? 'bg-verde' : 'bg-rojo')}>{v.vote ? <Check size={10} aria-label="A favor" /> : <X size={10} aria-label="En contra" />}</span>}
        {n === recusado && <span className="absolute inset-x-0 top-1/2 h-[2px] -rotate-45 bg-tinta" aria-label="Recusado" />}
      </span>;
    })}</div>
    <span className="text-[12.5px] text-piedra">{si} de {requeridos} votos necesarios</span>
  </div>;
}

function Propuestas() {
  const datos = useGestion<Estrategia>('/admin/s4');
  const yo = useFundador();
  const [evidencia, setEvidencia] = useState<Propuesta | null>(null);
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const d = datos.data;
  const votar = (p: Propuesta, vote: 0 | 1) => void run(async () => { await api(`/admin/proposals/${p.id}/vote`, { vote }); datos.hecho(); }, 'Voto registrado.');

  return <>
    <Seccion titulo="Cuatro escenarios" className="!mt-0" nota="No se adivina el futuro: se prepara qué hacer en cada caso.">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{d.scenarios.map(([id, nombre, texto]) => <li key={id} className="tarjeta p-4">
        <p className="text-[12.5px] font-bold text-mallki-600">{id}</p><h3>{nombre}</h3><p className="mt-1 text-[13px] text-piedra">{texto}</p>
      </li>)}</ul>
    </Seccion>
    <Seccion titulo="Propuestas del S4 al S5" nota="Cada propuesta espera una condición medible. Solo entonces se vota.">
      <ul className="grid gap-3 lg:grid-cols-2">{d.proposals.map((p) => {
        const cerrada = p.status === 'aprobada' || p.status === 'descartada';
        const roja = p.id === 'P8';
        const recusa = ['P3', 'P5'].includes(p.id) ? 3 : undefined;
        const votable = !cerrada && !roja && (p.trigger === true || p.status === 'disparador_cumplido' || p.status === 'votacion');
        const voteYa = p.votes.some((v) => v.founder_no === yo);
        // Los datos pueden cumplir el disparador antes de que alguien registre el cambio de estado.
        const estado = p.status === 'registrada' && p.trigger === true ? 'disparador_cumplido' : p.status;
        return <li key={p.id} className={cx('tarjeta flex flex-col p-4', roja && 'bg-rojo-suave')}>
          <div className="flex items-start justify-between gap-2">
            <h3>{p.id}. {p.title}</h3>
            {roja ? <Badge tono="rojo">Regla roja: no</Badge> : <Badge tono={ESTADO_PROPUESTA[estado]?.[1]}>{ESTADO_PROPUESTA[estado]?.[0] ?? estado}</Badge>}
          </div>
          <p className="mt-2 text-[13px]"><strong>Disparador:</strong> {p.trigger_text}</p>
          {p.triggerDetail && <p className="text-[12.5px] text-piedra">{p.triggerDetail.replaceAll(' · ', '; ')}</p>}
          {p.evidence && <p className="mt-1 text-[12.5px]"><strong>Evidencia:</strong> {p.evidence}</p>}
          {!roja && <>
            <div className="mt-3"><Votos votos={p.votes} requeridos={4 + p.touches_core} recusado={recusa} /></div>
            {!!p.touches_core && <p className="mt-1 text-[12.5px] text-ambar">Toca el núcleo de la identidad: exige unanimidad.</p>}
            <div className="mt-auto flex flex-wrap gap-2 pt-3">
              {votable && yo && !voteYa && yo !== recusa && <>
                <button type="button" className="btn-primario btn-chico" disabled={busy} onClick={() => votar(p, 1)}>Votar a favor</button>
                <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => votar(p, 0)}>Votar en contra</button>
              </>}
              {yo === 3 && !cerrada && <button type="button" className="btn-suave btn-chico" onClick={() => setEvidencia(p)}>Registrar evidencia</button>}
              {yo === 3 && !cerrada && !recusa && !p.votes.length && <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/proposals/${p.id}/core`, { touches_core: !p.touches_core }); datos.hecho(); }, 'Alcance actualizado.')}>{p.touches_core ? 'No toca el núcleo' : 'Toca el núcleo'}</button>}
              {votable && yo === recusa && <span className="text-[12.5px] text-piedra">Te recusas: trata de tu unidad.</span>}
            </div>
          </>}
          {roja && <p className="mt-2 text-[12.5px]">Logística propia, inventario o trato preferente no se someten a voto.</p>}
        </li>;
      })}</ul>
    </Seccion>
    <ModalMotivo open={!!evidencia} onClose={() => setEvidencia(null)} titulo={`Evidencia de ${evidencia?.id}`} descripcion={evidencia?.trigger_text} etiqueta="Qué muestra que el disparador se cumplió" boton="Registrar" ok="Evidencia registrada: la propuesta pasa a votación."
      onConfirm={async (evidence) => { await api(`/admin/proposals/${evidencia!.id}/evidence`, { evidence }); datos.hecho(); }} />
  </>;
}

// ------------------------------------------------------------------ Protocolos
export function Protocolos() {
  const datos = useGestion<Protocolo[]>('/admin/protocols');
  const cambios = useLoad<{ vigencia: number }>('/admin/offers', datos.data);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  return <>
    <Nota tono="azul" className="mb-3">Un protocolo es una decisión tomada con calma para aplicarse en la urgencia. Se activa con votos del S5 y cambia reglas reales de la plataforma.{cambios.data ? ` Hoy un precio vale ${cambios.data.vigencia} días.` : ''}</Nota>
    <ul className="grid gap-3 lg:grid-cols-2">{datos.data.map((p) => {
      const voto = p.votes.some((v) => v.founder_no === yo);
      return <li key={p.id} className={cx('tarjeta flex flex-col p-4', p.status === 'activo' && 'ring-2 ring-maiz-500')}>
        <div className="flex items-start justify-between gap-2"><h3>{p.title}</h3><Badge tono={p.status === 'activo' ? 'maiz' : p.status === 'rechazado' ? 'rojo' : 'gris'}>{p.status === 'activo' ? `Activo desde ${fecha(p.activated_at)}` : p.status === 'rechazado' ? 'Rechazado' : 'En espera'}</Badge></div>
        <p className="mt-2 text-[13.5px]">{p.description}</p>
        <div className="mt-3"><Votos votos={p.votes} requeridos={p.required} /></div>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          {p.status !== 'activo' && yo && (!voto || p.status === 'rechazado') && <>
            <button type="button" className="btn-primario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/protocols/${p.id}/vote`, { vote: 1 }); datos.hecho(); }, 'Voto registrado.')}>Votar activar</button>
            <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/protocols/${p.id}/vote`, { vote: 0 }); datos.hecho(); }, 'Voto registrado.')}>Votar no</button>
          </>}
          {p.status !== 'activo' && yo && voto && p.status !== 'rechazado' && <span className="text-[12.5px] text-piedra">Tu voto ya está registrado.</span>}
          {p.status === 'activo' && <Reservado solo={[3]}><button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/protocols/${p.id}/deactivate`, {}); datos.hecho(); }, 'Protocolo desactivado.')}>Declarar fin de la alerta</button></Reservado>}
        </div>
      </li>;
    })}</ul>
  </>;
}
