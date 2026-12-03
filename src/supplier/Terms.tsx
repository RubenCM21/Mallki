// Condiciones de entrega: todo lo que la cocina ve antes de pedir, con vista previa de la fecha prometida.
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import type { SupplierCatalogData, Terms } from '../types';
import { useAction, useAviso, useLoad, useTitulo } from '../ui/hooks';
import { Card, Cargando, Dato, Field, PageHeader, cx } from '../ui/kit';
import { aCentimos, ahora, enSoles, fechaDia, soles } from '../ui/format';
import { textoFlete } from '../ui/delivery';
import { diasDeReparto, fechaPrevista, MODOS_ENTREGA } from '../shared/entrega.ts';

const DIAS = [['1', 'Lu'], ['2', 'Ma'], ['3', 'Mi'], ['4', 'Ju'], ['5', 'Vi'], ['6', 'Sá'], ['7', 'Do']] as const;
const PAGOS = ['Yape', 'Plin', 'Transferencia', 'Efectivo al recibir', 'Tarjeta al recibir'];

export default function TermsPage() {
  useTitulo('Condiciones de entrega');
  const { data, error, recargar } = useLoad<SupplierCatalogData>('/supplier/catalog');
  if (!data) return <Cargando error={error} />;
  return <Formulario terms={data.terms} onGuardado={recargar} />;
}

