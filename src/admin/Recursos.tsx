// S3: negociación de recursos (RA1 a RA4) entre las tres unidades, con compromiso medible.
import { useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../api';
import type { Asignacion, Recursos } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Nota, Seccion } from '../ui/kit';
import { fecha } from '../ui/format';
import { Cabecera, Reservado, useGestion } from './comun';
import { Intervenciones } from './Indicadores';

export const RECURSOS: Record<Asignacion['resource'], { nombre: string; que: string }> = {
  RA1: { nombre: 'Captación de compradores y proveedores', que: 'Se reparte solo: sube compradores cuando la oferta ya cubre los productos ancla.' },
  RA2: { nombre: 'Acompañamiento humano', que: 'Cupos de asistencia para registrarse y hacer el primer pedido.' },
  RA3: { nombre: 'Horas de plataforma', que: 'Tiempo de desarrollo y soporte de los servicios compartidos.' },
  RA4: { nombre: 'Presupuesto de campañas', que: 'Dinero para campañas de cada unidad.' },
};
const UNIDADES = [['U1', 'Comprador'], ['U2', 'Proveedor'], ['U3', 'Analítica']] as const;
const COLOR_UNIDAD = ['#12804A', '#2E6FB7', '#B57A12'];

export function BarraReparto({ a }: { a: Asignacion }) {
  const partes = [a.u1_pct, a.u2_pct, a.u3_pct];
  return <div className="flex h-7 gap-0.5 overflow-hidden rounded-control" role="img" aria-label={partes.map((p, i) => `${UNIDADES[i][0]} ${p} %`).join(', ')}>
    {partes.map((p, i) => p > 0 && <span key={i} className="grid place-items-center text-[12px] font-bold text-blanco transition-[width] duration-700" style={{ width: `${p}%`, background: COLOR_UNIDAD[i] }} title={`${UNIDADES[i][0]} ${UNIDADES[i][1]}: ${p} %`}>
      {p >= 12 ? `${p} %` : ''}
    </span>)}
  </div>;
}

