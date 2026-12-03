// Señales algedónicas: el atajo que salta la jerarquía cuando algo duele (o entusiasma) demasiado.
import { useState, type FormEvent } from 'react';
import { Clock, Radio, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { AlertaAlgedonica } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Linea, Nota, Seccion, cx } from '../ui/kit';
import { faltan, fechaHora } from '../ui/format';
import { SENALES_ALGEDONICAS } from '../shared/gobierno.ts';
import { Cabecera, ModalMotivo, useFundador, useGestion } from './comun';

const MANUALES = SENALES_ALGEDONICAS.filter((s) => s.n >= 3);

export default function PantallaAlgedonico() {
  useTitulo('Señales de alarma');
  const datos = useGestion<AlertaAlgedonica[]>('/admin/alerts');
  const [resolver, setResolver] = useState<AlertaAlgedonica | null>(null);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const abiertas = datos.data.filter((a) => a.status === 'abierta');
  const cerradas = datos.data.filter((a) => a.status !== 'abierta');
  const now = Math.floor(Date.now() / 1000);
  const nombre = (n: number) => SENALES_ALGEDONICAS.find((s) => s.n === n)?.nombre ?? `Señal ${n}`;

  const levantar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    void run(async () => { await api('/admin/alerts', { signal: Number(f.get('signal')), detail: f.get('detail') }); form.reset(); datos.hecho(); }, 'Señal enviada a quien debe actuar.');
  };

  return <div>
    <Cabecera sistema="S5" titulo="Señales de alarma (algedónicas)" fundadores={[1, 2, 3, 4, 5]} bajada="Si la unidad no resuelve a tiempo, sube sola al S3 y luego al S5. No espera la reunión." />

    {!abiertas.length ? <Nota tono="verde" titulo="Sin señales abiertas">Todo se está resolviendo dentro de su nivel.</Nota> : <ul className="space-y-3">{abiertas.map((a) => {
      const placer = a.kind === 'placer';
      const enS3 = !!a.unit_deadline && a.unit_deadline < now;
      const enS5 = a.level === 'S5' || (!!a.s3_deadline && a.s3_deadline < now);
      const plazo = enS5 ? null : enS3 ? a.s3_deadline : a.unit_deadline;
      return <li key={a.id} className={cx('overflow-hidden rounded-tarjeta bg-blanco shadow-alzada ring-2', placer ? 'ring-maiz-500' : 'ring-rojo/60')}>
        <div className={cx('flex flex-wrap items-center gap-2 px-4 py-2.5', placer ? 'bg-maiz-100 text-maiz-800' : 'bg-rojo text-blanco')}>
          {placer ? <Sparkles size={18} aria-hidden /> : <Radio size={18} className="animate-pulse" aria-hidden />}
          <strong className="min-w-0 flex-1">Señal {a.signal}: {nombre(a.signal)}</strong>
          {plazo && <span className="inline-flex items-center gap-1 text-[13px] font-semibold"><Clock size={13} aria-hidden />{faltan(plazo, now)} para subir de nivel</span>}
        </div>
        <div className="p-4">
          <p>{a.detail}</p>
          <p className="text-[12.5px] text-piedra">Detectada {fechaHora(a.detected_at)}</p>
          <p className="text-[12.5px] text-piedra">Ruta: {SENALES_ALGEDONICAS.find((s) => s.n === a.signal)?.ruta.replaceAll('→', 'luego')}.</p>
          <div className="mt-3"><Linea horizontal hitos={[
            ...(a.unit_deadline ? [{ titulo: `Unidad ${a.unit}`, detalle: `hasta ${fechaHora(a.unit_deadline)}`, estado: (enS3 ? 'mal' : 'actual') as 'mal' | 'actual' }] : []),
            ...(a.s3_deadline ? [{ titulo: 'Sistema 3', detalle: `hasta ${fechaHora(a.s3_deadline)}`, estado: (enS5 ? 'mal' : enS3 ? 'actual' : 'pendiente') as 'mal' | 'actual' | 'pendiente' }] : []),
            { titulo: 'Sistema 5', detalle: 'los cinco fundadores', estado: enS5 ? 'actual' : 'pendiente' },
          ]} /></div>
          <button type="button" className="btn-primario mt-3" disabled={!yo} onClick={() => setResolver(a)}>Registrar cómo se resolvió</button>
        </div>
      </li>;
    })}</ul>}

    <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <Card>
        <h2>Levantar una señal</h2>
        <p className="mt-0.5 text-[13px] text-piedra">Las señales 1 y 2 las detecta la plataforma sola.</p>
        <form onSubmit={levantar} className="mt-3 space-y-3">
          <Field label="Qué señal"><select name="signal" className="control">{MANUALES.map((s) => <option key={s.n} value={s.n}>{s.n}. {s.nombre}</option>)}</select></Field>
          <Field label="Qué ocurrió"><textarea name="detail" className="control" rows={3} required minLength={5} maxLength={400} /></Field>
          <button type="submit" className="btn-peligro" disabled={busy || !yo}>Enviar señal</button>
        </form>
      </Card>
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[480px]"><thead><tr><th>Señal</th><th>Se activa con</th><th>A quién llega</th></tr></thead>
          <tbody>{SENALES_ALGEDONICAS.map((s) => <tr key={s.n}><td className="font-semibold">{s.n}. {s.nombre}</td><td>{s.umbral}</td><td className="text-piedra">{s.ruta.replaceAll('→', 'luego')}</td></tr>)}</tbody></table>
      </Card>
    </div>

    {cerradas.length > 0 && <Seccion titulo="Historial">
      <ul className="tarjeta divide-y divide-linea">{cerradas.map((a) => <li key={a.id} className="p-3 text-[13px]">
        <p className="flex flex-wrap items-center gap-2"><Badge tono="verde">Resuelta</Badge><strong>{nombre(a.signal)}</strong><span className="text-piedra">{fechaHora(a.detected_at)}</span></p>
        <p className="mt-1">{a.detail}</p><p className="text-piedra">Cierre: {a.resolution} ({fechaHora(a.resolved_at)})</p>
      </li>)}</ul>
    </Seccion>}

    <ModalMotivo open={!!resolver} onClose={() => setResolver(null)} titulo="Cerrar señal" descripcion={resolver?.detail} etiqueta="Cómo se resolvió" boton="Cerrar señal" ok="Señal cerrada."
      onConfirm={async (resolution) => { await api(`/admin/alerts/${resolver!.id}/resolve`, { resolution }); datos.hecho(); }} />
  </div>;
}