function Formulario({ terms, onGuardado }: { terms: Terms | null; onGuardado: () => void }) {
  const t = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const [f, setF] = useState({
    delivery_days: terms?.delivery_days ?? '123456', window_text: terms?.window_text ?? '8:00 a 13:00', cutoff_hour: t(terms?.cutoff_hour ?? 17),
    freight: enSoles(terms?.freight ?? 0), free_from: enSoles(terms?.free_from), min_order: enSoles(terms?.min_order ?? 0),
    delivery_mode: terms?.delivery_mode ?? 'reparto_propio', zones: t(terms?.zones), district: t(terms?.district), address: t(terms?.address),
    payment_methods: (terms?.payment_methods ?? 'Yape,Transferencia').split(',').filter(Boolean),
    returns_policy: t(terms?.returns_policy), sanitary_registry: t(terms?.sanitary_registry), packing_note: t(terms?.packing_note),
    references_text: t(terms?.references_text), description: t(terms?.description),
  });
  const { busy, run } = useAction();
  const avisar = useAviso();
  const campo = (k: 'window_text' | 'zones' | 'district' | 'address' | 'returns_policy' | 'sanitary_registry' | 'packing_note' | 'references_text' | 'description') =>
    ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })), className: 'control' });
  const dinero = (k: 'freight' | 'free_from' | 'min_order') => ({ value: f[k], inputMode: 'decimal' as const, className: 'control', onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })) });
  const flete = aCentimos(f.freight) ?? 0;
  const gratis = f.free_from === '' ? null : aCentimos(f.free_from);
  const minimo = aCentimos(f.min_order) ?? 0;
  const recojo = f.delivery_mode === 'recojo';
  const vista = { delivery_days: f.delivery_days, cutoff_hour: Number(f.cutoff_hour) || 17, freight: flete, free_from: gratis, delivery_mode: f.delivery_mode, min_order: minimo, window_text: f.window_text };

  const alternar = (d: string) => setF((x) => ({ ...x, delivery_days: x.delivery_days.includes(d) ? x.delivery_days.replace(d, '') : [...x.delivery_days, d].sort().join('') }));
  const pago = (p: string) => setF((x) => ({ ...x, payment_methods: x.payment_methods.includes(p) ? x.payment_methods.filter((y) => y !== p) : [...x.payment_methods, p] }));

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!f.delivery_days) { avisar('Elige al menos un día de reparto.', true); return; }
    if (!f.payment_methods.length) { avisar('Elige al menos un medio de pago.', true); return; }
    if (f.free_from !== '' && gratis === null) { avisar('Revisa el monto desde el que el envío es gratis.', true); return; }
    void run(async () => {
      await api('/supplier/terms', {
        ...f, cutoff_hour: Number(f.cutoff_hour), freight: recojo ? 0 : flete, free_from: recojo ? null : gratis, min_order: minimo,
        payment_methods: f.payment_methods.join(','),
      });
      onGuardado();
    }, 'Condiciones guardadas. Las cocinas ya las ven.');
  };

  return <div>
    <PageHeader titulo="Condiciones de entrega" bajada="La cocina las ve completas antes de pedir. Con ellas se calcula el flete y la fecha prometida." />
    <form onSubmit={guardar} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Card>
          <h2 className="mb-3">Reparto</h2>
          <div className="mb-3 grid gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Forma de entrega">{Object.entries(MODOS_ENTREGA).map(([id, nombre]) => <button key={id} type="button" role="radio" aria-checked={f.delivery_mode === id} onClick={() => setF((x) => ({ ...x, delivery_mode: id }))}
            className={cx('min-h-[56px] rounded-control border px-2 text-[13px] font-semibold', f.delivery_mode === id ? 'border-mallki-600 bg-mallki-50 text-mallki-700' : 'border-linea text-piedra')}>{nombre}</button>)}</div>
          <p className="mb-1 text-[13px] font-semibold">Días de reparto</p>
          <div className="mb-3 flex flex-wrap gap-1.5">{DIAS.map(([d, n]) => <button key={d} type="button" aria-pressed={f.delivery_days.includes(d)} onClick={() => alternar(d)}
            className={cx('h-10 w-11 rounded-control border text-[13px] font-semibold', f.delivery_days.includes(d) ? 'border-mallki-600 bg-mallki-600 text-blanco' : 'border-linea text-piedra')}>{n}</button>)}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Horario de entrega"><input {...campo('window_text')} required maxLength={40} /></Field>
            <Field label="Hora de corte" hint="Pedidos posteriores salen un día después"><select className="control" value={f.cutoff_hour} onChange={(e) => setF((x) => ({ ...x, cutoff_hour: e.target.value }))}>{Array.from({ length: 23 }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{h}:00</option>)}</select></Field>
            <Field label="Zonas donde entregas" className="sm:col-span-2"><input {...campo('zones')} required maxLength={160} placeholder="Cercado de Lima, La Victoria, Breña" /></Field>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3">Flete y mínimo</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Flete por entrega (S/)" hint={recojo ? 'Sin flete con recojo' : '0 si va incluido'}><input {...dinero('freight')} disabled={recojo} /></Field>
            <Field label="Envío gratis desde (S/)" hint="Vacío si nunca"><input {...dinero('free_from')} disabled={recojo} /></Field>
            <Field label="Pedido mínimo (S/)"><input {...dinero('min_order')} /></Field>
          </div>
          <p className="mb-1 mt-3 text-[13px] font-semibold">Medios de pago que aceptas</p>
          <div className="flex flex-wrap gap-1.5">{PAGOS.map((p) => <button key={p} type="button" aria-pressed={f.payment_methods.includes(p)} onClick={() => pago(p)}
            className={cx('min-h-[36px] rounded-full border px-3.5 text-[13px] font-semibold', f.payment_methods.includes(p) ? 'border-mallki-600 bg-mallki-600 text-blanco' : 'border-linea text-piedra')}>{p}</button>)}</div>
        </Card>
        <Card>
          <h2 className="mb-3">Local, calidad y devoluciones</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Distrito"><input {...campo('district')} maxLength={60} /></Field>
            <Field label="Dirección"><input {...campo('address')} maxLength={160} /></Field>
            <Field label="Registro sanitario"><input {...campo('sanitary_registry')} maxLength={60} /></Field>
            <Field label="Cómo embalas"><input {...campo('packing_note')} maxLength={200} placeholder="Sacos sobre parihuela, baldes con precinto" /></Field>
            <Field label="Devoluciones y cambios" className="sm:col-span-2"><textarea {...campo('returns_policy')} rows={2} maxLength={300} /></Field>
            <Field label="Referencias comerciales" className="sm:col-span-2"><textarea {...campo('references_text')} rows={2} maxLength={300} /></Field>
            <Field label="Presentación de tu negocio" className="sm:col-span-2"><textarea {...campo('description')} rows={2} maxLength={400} /></Field>
          </div>
        </Card>
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card>
          <h2 className="mb-1">Así lo verá la cocina</h2>
          <p className="text-[13px] text-piedra">Si pidiera ahora con 24 h de plazo:</p>
          <p className="precio mt-1 text-[22px]">{f.delivery_days ? fechaDia(fechaPrevista(ahora(), 24, vista)) : '—'}</p>
          <dl className="mt-2">
            <Dato k="Forma">{MODOS_ENTREGA[f.delivery_mode]}</Dato>
            <Dato k="Días">{f.delivery_days ? diasDeReparto(f.delivery_days) : '—'}</Dato>
            <Dato k="Flete">{textoFlete(vista)}</Dato>
            <Dato k="Mínimo">{minimo ? soles(minimo) : 'Sin mínimo'}</Dato>
            <Dato k="Pago">{f.payment_methods.join(', ') || '—'}</Dato>
          </dl>
          <button className="btn-primario btn-grande mt-3 w-full" disabled={busy}>Guardar condiciones</button>
        </Card>
      </aside>
    </form>
  </div>;
}
