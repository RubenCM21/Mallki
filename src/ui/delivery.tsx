// «Ficha de despacho»: todo lo que el comprador necesita saber antes de pedir, sin salir de la plataforma.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, CalendarClock, CircleAlert, CircleCheck, Clock3, PackageCheck, Scale, ShieldCheck, Truck, Wallet } from 'lucide-react';
import type { Offer, Product, Stage } from '../types';
import { ficha, precioPorMedida } from '../shared/catalogo.ts';
import { diasDeReparto, faltaParaEnvioGratis, fechaPrevista, MODOS_ENTREGA } from '../shared/entrega.ts';
import { costo, ordenar } from '../shared/ranking.ts';
import { POR_VENCER_DIAS } from '../shared/reglas.ts';
import { ProductImage } from './ProductArt';
import { Badge, cx, type Tono } from './kit';
import { DIA, fecha, fechaDia, hace, pct, plural, soles } from './format';

export const ETAPAS: Record<Stage, { texto: string; tono: Tono }> = {
  por_aceptar: { texto: 'Por aceptar', tono: 'ambar' },
  preparando: { texto: 'Preparando', tono: 'azul' },
  listo: { texto: 'Listo para despacho', tono: 'azul' },
  en_camino: { texto: 'En camino', tono: 'mallki' },
  por_verificar: { texto: 'Por verificar', tono: 'ambar' },
  por_pagar: { texto: 'Por pagar', tono: 'ambar' },
  pagado: { texto: 'Pagado', tono: 'verde' },
  rechazado: { texto: 'Rechazado', tono: 'rojo' },
  cancelado: { texto: 'Cancelado', tono: 'rojo' },
};
export const EtapaBadge = ({ stage }: { stage: Stage }) => <Badge tono={ETAPAS[stage].tono}>{ETAPAS[stage].texto}</Badge>;

/** Días que faltan para que el precio salga del comparador si no se confirma. */
export function diasVigencia(confirmedAt: number | null, vigencia: number, now: number) {
  if (!confirmedAt) return 0;
  return Math.max(0, Math.ceil((confirmedAt + vigencia * DIA - now) / DIA));
}
export function VigenciaBadge({ confirmedAt, vigencia, now }: { confirmedAt: number | null; vigencia: number; now: number }) {
  const quedan = diasVigencia(confirmedAt, vigencia, now);
  if (quedan <= 0) return <Badge tono="rojo" icono={<CircleAlert size={12} aria-hidden />}>Precio vencido</Badge>;
  if (quedan <= POR_VENCER_DIAS) return <Badge tono="ambar" icono={<Clock3 size={12} aria-hidden />}>Por vencer en {plural(quedan, 'día')}</Badge>;
  return <Badge tono="verde" icono={<CircleCheck size={12} aria-hidden />}>Confirmado {hace(confirmedAt, now)}</Badge>;
}

export const textoFlete = (o: { freight?: number | null; free_from?: number | null; delivery_mode?: string | null }) => {
  if (o.delivery_mode === 'recojo') return 'Recojo en el local: sin flete';
  if (!o.freight) return 'Entrega incluida';
  return o.free_from != null ? `Flete ${soles(o.freight)}; gratis desde ${soles(o.free_from)}` : `Flete ${soles(o.freight)}`;
};

function Fila({ icono, k, children }: { icono: ReactNode; k: string; children: ReactNode }) {
  return <div className="flex gap-2.5 py-1.5">
    <span className="mt-0.5 shrink-0 text-mallki-500" aria-hidden>{icono}</span>
    <dt className="w-[104px] shrink-0 text-[13px] text-piedra">{k}</dt>
    <dd className="min-w-0 flex-1 text-[13.5px]">{children}</dd>
  </div>;
}

