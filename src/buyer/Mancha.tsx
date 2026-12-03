import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, UsersRound } from 'lucide-react';
import { api } from '../api';
import type { Mancha } from '../types';
import { useAction, useLoad, usePulso, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Linea, Meter, PageHeader, Stepper, Vacio, type Hito } from '../ui/kit';
import { aCentimos, enSoles, faltan, fecha, fechaDia, fechaHora, plural, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';

export function hitosMancha(m: Pick<Mancha, 'stage' | 'demand_closes' | 'bids_close' | 'confirm_closes' | 'delivery_at'>): Hito[] {
  const i = { demanda: 0, ofertas: 1, confirmacion: 2, adjudicada: 4, sin_oferta: 3 }[m.stage];
  const e = (n: number): Hito['estado'] => (n < i ? 'hecho' : n === i ? 'actual' : 'pendiente');
  return [
    { titulo: 'Se junta', detalle: `hasta ${fecha(m.demand_closes)}`, estado: e(0) },
    { titulo: 'Ofertas selladas', detalle: `hasta ${fecha(m.bids_close)}`, estado: e(1) },
    { titulo: 'Confirmas tu tope', detalle: `hasta ${fecha(m.confirm_closes)}`, estado: e(2) },
    { titulo: m.stage === 'sin_oferta' ? 'Sin oferta' : 'Adjudicada', estado: m.stage === 'sin_oferta' ? 'mal' : m.stage === 'adjudicada' ? 'hecho' : 'pendiente' },
    { titulo: 'Entrega', detalle: fecha(m.delivery_at), estado: 'pendiente' },
  ];
}

const RESULTADO: Record<string, { texto: string; tono: 'verde' | 'ambar' | 'gris' }> = {
  adjudicada: { texto: 'Entraste: tu pedido ya está creado', tono: 'verde' },
  sobre_tope: { texto: 'El precio superó tu tope: no quedas obligado', tono: 'ambar' },
  sin_cupo: { texto: 'No alcanzó la capacidad del ganador', tono: 'ambar' },
  sin_confirmar: { texto: 'No confirmaste a tiempo', tono: 'gris' },
};

export default function BuyerMancha() {
  useTitulo('Compra en mancha');
  const [v, setV] = useState(0);
  const pulso = usePulso(30);
  const data = useLoad<Mancha[]>('/buyer/manchas', `${v}-${pulso}`);
  if (!data.data) return <Cargando error={data.error} />;
  const abiertas = data.data.filter((m) => !['adjudicada', 'sin_oferta'].includes(m.stage));
  const cerradas = data.data.filter((m) => ['adjudicada', 'sin_oferta'].includes(m.stage));
  return <div>
    <PageHeader titulo="Compra en mancha" bajada="Juntas tu compra con otras cocinas de tu zona. Los proveedores ofertan en sobre cerrado y tú nunca pagas por encima de tu precio tope." />
    <Card className="mb-5">
      <ol className="grid gap-4 sm:grid-cols-4">
        {[['Te sumas', 'Dices cuántas unidades necesitas.'], ['Ofertan a ciegas', 'Cada proveedor envía precios por volumen sin ver a los demás.'], ['Pones tu tope', 'Confirmas el máximo que pagarías por unidad.'], ['Gana el mejor', 'El menor precio puesto en cocina, y te llega como pedido normal.']].map(([t, d], i) => <li key={t} className="flex gap-3">
          <span className="precio grid h-8 w-8 shrink-0 place-items-center rounded-full bg-maiz-100 text-maiz-800">{i + 1}</span>
          <span><span className="block font-semibold">{t}</span><span className="text-[13px] text-piedra">{d}</span></span>
        </li>)}
      </ol>
    </Card>
    {!abiertas.length && <Vacio icono={<UsersRound size={22} />} titulo="No hay rondas abiertas">Mallki abre una ronda cuando hay demanda suficiente. Te llegará una alerta.</Vacio>}
    <div className="space-y-4">{abiertas.map((m) => <Ronda key={m.id} m={m} onCambio={() => setV((x) => x + 1)} />)}</div>
    {cerradas.length > 0 && <>
      <h2 className="mb-3 mt-8">Rondas anteriores</h2>
      <div className="grid gap-3 lg:grid-cols-2">{cerradas.slice(0, 8).map((m) => <Card key={m.id}>
        <div className="flex gap-3">
          <ProductArt product={m.product_id} size={48} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{m.product}</p>
            <p className="text-[12.5px] text-piedra">{m.pack}, entrega {fecha(m.delivery_at)}</p>
            {m.stage === 'adjudicada' ? <p className="mt-1 text-[13.5px]">Ganó {m.winner} a <strong>{soles(m.final_price)}</strong>{m.reference_price && m.final_price && m.final_price < m.reference_price ? ` (${soles(m.reference_price - m.final_price)} menos que la oferta individual)` : ''}. {m.final_units} unidades.</p>
              : <p className="mt-1 text-[13.5px] text-piedra">{m.note}</p>}
            {m.mine && <div className="mt-1 flex flex-wrap items-center gap-2">
              {m.mine.outcome && <Badge tono={RESULTADO[m.mine.outcome]?.tono ?? 'gris'}>{RESULTADO[m.mine.outcome]?.texto ?? m.mine.outcome}</Badge>}
              {m.mine.order_id && <Link className="enlace text-[13px]" to={`/pedidos/${m.mine.order_id}`}>Ver pedido</Link>}
            </div>}
          </div>
        </div>
      </Card>)}</div>
    </>}
  </div>;
}

function Ronda({ m, onCambio }: { m: Mancha; onCambio: () => void }) {
  const { busy, run } = useAction();
  const [cantidad, setCantidad] = useState(m.mine?.quantity ?? 2);
  const mejor = m.best?.filter((t) => t.min <= Math.max(m.units, 1)).at(-1) ?? m.best?.[0];
  const [tope, setTope] = useState(enSoles(m.mine?.ceiling ?? m.reference_price));
  const hacer = (accion: 'join' | 'confirm' | 'leave', body: object, ok: string) => void run(async () => { await api(`/buyer/manchas/${m.id}/${accion}`, body); onCambio(); }, ok);
  const meta = m.best?.at(-1)?.min ?? 40;
  return <Card className="!p-0 overflow-hidden">
    <div className="flex flex-wrap items-center gap-3 border-b border-linea px-4 py-3 sm:px-5">
      <ProductArt product={m.product_id} size={56} />
      <div className="min-w-0 flex-1">
        <h2><Link to={`/catalogo/${m.product_id}`} className="hover:underline">{m.product}</Link></h2>
        <p className="text-[13px] text-piedra">{m.pack}, {m.zone}. Entrega {fechaDia(m.delivery_at)}.</p>
      </div>
      {m.reference_price && <div className="text-right"><p className="text-[12px] text-piedra">Comprando solo</p><p className="precio text-[19px]">{soles(m.reference_price)}</p></div>}
    </div>
    <div className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <Linea horizontal hitos={hitosMancha(m)} />
        <div className="mt-4">
          <p className="mb-1 flex justify-between text-[13px]"><span><strong>{plural(m.kitchens, 'cocina')}</strong> suman <strong>{m.units} unidades</strong></span><span className="text-piedra">{plural(m.bid_count, 'oferta')} recibidas</span></p>
          <Meter value={m.units} max={meta} tono="maiz" label="Unidades acumuladas" />
        </div>
        {m.best ? <div className="mt-4">
          <p className="mb-1 text-[13px] font-semibold">Mejor precio por volumen (sin decir de quién)</p>
          <div className="flex flex-wrap gap-2">{m.best.map((t) => <span key={t.min} className="rounded-control bg-maiz-50 px-3 py-1.5 ring-1 ring-maiz-100"><span className="text-[12px] text-maiz-800">desde {t.min} u.</span> <strong className="precio block text-[17px]">{soles(t.price)}</strong></span>)}</div>
        </div> : <p className="mt-4 flex items-center gap-1.5 text-[13px] text-piedra"><Lock size={14} aria-hidden />Las ofertas permanecen selladas hasta que cierre el plazo.</p>}
      </div>
      <div className="rounded-tarjeta bg-papel p-4">
        {m.stage === 'demanda' && <>
          <p className="text-[13px] text-piedra">Cierra en {faltan(m.demand_closes)}</p>
          <p className="mb-2 font-semibold">{m.mine ? `Ya estás dentro con ${plural(m.mine.quantity, 'unidad', 'unidades')}` : '¿Cuántas unidades quieres?'}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Stepper label="Unidades" value={cantidad} min={1} onChange={setCantidad} />
            <button type="button" className="btn-primario" disabled={busy} onClick={() => hacer('join', { quantity: cantidad }, 'Listo. Te avisaremos cuando haya precios.')}>{m.mine ? 'Cambiar cantidad' : 'Sumarme'}</button>
          </div>
          <p className="mt-2 text-[12px] text-piedra">Sumarte no te obliga: recién confirmas cuando veas precios.</p>
        </>}
        {m.stage === 'ofertas' && <><p className="font-semibold">Los proveedores están ofertando</p><p className="text-[13px] text-piedra">Cierra {fechaHora(m.bids_close)} {m.mine ? `Tienes ${m.mine.quantity} unidades anotadas.` : 'Ya no se reciben nuevas cocinas.'}</p></>}
        {m.stage === 'confirmacion' && (m.mine ? <>
          <p className="text-[13px] text-piedra">Cierra en {faltan(m.confirm_closes)}</p>
          <p className="mb-2 font-semibold">{m.mine.confirmed_at ? `Confirmaste con tope ${soles(m.mine.ceiling)}` : 'Confirma tu precio tope'}</p>
          <Field label="Máximo que pagarías por unidad (S/)" hint={mejor ? `Hoy el mejor precio para este volumen es ${soles(mejor.price)}.` : undefined}>
            <input className="control" inputMode="decimal" value={tope} onChange={(e) => setTope(e.target.value)} />
          </Field>
          <button type="button" className="btn-primario mt-2 w-full" disabled={busy} onClick={() => {
            const ceiling = aCentimos(tope);
            if (ceiling === null) return;
            hacer('confirm', { ceiling }, 'Confirmado. Si el precio supera tu tope, no quedas obligado.');
          }}>{m.mine.confirmed_at ? 'Cambiar tope' : 'Confirmar'}</button>
        </> : <p className="text-piedra">La confirmación es solo para quienes se sumaron.</p>)}
        {m.mine && <button type="button" className="btn-texto btn-chico mt-2 text-piedra" disabled={busy} onClick={() => hacer('leave', {}, 'Saliste de la ronda.')}>Salir de la ronda</button>}
      </div>
    </div>
  </Card>;
}
