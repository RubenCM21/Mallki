// S2: ocho mecanismos que amortiguan los choques entre unidades, oscilaciones abiertas y reunión semanal.
import { useState, type FormEvent } from 'react';
import { AlertTriangle, CircleCheck, Plus } from 'lucide-react';
import { api } from '../api';
import type { Coordinacion as Datos, Oscilacion } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Nota, Seccion, cx } from '../ui/kit';
import { fecha, fechaHora } from '../ui/format';
import { Cabecera, ModalMotivo, Reservado, useFundador, useGestion } from './comun';

export default function PantallaCoordinacion() {
  useTitulo('Coordinación');
  const datos = useGestion<Datos>('/admin/coordination');
  const [abrir, setAbrir] = useState(false);
  const [resolver, setResolver] = useState<Oscilacion | null>(null);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const { mechanisms, oscillations, meetings, week } = datos.data;
  const abiertas = oscillations.filter((o) => !o.resolved_at);
  const resueltas = oscillations.filter((o) => o.resolved_at);
  const hecha = meetings.find((m) => m.week === week);

  const registrar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const unidades = f.getAll('u').join(', ');
    void run(async () => {
      if (f.getAll('u').length < 2) throw new Error('Una oscilación involucra al menos dos unidades.');
      await api('/admin/oscillations', { mechanism: f.get('mechanism'), units: unidades, description: f.get('description') });
      form.reset(); setAbrir(false); datos.hecho();
    }, 'Oscilación registrada.');
  };
  const reunion = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(async () => {
      await api('/admin/meetings', { attendees: f.getAll('a').join(', '), agenda: f.get('agenda'), agreements: f.get('agreements'), minutes: Number(f.get('minutes')) });
      datos.hecho();
    }, 'Reunión registrada.');
  };
  const nivelPosible = yo === 5 ? 'S3' : yo && yo <= 3 ? 'S2' : null;

  return <div>
    <Cabecera sistema="S2" titulo="Coordinación" fundadores={[1, 2, 3]} bajada="El S2 no manda: pone reglas conocidas para que las tres unidades no se pisen." />

    <Seccion titulo="Los ocho amortiguadores" nota="Cada uno muestra cómo está hoy." className="!mt-0">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{mechanisms.map((m) => <li key={m.id} className={cx('tarjeta flex flex-col p-3.5', !m.ok && 'ring-2 ring-ambar/50')}>
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold leading-snug">{m.id}. {m.nombre}</p>
          {m.ok ? <CircleCheck size={18} className="shrink-0 text-verde" aria-label="Funcionando" /> : <AlertTriangle size={18} className="shrink-0 text-ambar" aria-label="Pide atención" />}
        </div>
        <p className="mt-1 text-[13px] font-medium">{m.value}</p>
        <p className="mt-2 text-[12.5px] text-piedra"><strong className="text-tinta">Evita:</strong> {m.oscilacion}</p>
        <p className="text-[12.5px] text-piedra"><strong className="text-tinta">Regla:</strong> {m.regla}</p>
        <p className="mt-auto flex flex-wrap gap-1 pt-2"><Badge tono="mallki">{m.unidades}</Badge><Badge>{m.modo}</Badge></p>
      </li>)}</ul>
    </Seccion>

    <Seccion titulo={`Oscilaciones abiertas (${abiertas.length})`} nota="Primero las resuelven las unidades en el S2. Si no pueden, suben al S3."
      accion={<button type="button" className="btn-secundario btn-chico" onClick={() => setAbrir((x) => !x)} aria-expanded={abrir}><Plus size={15} aria-hidden />Registrar</button>}>
      {abrir && <Card className="mb-3"><form onSubmit={registrar} className="grid gap-3 sm:grid-cols-2">
        <Field label="Mecanismo relacionado"><select name="mechanism" className="control">{mechanisms.map((m) => <option key={m.id} value={m.id}>{m.id}. {m.nombre}</option>)}</select></Field>
        <fieldset><legend className="mb-1 text-[13px] font-semibold">Unidades que chocan</legend>
          <div className="flex flex-wrap gap-3 pt-1.5">{['U1', 'U2', 'U3', 'Pagos'].map((u) => <label key={u} className="flex items-center gap-1.5"><input type="checkbox" name="u" value={u} />{u}</label>)}</div>
        </fieldset>
        <Field label="Qué está pasando" className="sm:col-span-2"><textarea name="description" className="control" rows={2} minLength={8} maxLength={300} required /></Field>
        <div className="text-right sm:col-span-2"><button type="submit" className="btn-primario" disabled={busy || !yo}>Guardar</button></div>
      </form></Card>}
      {!abiertas.length ? <Nota tono="verde">Las unidades están coordinadas: no hay choques abiertos.</Nota> : <ul className="space-y-2">{abiertas.map((o) => <li key={o.id} className="tarjeta flex flex-wrap items-center gap-3 p-3.5">
        <Badge tono="ambar">{o.mechanism}</Badge>
        <div className="min-w-0 flex-1"><p className="font-medium">{o.description}</p><p className="text-[12.5px] text-piedra">{o.units}. Detectada {fechaHora(o.detected_at)}</p></div>
        {nivelPosible ? <button type="button" className="btn-primario btn-chico" onClick={() => setResolver(o)}>Resolver en {nivelPosible}</button> : <span className="text-[12.5px] text-piedra">La cierran los Fundadores 1, 2, 3 o 5.</span>}
      </li>)}</ul>}
      {resueltas.length > 0 && <details className="mt-3"><summary className="font-semibold text-mallki-700">Resueltas ({resueltas.length})</summary>
        <ul className="mt-2 divide-y divide-linea">{resueltas.map((o) => <li key={o.id} className="py-2 text-[13px]">
          <p><Badge tono={o.level === 'S3' ? 'ambar' : 'verde'}>Resuelta en {o.level}</Badge> <span className="ml-1">{o.description}</span></p>
          <p className="text-piedra">{o.resolution} ({fecha(o.resolved_at)})</p>
        </li>)}</ul>
      </details>}
    </Seccion>

    <Seccion titulo="Reunión semanal de unidades" nota="Quince minutos, una vez por semana. La registran los Fundadores 1, 2 o 3.">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          {hecha ? <Nota tono="verde" titulo="La reunión de esta semana ya se hizo">{hecha.attendees}, {hecha.minutes} minutos. Si guardas de nuevo, se actualiza.</Nota>
            : <Nota tono="ambar" titulo="Falta la reunión de esta semana">Sin ella, los choques se acumulan.</Nota>}
          <div className="mt-3"><Reservado solo={[1, 2, 3]}>
            <form key={hecha?.held_at ?? 'nueva'} onSubmit={reunion} className="space-y-3">
              <fieldset><legend className="mb-1 text-[13px] font-semibold">Asistentes</legend><div className="flex flex-wrap gap-3">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="flex items-center gap-1.5"><input type="checkbox" name="a" value={`F${n}`} defaultChecked={hecha ? hecha.attendees.includes(`F${n}`) : n <= 3} />F{n}</label>)}</div></fieldset>
              <Field label="Temas tratados"><textarea name="agenda" className="control" rows={2} defaultValue={hecha?.agenda} minLength={5} maxLength={400} required /></Field>
              <Field label="Acuerdos"><textarea name="agreements" className="control" rows={3} defaultValue={hecha?.agreements} minLength={5} maxLength={600} required /></Field>
              <Field label="Duración en minutos"><input name="minutes" type="number" min={5} max={60} defaultValue={hecha?.minutes ?? 15} className="control !w-32" /></Field>
              <button type="submit" className="btn-primario" disabled={busy}>Guardar reunión</button>
            </form>
          </Reservado></div>
        </Card>
        <Card>
          <h3>Actas anteriores</h3>
          {!meetings.length ? <p className="mt-2 text-piedra">Todavía no hay actas.</p> : <ul className="mt-2 divide-y divide-linea">{meetings.slice(0, 6).map((m) => <li key={m.week} className="py-2.5 text-[13px]">
            <p className="font-semibold">{fecha(m.held_at)} <span className="font-normal text-piedra">({m.attendees}, {m.minutes} min)</span></p>
            <p><span className="text-piedra">Temas:</span> {m.agenda}</p>
            <p><span className="text-piedra">Acuerdos:</span> {m.agreements}</p>
          </li>)}</ul>}
        </Card>
      </div>
    </Seccion>

    <ModalMotivo open={!!resolver} onClose={() => setResolver(null)} titulo={`Resolver en ${nivelPosible}`} descripcion={resolver?.description} etiqueta="Cómo se resolvió" min={8} boton="Marcar resuelta" ok="Oscilación resuelta."
      onConfirm={async (resolution) => { await api(`/admin/oscillations/${resolver!.id}/resolve`, { resolution, level: nivelPosible }); datos.hecho(); }} />
  </div>;
}