export default function PantallaRecursos() {
  useTitulo('Recursos');
  const datos = useGestion<Recursos>('/admin/resources');
  const { busy, run } = useAction();
  const [recurso, setRecurso] = useState<Asignacion['resource']>('RA2');
  const [reparto, setReparto] = useState([40, 40, 20]);
  const [texto, setTexto] = useState('');
  if (!datos.data) return <Cargando error={datos.error} />;
  const { allocations, covered } = datos.data;
  const vigentes = (['RA1', 'RA2', 'RA3', 'RA4'] as const).map((r) => ({ id: r, a: allocations.find((x) => x.resource === r) }));
  const suma = reparto.reduce((x, y) => x + y, 0);

  const acordar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => { await api('/admin/resources', { resource: recurso, u1: reparto[0], u2: reparto[1], u3: reparto[2], commitment: texto }); setTexto(''); datos.hecho(); }, 'Acuerdo registrado.');
  };

  return <div>
    <Cabecera sistema="S3" titulo="Recursos" fundadores={[5]} bajada="Lo que se reparte, a quién y a cambio de qué compromiso."
      acciones={<button type="button" className="btn-secundario" disabled={busy} onClick={() => void run(async () => { await api('/admin/resources/review', {}); datos.hecho(); }, 'Revisión mensual registrada.')}><RefreshCw size={16} aria-hidden />Revisión mensual</button>} />

    <Nota tono={covered >= 17 ? 'verde' : 'ambar'} className="mb-4" titulo={`${covered} productos ancla tienen oferta suficiente`}>
      {covered >= 17 ? 'Con dos revisiones mensuales seguidas así, la captación se inclina hacia los compradores.' : 'Mientras no lleguen a 17 en dos revisiones seguidas, la captación prioriza sumar proveedores.'}
    </Nota>

    <div className="mb-2 flex flex-wrap gap-3 text-[12.5px] text-piedra">{UNIDADES.map(([u, n], i) => <span key={u} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COLOR_UNIDAD[i] }} />{u} {n}</span>)}</div>

    <div className="grid gap-3 lg:grid-cols-2">{vigentes.map(({ id, a }) => <Card key={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3>{id}. {RECURSOS[id].nombre}</h3>
        {a && a.fulfilled !== null && <Badge tono={a.fulfilled ? 'verde' : 'rojo'}>{a.fulfilled ? 'Compromiso cumplido' : 'Compromiso incumplido'}</Badge>}
      </div>
      <p className="mb-3 mt-0.5 text-[13px] text-piedra">{RECURSOS[id].que}</p>
      {a ? <>
        <BarraReparto a={a} />
        <p className="mt-3 text-[13.5px]"><strong>{id === 'RA1' ? 'Regla aplicada' : 'Compromiso'}:</strong> {id === 'RA1' ? a.rule : a.commitment}</p>
        <p className="text-[12.5px] text-piedra">{id === 'RA1' ? '' : `${a.rule.replace(/\.$/, '')}. `}Vigente desde {fecha(a.valid_from)}.</p>
        {id !== 'RA1' && a.fulfilled === null && <div className="mt-3"><Reservado solo={[5]}><div className="flex flex-wrap gap-2">
          <button type="button" className="btn-suave btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/resources/${a.id}/fulfill`, { fulfilled: true }); datos.hecho(); }, 'Quedó como cumplido.')}>Se cumplió</button>
          <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/resources/${a.id}/fulfill`, { fulfilled: false }); datos.hecho(); }, 'Quedó como incumplido.')}>No se cumplió</button>
        </div></Reservado></div>}
      </> : <p className="text-piedra">Todavía no hay acuerdo para este recurso.</p>}
    </Card>)}</div>

    <Seccion titulo="Registrar un nuevo acuerdo" nota="El reparto debe sumar 100 %. RA1 se calcula solo con la revisión mensual.">
      <Card><form onSubmit={acordar} className="space-y-3">
        <Field label="Recurso"><select className="control sm:max-w-sm" value={recurso} onChange={(e) => setRecurso(e.target.value as Asignacion['resource'])}>
          {(['RA2', 'RA3', 'RA4'] as const).map((r) => <option key={r} value={r}>{r}. {RECURSOS[r].nombre}</option>)}
        </select></Field>
        <div className="grid gap-3 sm:grid-cols-3">{UNIDADES.map(([u, n], i) => <Field key={u} label={`${u} ${n}`}>
          <div className="flex items-center gap-2">
            <input type="range" min={0} max={100} step={5} value={reparto[i]} className="w-full accent-mallki-600" onChange={(e) => setReparto((r) => r.map((v, k) => (k === i ? Number(e.target.value) : v)))} />
            <span className="cifra w-12 text-right font-semibold">{reparto[i]} %</span>
          </div>
        </Field>)}</div>
        <p className={suma === 100 ? 'text-[13px] text-verde' : 'text-[13px] font-semibold text-rojo'} role="status">{suma === 100 ? 'Suma 100 %.' : `Suma ${suma} %. Ajusta hasta llegar a 100 %.`}</p>
        <Field label="Compromiso medible de las unidades" hint="Por ejemplo: llegar a 20 proveedores activos antes del 31 de enero."><textarea className="control" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} minLength={5} maxLength={400} required /></Field>
        <button type="submit" className="btn-primario" disabled={busy || suma !== 100}>Registrar acuerdo</button>
      </form></Card>
    </Seccion>

    {allocations.length > 0 && <details className="mt-4">
      <summary className="font-semibold text-mallki-700">Historial de repartos ({allocations.length})</summary>
      <div className="mt-2 overflow-x-auto"><table className="tabla"><thead><tr><th>Fecha</th><th>Recurso</th><th>U1</th><th>U2</th><th>U3</th><th>Compromiso</th><th>Resultado</th></tr></thead>
        <tbody>{allocations.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{fecha(a.valid_from)}</td><td>{a.resource}</td><td className="cifra">{a.u1_pct} %</td><td className="cifra">{a.u2_pct} %</td><td className="cifra">{a.u3_pct} %</td><td className="min-w-[220px]">{a.commitment}</td><td>{a.fulfilled === null ? 'Pendiente' : a.fulfilled ? 'Cumplido' : 'Incumplido'}</td></tr>)}</tbody></table></div>
    </details>}

    <Intervenciones />
  </div>;
}