/** Ficha de despacho de una oferta para una cantidad concreta. */
export function FichaDespacho({ offer, product, qty, now, muesca = '#F4F6F3', cabecera = true }: {
  offer: Offer; product?: Product | null; qty: number; now: number; muesca?: string; cabecera?: boolean;
}) {
  const f = ficha(offer.product_id);
  const c = costo(offer, qty);
  const falta = faltaParaEnvioGratis(c.subtotal, offer);
  const llega = fechaPrevista(now, offer.delivery_hours, offer);
  const medida = precioPorMedida(offer.price, offer.product_id, offer);
  const minDias = product?.min_shelf_days ?? offer.min_shelf_days;
  return <div className="tarjeta overflow-hidden" style={{ ['--muesca' as string]: muesca }}>
    {cabecera && <div className="flex gap-3 bg-mallki-900 p-4 text-blanco">
      <ProductImage product={offer.product_id} offerId={offer.id} hasPhoto={offer.has_photo} size={64} className="bg-blanco" />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] text-mallki-200">Ficha de despacho</p>
        <p className="truncate font-titulo text-[17px] font-semibold">{offer.product}</p>
        <p className="text-[13px] text-mallki-100">{offer.pack}{offer.brand ? `, marca ${offer.brand}` : ''}</p>
      </div>
    </div>}
    <dl className="px-4 py-2">
      <Fila icono={<PackageCheck size={16} />} k="Cómo llega">{f?.comoLlega}{offer.packing_note ? <span className="block text-[13px] text-piedra">{offer.packing_note}</span> : null}</Fila>
      <Fila icono={<Scale size={16} />} k="Cantidad">{plural(qty, (f?.empaque || 'unidad'), f?.empaque === 'galonera' ? 'galoneras' : undefined)}, {(offer.weight_kg * qty).toLocaleString('es-PE', { maximumFractionDigits: 1 })} kg aprox.</Fila>
      <Fila icono={<Truck size={16} />} k="Entrega">{MODOS_ENTREGA[offer.delivery_mode || 'reparto_propio']}<span className="block text-[13px] text-piedra">Reparte {diasDeReparto(offer.delivery_days)}, {offer.window_text}. Pedidos hasta las {offer.cutoff_hour}:00 salen en el plazo.</span></Fila>
      <Fila icono={<CalendarClock size={16} />} k="Llega"><strong>{fechaDia(llega)}</strong><span className="text-piedra"> (plazo {offer.delivery_hours} h)</span></Fila>
      <Fila icono={<Wallet size={16} />} k="Flete">{c.flete ? soles(c.flete) : <span className="font-semibold text-verde">{offer.delivery_mode === 'recojo' ? 'Sin flete (recojo)' : 'Sin costo'}</span>}
        {!!falta && falta > 0 && <span className="block text-[13px] text-piedra">Te faltan {soles(falta)} para envío gratis.</span>}
        {c.bajoMinimo && <span className="block text-[13px] font-semibold text-ambar">Pedido mínimo del proveedor: {soles(offer.min_order)}.</span>}</Fila>
      <Fila icono={<ShieldCheck size={16} />} k="Vencimiento">{minDias ? <>
        {offer.lot_expiry ? <>Lote {offer.lot_code} vence el <strong>{fecha(offer.lot_expiry)}</strong> {new Date(offer.lot_expiry * 1000).getUTCFullYear()}</> : 'Se registra el lote al preparar'}
        <span className="block text-[13px] text-piedra">Debe llegar con al menos {minDias} días de vida útil; se verifica al recibir.</span>
      </> : 'Producto sin fecha de vencimiento'}</Fila>
      <Fila icono={<BadgeCheck size={16} />} k="Pago">Directo al proveedor, después de verificar. {offer.payment_methods?.split(',').join(', ')}</Fila>
    </dl>
    <div className="talon mx-0 flex items-end justify-between gap-3 px-4 py-3">
      <div className="text-[13px] text-piedra">
        {qty} × {soles(offer.price)}{c.flete ? ` + flete ${soles(c.flete)}` : ''}
        {medida && <span className="block">Equivale a {soles(medida.valor)} por {medida.medida}</span>}
      </div>
      <div className="text-right">
        <p className="text-[12px] text-piedra">Total puesto en tu local</p>
        <p className="precio text-[22px]">{soles(c.total)}</p>
      </div>
    </div>
  </div>;
}

