// Predictivo para cocinas: gasto, productos, próximas compras y perfil del negocio.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { BuyerPredictive, Profile } from '../types';
import { Predictivo } from '../common/Predictive';
import { BarList } from '../ui/charts';
import { Badge, Card, Cargando, Dato, Field, Modal, Nota, PageHeader, Stat } from '../ui/kit';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { faltan, fecha, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';

export default function BuyerPredictivePage() {
  useTitulo('Plan Predictivo');
  const { data, error, recargar } = useLoad<BuyerPredictive>('/buyer/predictive');
  return <div>
    <PageHeader titulo="Plan Predictivo" bajada="Estudia tus compras, los precios, el mercado del Perú y del mundo y los riesgos que vienen, y te dice qué hacer." />
    {!data ? <Cargando error={error} filas={4} /> : <>
      {data.beta && <Nota tono="maiz" titulo="Beta sin costo para cocinas" className="mb-4">Tu acceso no se cobra. Mallki no vende tus datos: se usan solo para tus propias recomendaciones.</Nota>}
      <Predictivo data={data} etiquetaNegocio="Mi negocio" negocio={<Negocio data={data} onGuardado={recargar} />} />
    </>}
  </div>;
}

function Negocio({ data, onGuardado }: { data: BuyerPredictive; onGuardado: () => void }) {
  const [editar, setEditar] = useState(false);
  const b = data.business;
  const cambio = b.spend_prev30 ? Math.round(((b.spend30 - b.spend_prev30) / b.spend_prev30) * 100) : null;
  const mayor = b.suppliers[0];
  return <div>
    {!b.orders90 && <Nota tono="azul" className="mb-4">Cuando recibas tus primeros pedidos, aquí verás en qué gastas, qué reponer y dónde puedes pagar menos. Mientras tanto, completa tu perfil.</Nota>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Compras de 30 días" valor={soles(b.spend30)} nota={cambio === null ? 'Sin periodo anterior' : `${cambio >= 0 ? '+' : ''}${cambio} % frente a los 30 anteriores`} />
      <Stat label="Pedidos en 90 días" valor={b.orders90} nota={`Total ${soles(b.spend90)}`} />
      <Stat label="Flete pagado en 90 días" valor={soles(b.freight90)} nota={b.paid_freight ? `${plural(b.paid_freight, 'entrega')} con cargo` : 'Todas sin cargo'} />
      <Stat label="Mayor proveedor" valor={mayor ? `${mayor.share} %` : '—'} nota={mayor?.name} tono={mayor && mayor.share >= 60 ? 'ambar' : undefined} />
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card><h2 className="mb-3">En qué gastas</h2><BarList formato={(v) => soles(v)} filas={b.categories.map((c) => ({ id: c.name, nombre: c.name, valor: c.amount }))} /></Card>
      <Card><h2 className="mb-3">A quién le compras</h2><BarList formato={(v) => soles(v)} filas={b.suppliers.map((s) => ({ id: s.name, nombre: s.name, valor: s.amount, nota: `${s.share} %` }))} /></Card>
    </div>

    <Card className="mt-4 !p-0">
      <div className="px-4 pt-4 sm:px-5"><h2>Tus productos: qué pagaste y cuándo toca reponer</h2></div>
      <div className="overflow-x-auto">
        <table className="tabla mt-2 min-w-[720px]">
          <thead><tr><th>Producto</th><th className="text-right">Compraste</th><th className="text-right">Pagaste</th><th className="text-right">Mejor hoy, con flete</th><th>Próxima compra</th><th className="text-right">Precio en 4 semanas</th></tr></thead>
          <tbody>{b.products.map((p) => <tr key={p.id}>
            <td><Link to={`/catalogo/${p.id}`} className="flex items-center gap-2 font-medium hover:text-mallki-700"><ProductImage product={p.id} size={36} />{p.name}</Link></td>
            <td className="cifra text-right">{p.units}</td>
            <td className="cifra text-right">{soles(p.paid)}</td>
            <td className="text-right">
              <span className="cifra font-semibold">{soles(p.best_unit)}</span>
              <span className="block text-[12px] text-piedra">{p.best_supplier ?? 'Sin oferta vigente'}</span>
              {!!p.difference && p.difference > 0 && <Badge tono="verde">Ahorras {soles(p.difference)}</Badge>}
            </td>
            <td>{p.next_purchase ? <><span className="font-medium">{fecha(p.next_purchase)}</span><span className="block text-[12px] text-piedra">{p.next_purchase < data.generated_at ? 'Ya te toca' : `En ${faltan(p.next_purchase, data.generated_at)}`}{p.every_days ? `, cada ${p.every_days} días` : ''}</span></> : <span className="text-piedra">Falta historia</span>}</td>
            <td className="cifra text-right">{p.forecast?.change4w === null || p.forecast?.change4w === undefined ? '—' : <span className={p.forecast.change4w > 1 ? 'font-semibold text-rojo' : p.forecast.change4w < -1 ? 'font-semibold text-verde' : ''}>{p.forecast.change4w > 0 ? '+' : ''}{p.forecast.change4w} %</span>}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </Card>

    <Card className="mt-4">
      <div className="mb-1 flex items-center justify-between gap-2"><h2>Perfil de tu negocio</h2><button type="button" className="btn-secundario btn-chico" onClick={() => setEditar(true)}>Editar perfil</button></div>
      <p className="mb-2 text-[13px] text-piedra">Mientras más completo, más precisas las recomendaciones.</p>
      <dl className="grid gap-x-8 sm:grid-cols-2">
        <Dato k="Especialidad">{b.profile?.specialty || 'Sin completar'}</Dato>
        <Dato k="Pedidos de clientes al día">{b.profile?.daily_orders ?? 'Sin completar'}</Dato>
        <Dato k="Ventas por delivery">{b.profile?.delivery_share === null || b.profile?.delivery_share === undefined ? 'Sin completar' : `${b.profile.delivery_share} %`}</Dato>
        <Dato k="Lo que piden tus clientes">{b.profile?.wants || 'Sin completar'}</Dato>
        <Dato k="Tu meta">{b.profile?.goal || 'Sin completar'}</Dato>
        <Dato k="Distrito">{b.profile?.district || 'Sin completar'}</Dato>
      </dl>
    </Card>
    {editar && <PerfilNegocio perfil={b.profile} onCerrar={() => setEditar(false)} onGuardado={() => { setEditar(false); onGuardado(); }} />}
  </div>;
}

export function PerfilNegocio({ perfil, onCerrar, onGuardado }: { perfil: Profile | null; onCerrar: () => void; onGuardado: () => void }) {
  const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const [f, setF] = useState({
    district: texto(perfil?.district), address: texto(perfil?.address), phone: texto(perfil?.phone), receiver: texto(perfil?.receiver),
    window_text: texto(perfil?.window_text), specialty: texto(perfil?.specialty), wants: texto(perfil?.wants), goal: texto(perfil?.goal),
    daily_orders: texto(perfil?.daily_orders), delivery_share: texto(perfil?.delivery_share),
  });
  const { busy, run } = useAction();
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })), className: 'control' });
  const guardar = async () => {
    const ok = await run(() => api('/buyer/profile', {
      ...f,
      daily_orders: f.daily_orders === '' ? null : Number(f.daily_orders),
      delivery_share: f.delivery_share === '' ? null : Number(f.delivery_share),
    }), 'Perfil guardado. Las recomendaciones se actualizan.');
    if (ok) onGuardado();
  };
  return <Modal open onClose={onCerrar} titulo="Perfil de tu negocio" ancho="max-w-2xl"
    pie={<><button type="button" className="btn-texto" onClick={onCerrar}>Cancelar</button><button type="button" className="btn-primario" disabled={busy} onClick={guardar}>Guardar perfil</button></>}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Especialidad" hint="Ej. pollería, menú criollo, pastelería"><input {...campo('specialty')} /></Field>
      <Field label="Distrito"><input {...campo('district')} /></Field>
      <Field label="Pedidos de clientes al día"><input {...campo('daily_orders')} inputMode="numeric" /></Field>
      <Field label="Porcentaje de ventas por delivery"><input {...campo('delivery_share')} inputMode="numeric" /></Field>
      <Field label="Qué te piden más tus clientes" className="sm:col-span-2"><input {...campo('wants')} /></Field>
      <Field label="Tu meta para los próximos meses" className="sm:col-span-2"><input {...campo('goal')} /></Field>
      <Field label="Dirección de entrega" className="sm:col-span-2"><input {...campo('address')} /></Field>
      <Field label="Quién recibe"><input {...campo('receiver')} /></Field>
      <Field label="Teléfono"><input {...campo('phone')} inputMode="tel" /></Field>
      <Field label="Horario de recepción" hint="Ej. lunes a sábado de 7 a 11" className="sm:col-span-2"><input {...campo('window_text')} /></Field>
    </div>
  </Modal>;
}
