// Dos planes para proveedores: Gratis (completo para vender) y Predictivo (estudio del negocio y el mercado).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { Plan, SupplierPlan } from '../types';
import { useAction, useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Modal, PageHeader, Seccion, cx } from '../ui/kit';
import { fecha, soles } from '../ui/format';

const COMPARACION: [string, boolean | string, boolean | string][] = [
  ['Publicar ofertas con ficha, foto, lote y vencimiento', true, true],
  ['Homologación automática al código estándar', true, true],
  ['Condiciones de entrega, flete y mínimo', true, true],
  ['Pedidos, reclamos y saldo de comisión', true, true],
  ['Perfil público, visitas y consultas recibidas', true, true],
  ['Compra en mancha', true, true],
  ['Mi mercado: puesto de tus precios y demanda agregada', false, true],
  ['Pronóstico de precio y demanda a 4 y 8 semanas', false, true],
  ['Señales nacionales y mundiales con fuente', false, true],
  ['Riesgos de clima, política, economía y transporte', false, true],
  ['Salud del negocio y plan de 30 días', false, true],
  ['Orden en el comparador', 'Por precio', 'Por precio'],
];

export default function PlansPage() {
  useTitulo('Planes');
  const { account } = useSesion();
  const planes = useLoad<Plan[]>('/plans');
  const mio = useLoad<SupplierPlan>(account?.role === 'supplier' ? '/supplier/plan' : null);
  const [elegir, setElegir] = useState<Plan | null>(null);
  const { busy, run } = useAction();
  if (!planes.data) return <Cargando error={planes.error} />;
  const lista = planes.data.filter((p) => p.active);
  const cambiar = (p: Plan) => void run(async () => {
    await api('/supplier/plan', { plan_id: p.id });
    setElegir(null);
    mio.recargar();
  }, p.id === 'analitico' ? 'Plan Predictivo activado (pago de prueba).' : 'Volviste al plan Gratis.');

  return <div>
    <PageHeader titulo={account?.role === 'supplier' ? 'Mi plan' : 'Planes para proveedores'}
      bajada="Las cocinas no pagan. Los proveedores venden gratis y pagan la comisión de 2.5 %; el Predictivo es opcional." />
    {account?.role === 'buyer' && <Card className="mb-4 bg-mallki-50">
      <p className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-mallki-600" aria-hidden />Para tu cocina el Plan Predictivo está en Beta, sin costo.</p>
      <Link to="/predictivo" className="btn-primario btn-chico mt-2">Abrir mi Plan Predictivo</Link>
    </Card>}
    <div className="grid gap-4 lg:grid-cols-2">
      {lista.map((p) => {
        const pred = p.id === 'analitico';
        const actual = mio.data?.id === p.id;
        return <section key={p.id} className={cx('flex flex-col rounded-[18px] p-6 shadow-tarjeta', pred ? 'bg-mallki-900 text-blanco' : 'bg-blanco')}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={cx('text-[22px]', pred && 'text-blanco')}>{p.name}</h2>
            {actual && <Badge tono={pred ? 'maiz' : 'verde'}>Tu plan actual{mio.data?.started_at ? ` desde ${fecha(mio.data.started_at)}` : ''}</Badge>}
          </div>
          <p className={cx('mt-1', pred ? 'text-mallki-100' : 'text-piedra')}>{p.tagline}</p>
          <p className="precio mt-4 text-[34px]">{p.monthly_price ? soles(p.monthly_price) : 'S/ 0'}<span className={cx('text-[14px] font-normal', pred ? 'text-mallki-200' : 'text-piedra')}> al mes</span></p>
          <ul className="mt-4 space-y-2">{p.features.map((f) => <li key={f} className="flex gap-2.5 text-[13.5px]"><Check size={17} className={cx('mt-0.5 shrink-0', pred ? 'text-maiz-300' : 'text-mallki-500')} aria-hidden />{f}</li>)}</ul>
          <div className="mt-auto pt-5">
            {account?.role === 'supplier' && !actual && <button type="button" className={cx('btn-grande w-full', pred ? 'btn-maiz' : 'btn-secundario')} onClick={() => setElegir(p)}>{pred ? 'Activar Predictivo' : 'Cambiar a Gratis'}</button>}
            {account?.role === 'supplier' && actual && pred && <Link className="btn-maiz btn-grande w-full" to="/proveedor/predictivo">Abrir mi Predictivo</Link>}
            {!account && <Link className={cx('btn-grande w-full', pred ? 'btn-maiz' : 'btn-primario')} to="/registro-proveedor">Vender en Mallki</Link>}
          </div>
        </section>;
      })}
    </div>

    <Seccion titulo="Comparación">
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[520px]">
          <thead><tr><th>Qué incluye</th><th className="text-center">Gratis</th><th className="text-center">Predictivo</th></tr></thead>
          <tbody>{COMPARACION.map(([k, a, b]) => <tr key={k}><td>{k}</td>{[a, b].map((v, i) => <td key={i} className="text-center">
            {v === true ? <Check size={17} className="inline text-verde" aria-label="Incluido" /> : v === false ? <Minus size={17} className="inline text-piedra" aria-label="No incluido" /> : <span className="text-[13px]">{v}</span>}
          </td>)}</tr>)}</tbody>
        </table>
      </Card>
      <p className="mt-2 text-[13px] text-piedra">Ningún plan cambia el orden del comparador. La comisión es siempre 2.5 % sobre lo entregado conforme, sin flete.</p>
    </Seccion>

    <Modal open={Boolean(elegir)} onClose={() => setElegir(null)} titulo={elegir?.id === 'analitico' ? 'Activar Plan Predictivo' : 'Volver al plan Gratis'}
      pie={<><button type="button" className="btn-texto" onClick={() => setElegir(null)}>Cancelar</button><button type="button" className="btn-primario" disabled={busy} onClick={() => elegir && cambiar(elegir)}>{elegir?.id === 'analitico' ? 'Confirmar activación' : 'Confirmar cambio'}</button></>}>
      {elegir?.id === 'analitico'
        ? <p>Se cobrarán {soles(elegir.monthly_price)} al mes. En este prototipo el pago es simulado: no se mueve dinero real.</p>
        : <p>Dejarás de ver el pronóstico, las señales y tu plan de acción. Tus ofertas, pedidos y perfil siguen igual.</p>}
    </Modal>
  </div>;
}