export interface Razon { ok: boolean; texto: ReactNode; detalle?: ReactNode }

/** Todas las razones, a favor y en contra, de la posición de una oferta. */
export function razones(offer: Offer, ofertas: readonly Offer[], qty: number, now: number, vigencia: number) {
  const orden = ordenar(ofertas, qty);
  const posicion = orden.findIndex((o) => o.id === offer.id) + 1;
  const c = costo(offer, qty);
  const otras = orden.filter((o) => o.id !== offer.id);
  const rival = posicion === 1 ? otras[0] : orden[0];
  const diferencia = rival ? costo(rival, qty).total - c.total : 0;
  const llega = fechaPrevista(now, offer.delivery_hours, offer);
  const primeraLlegada = Math.min(...ofertas.map((o) => fechaPrevista(now, o.delivery_hours, o)));
  const barato = Math.min(...ofertas.map((o) => costo(o, qty).total));
  const s = offer.stats;
  const quedan = diasVigencia(offer.confirmed_at, vigencia, now);
  const favor: Razon[] = [];
  const contra: Razon[] = [];
  const di = (ok: boolean, texto: ReactNode, detalle?: ReactNode) => (ok ? favor : contra).push({ ok, texto, detalle });

  if (c.sinStock) di(false, 'No tiene stock para tu cantidad', `Declara ${plural(offer.stock || 0, 'unidad', 'unidades')} disponibles.`);
  if (c.total === barato) di(true, 'Menor costo total puesto en tu local', rival ? `${soles(c.total)} con flete. ${diferencia > 0 ? `${soles(diferencia)} menos que ${rival.supplier}.` : 'Empata en precio.'}` : `${soles(c.total)} con flete.`);
  else di(false, `Cuesta ${soles(c.total - barato)} más que la opción más barata`, `Total con flete: ${soles(c.total)}.`);
  if (llega === primeraLlegada) di(true, 'Es la entrega más pronta', `Llega ${fechaDia(llega)}, ${offer.window_text}.`);
  else di(false, `Llega después: ${fechaDia(llega)}`, `La opción más rápida llega ${fechaDia(primeraLlegada)}.`);
  if (!c.flete) di(true, offer.delivery_mode === 'recojo' ? 'Sin flete porque recoges en su local' : 'Entrega sin costo para esta compra', textoFlete(offer));
  else di(false, `Cobra flete de ${soles(c.flete)}`, offer.free_from != null ? `Gratis desde ${soles(offer.free_from)}.` : undefined);
  if (c.bajoMinimo) di(false, 'Tu compra está bajo el pedido mínimo', `Mínimo ${soles(offer.min_order)}${offer.min_qty > 1 ? ` o ${offer.min_qty} unidades` : ''}.`);
  if (s.received >= 5) {
    if ((s.on_time_pct ?? 0) >= 90) di(true, `Cumple la fecha en ${pct(s.on_time_pct)} de sus entregas`, `Sobre ${plural(s.received, 'entrega verificada', 'entregas verificadas')}.`);
    else di(false, `Solo ${pct(s.on_time_pct)} de entregas a tiempo`, `Sobre ${plural(s.received, 'entrega verificada', 'entregas verificadas')}.`);
    if ((s.conform_pct ?? 0) >= 95) di(true, `Llega conforme en ${pct(s.conform_pct)} de los casos`, 'Cantidad, estado y vencimiento verificados por compradores.');
    else di(false, `Conforme solo en ${pct(s.conform_pct)} de las entregas`, 'Revisa bien al recibir.');
  } else di(false, 'Todavía tiene pocas entregas registradas', `${plural(s.received, 'entrega verificada', 'entregas verificadas')} en Mallki.`);
  if (s.ratings) {
    const bueno = (s.average ?? 0) >= 4;
    di(bueno, `Calificación ${s.average?.toFixed(1)} de 5`, `${plural(s.ratings, 'opinión', 'opiniones')} de compradores.`);
  }
  if (s.claims90) di(false, `${plural(s.claims90, 'reclamo')} en 90 días`, s.open_claims ? `${plural(s.open_claims, 'abierto')}.` : 'Todos cerrados.');
  else di(true, 'Sin reclamos en los últimos 90 días');
  if (quedan > POR_VENCER_DIAS) di(true, `Precio vigente: confirmado ${hace(offer.confirmed_at, now)}`, `Se mantiene ${plural(quedan, 'día')} más sin reconfirmar.`);
  else di(false, `Precio por vencer en ${plural(quedan, 'día')}`, 'Si no lo confirma, sale del comparador. Al pedir, el precio queda congelado.');
  if (offer.lot_expiry && offer.min_shelf_days) {
    const dias = Math.floor((offer.lot_expiry - now) / DIA);
    di(dias >= offer.min_shelf_days, `Lote con ${plural(dias, 'día')} de vida útil`, `El mínimo exigido es ${offer.min_shelf_days} días.`);
  }
  if (offer.stock != null && !c.sinStock) di(offer.stock >= qty * 3, offer.stock >= qty * 3 ? `Stock declarado: ${offer.stock}` : `Poco stock: quedan ${offer.stock}`);
  if (offer.ruc) di(true, 'Proveedor verificado por curaduría', `RUC ${offer.ruc}${offer.sanitary_registry ? `, ${offer.sanitary_registry}` : ''}.`);
  if (offer.returns_policy) di(true, 'Política de cambios publicada', offer.returns_policy);
  if (offer.weekly_capacity && offer.weekly_orders >= offer.weekly_capacity) di(false, 'Su capacidad semanal está completa', `${offer.weekly_orders} de ${offer.weekly_capacity} pedidos.`);

  return { posicion, total: orden.length, costo: c, favor, contra, rival, diferencia };
}

export function PorQue({ offer, ofertas, qty, now, vigencia }: { offer: Offer; ofertas: readonly Offer[]; qty: number; now: number; vigencia: number }) {
  const r = razones(offer, ofertas, qty, now, vigencia);
  return <div>
    <p className="text-[13.5px]">
      Está en el <strong>puesto {r.posicion} de {r.total}</strong> para {plural(qty, 'unidad', 'unidades')}. El orden es por costo total puesto en tu local, luego plazo y luego confirmación más reciente. <Link className="enlace" to="/identidad">Nadie paga por subir.</Link>
    </p>
    <div className="mt-3 grid gap-4 sm:grid-cols-2">
      {[{ titulo: `A favor (${r.favor.length})`, lista: r.favor, ok: true }, { titulo: `A tener en cuenta (${r.contra.length})`, lista: r.contra, ok: false }].map((col) => <div key={col.titulo}>
        <h4 className="mb-1.5 text-[13.5px] font-semibold">{col.titulo}</h4>
        {!col.lista.length && <p className="text-[13px] text-piedra">Nada que advertir.</p>}
        <ul className="space-y-2">
          {col.lista.map((x, i) => <li key={i} className="flex gap-2">
            {col.ok ? <CircleCheck size={16} className="mt-0.5 shrink-0 text-verde" aria-label="A favor" /> : <CircleAlert size={16} className="mt-0.5 shrink-0 text-ambar" aria-label="A tener en cuenta" />}
            <span className="min-w-0 text-[13.5px]"><span className="font-medium">{x.texto}</span>{x.detalle && <span className={cx('block text-[12.5px] text-piedra')}>{x.detalle}</span>}</span>
          </li>)}
        </ul>
      </div>)}
    </div>
  </div>;
}
