import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Camera, ChevronLeft, Phone, Printer, RefreshCw, ShieldCheck, Star, Truck } from 'lucide-react';
import { api } from '../api';
import type { Group, Order, Stage } from '../types';
import { emitir, useAction, useAviso, useLoad, usePulso, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Dato, Field, Linea, Mas, Modal, Nota, PageHeader, Stepper, Vacio, cx, type Hito } from '../ui/kit';
import { DIA, diaISO, faltan, fecha, fechaDia, fechaHora, numero, plural, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { EtapaBadge } from '../ui/delivery';
import { codificarFoto, FORMATOS_FOTO } from '../ui/photo';
import { MODOS_ENTREGA } from '../shared/entrega.ts';
import { HORAS_AUTOCONFORME } from '../shared/reglas.ts';

export const PROBLEMAS: Record<string, string> = { vencido: 'Está vencido', vida_corta: 'Vida útil menor a la mínima', danado: 'Dañado o roto', distinto: 'No es lo que pedí', faltante: 'Falta parte' };

export function hitosDespacho(g: Group, o: Order): Hito[] {
  const orden: Stage[] = ['por_aceptar', 'preparando', 'listo', 'en_camino', 'por_verificar', 'por_pagar', 'pagado'];
  if (g.stage === 'cancelado') return [{ titulo: 'Pedido', estado: 'hecho', detalle: fecha(o.created_at) }, { titulo: 'Cancelado', estado: 'mal', detalle: fecha(g.cancelled_at) }];
  const paso = g.stage === 'rechazado' ? 5 : orden.indexOf(g.stage);
  const marca = (i: number): Hito['estado'] => (i < paso ? 'hecho' : i === paso ? 'actual' : 'pendiente');
  return [
    { titulo: 'Pedido', estado: 'hecho', detalle: fecha(o.created_at) },
    { titulo: 'Aceptado', estado: g.accepted_at ? 'hecho' : paso === 0 ? 'actual' : 'pendiente', detalle: g.accepted_at ? fecha(g.accepted_at) : 'Esperando' },
    { titulo: 'Preparado', estado: g.ready_at || paso > 2 ? 'hecho' : g.accepted_at ? 'actual' : 'pendiente', detalle: g.ready_at ? fecha(g.ready_at) : undefined },
    { titulo: 'En camino', estado: g.delivered_at || paso > 3 ? 'hecho' : paso === 3 ? 'actual' : 'pendiente', detalle: g.dispatched_at ? fecha(g.dispatched_at) : undefined },
    { titulo: g.stage === 'rechazado' ? 'Rechazado' : 'Verificado', estado: g.stage === 'rechazado' ? 'mal' : g.received_at ? 'hecho' : marca(4), detalle: g.received_at ? fecha(g.received_at) : undefined },
    { titulo: 'Pagado', estado: g.paid_at ? 'hecho' : g.stage === 'por_pagar' ? 'actual' : 'pendiente', detalle: g.paid_at ? fecha(g.paid_at) : undefined },
  ];
}

const FILTROS = [
  { id: 'todos', label: 'Todos', etapas: null },
  { id: 'pendientes', label: 'Pendientes', etapas: ['por_aceptar', 'preparando', 'listo'] },
  { id: 'camino', label: 'En camino', etapas: ['en_camino'] },
  { id: 'verificar', label: 'Por verificar', etapas: ['por_verificar'] },
  { id: 'pagar', label: 'Por pagar', etapas: ['por_pagar'] },
  { id: 'listos', label: 'Pagados', etapas: ['pagado'] },
  { id: 'problemas', label: 'Con problemas', etapas: ['rechazado', 'cancelado'] },
] as const;
type Filtro = typeof FILTROS[number]['id'];

export default function BuyerOrders() {
  useTitulo('Pedidos');
  const pulso = usePulso(25);
  const orders = useLoad<Order[]>('/buyer/orders', pulso);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [limite, setLimite] = useState(10);
  if (!orders.data) return <Cargando error={orders.error} />;
  const despachos = orders.data.flatMap((o) => o.groups.map((g, i) => ({ o, g, envio: o.groups.length > 1 ? `Envío ${i + 1} de ${o.groups.length}` : null })));
  const cuenta = (f: typeof FILTROS[number]) => (f.etapas ? despachos.filter(({ g }) => (f.etapas as readonly string[]).includes(g.stage) || (f.id === 'problemas' && g.claim && !g.claim.closed_at)).length : despachos.length);
  const actual = FILTROS.find((f) => f.id === filtro)!;
  const visibles = despachos.filter(({ g }) => !actual.etapas || (actual.etapas as readonly string[]).includes(g.stage) || (filtro === 'problemas' && g.claim && !g.claim.closed_at));
  const ahoraS = Math.floor(Date.now() / 1000);
  return <div>
    <PageHeader titulo="Mis pedidos" bajada="Cada proveedor despacha por separado. Aquí sigues cada envío, verificas lo que llega y pagas directo." />
    <Chips label="Filtrar por estado" value={filtro} onChange={(f: Filtro) => { setFiltro(f); setLimite(10); }} items={FILTROS.map((f) => ({ id: f.id, label: `${f.label} (${cuenta(f)})` }))} />
    <div className="mt-4 space-y-3">
      {!visibles.length && <Vacio icono={<Truck size={22} />} titulo="No hay pedidos en este estado" accion={<Link className="btn-primario" to="/catalogo">Ir al catálogo</Link>} />}
      {visibles.slice(0, limite).map(({ o, g, envio }) => {
        const atrasado = g.promised_at && !g.delivered_at && !g.cancelled_at && g.promised_at < ahoraS;
        return <Link key={`${o.id}-${g.id}`} to={`/pedidos/${o.id}`} className="tarjeta grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 p-4 transition-shadow hover:shadow-alzada">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-titulo text-[15px] font-semibold">Pedido {numero(o.id)}</p>
              {envio && <span className="text-[12.5px] text-piedra">{envio}</span>}
              <EtapaBadge stage={g.stage} />
              {atrasado && <Badge tono="rojo" icono={<AlertTriangle size={11} aria-hidden />}>Atrasado</Badge>}
              {g.claim && !g.claim.closed_at && <Badge tono="rojo">Reclamo abierto</Badge>}
            </div>
            <p className="mt-0.5 truncate text-[13px]">{g.name}</p>
            <p className="truncate text-[12.5px] text-piedra">{g.items.map((i) => `${i.quantity} × ${i.product}`).join(', ')}</p>
          </div>
          <div className="text-right">
            <p className="precio text-[17px]">{soles(g.subtotal + g.freight)}</p>
            <p className="text-[12.5px] text-piedra">{g.cancelled_at ? `Cancelado ${fecha(g.cancelled_at)}` : g.delivered_at ? `Recibido ${fecha(g.received_at ?? g.delivered_at)}` : `Llega ${fechaDia(g.promised_at)}`}</p>
          </div>
          <div className="col-span-2 min-w-0"><Linea horizontal hitos={hitosDespacho(g, o)} /></div>
        </Link>;
      })}
      <Mas quedan={visibles.length - limite} onClick={() => setLimite((n) => n + 15)} />
    </div>
  </div>;
}

export function OrderDetail() {
  const { id } = useParams();
  useTitulo(`Pedido ${id}`);
  const { account } = useSesion();
  const navigate = useNavigate();
  const [v, setV] = useState(0);
  const pulso = usePulso(25);
  const order = useLoad<Order>(`/buyer/orders/${id}`, `${v}-${pulso}`);
  const { busy, run } = useAction();
  const avisar = useAviso();
  const recargar = () => { setV((x) => x + 1); emitir('alertas'); };
  if (!order.data) return <Cargando error={order.error} />;
  const o = order.data;
  const repetir = () => void run(async () => {
    const r = await api<{ added: number; missing: number }>(`/buyer/orders/${o.id}/repeat`, {});
    emitir('carrito');
    navigate('/carrito');
    if (r.missing) avisar(`${plural(r.missing, 'producto')} ya no tiene oferta vigente y no se agregó.`, true);
  }, 'Productos agregados al carrito.');
  return <div>
    <Link to="/pedidos" className="btn-texto btn-chico no-imprimir -ml-2 mb-2"><ChevronLeft size={16} aria-hidden />Mis pedidos</Link>
    <PageHeader titulo={`Pedido ${numero(o.id)}`} bajada={`Hecho el ${fechaHora(o.created_at)}${o.mancha_id ? ', adjudicado en compra en mancha' : ''}.`}
      acciones={<><button type="button" className="btn-secundario no-imprimir" onClick={() => window.print()}><Printer size={16} aria-hidden />Imprimir</button>
        <button type="button" className="btn-primario no-imprimir" onClick={repetir} disabled={busy}><RefreshCw size={16} aria-hidden />Pedir otra vez</button></>} />
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-4">
        {o.groups.map((g) => <Despacho key={g.id} o={o} g={g} onCambio={recargar} />)}
      </div>
      <aside className="space-y-4">
        <Card>
          <h3 className="mb-1">Entrega</h3>
          <dl>
            <Dato k="Dirección">{o.address || 'No registrada'}</Dato>
            <Dato k="Recibe">{o.receiver || account?.name}</Dato>
            {o.phone && <Dato k="Teléfono">{o.phone}</Dato>}
            {o.window_text && <Dato k="Horario">{o.window_text}</Dato>}
            {o.payment_method && <Dato k="Pago previsto">{o.payment_method}</Dato>}
            {o.notes && <Dato k="Nota">{o.notes}</Dato>}
          </dl>
        </Card>
        <Card>
          <h3 className="mb-1">Resumen</h3>
          <dl>
            <Dato k="Productos">{soles(o.total)}</Dato>
            <Dato k="Flete">{o.freight ? soles(o.freight) : 'Sin costo'}</Dato>
            <Dato k="Total pedido"><strong className="precio text-[17px]">{soles(o.grand_total)}</strong></Dato>
            <Dato k="Costo para ti por usar Mallki">S/ 0.00</Dato>
          </dl>
          <p className="mt-2 text-[12px] text-piedra">El proveedor paga a Mallki 2.5 % de lo que aceptes, sin contar el flete.</p>
        </Card>
      </aside>
    </div>
  </div>;
}

function Despacho({ o, g, onCambio }: { o: Order; g: Group; onCambio: () => void }) {
  const [modal, setModal] = useState<'recibir' | 'pagar' | 'reclamar' | 'cancelar' | null>(null);
  const now = Math.floor(Date.now() / 1000);
  const atrasado = !!(g.promised_at && !g.delivered_at && !g.cancelled_at && g.promised_at < now);
  const limite = g.delivered_at ? g.delivered_at + HORAS_AUTOCONFORME * 3600 : null;
  const cerrar = () => setModal(null);
  const listo = () => { cerrar(); onCambio(); };
  return <Card className="!p-0 overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linea px-4 py-3 sm:px-5">
      <div>
        <Link to={`/proveedores/${g.id}`} className="font-titulo text-[17px] font-semibold hover:underline">{g.name}</Link>
        <p className="text-[12.5px] text-piedra">{MODOS_ENTREGA[g.delivery_mode] ?? g.delivery_mode}. Plazo ofrecido: {g.delivery_hours} h.</p>
      </div>
      <div className="flex items-center gap-2">
        {atrasado && <Badge tono="rojo">Atrasado</Badge>}
        <EtapaBadge stage={g.stage} />
      </div>
    </div>
    <div className="px-4 py-4 sm:px-5">
      <Linea horizontal hitos={hitosDespacho(g, o)} />
      <div className="mt-3 space-y-2">
        {g.stage === 'por_aceptar' && <Nota tono="azul">El proveedor debe aceptar tu pedido. Fecha prevista: <strong>{fechaDia(g.promised_at)}</strong>.</Nota>}
        {['preparando', 'listo', 'en_camino'].includes(g.stage) && !atrasado && <Nota tono="azul" titulo={`Llega ${fechaDia(g.promised_at)}`}>{g.stage === 'en_camino' ? 'Ya salió. Ten a la mano el celular para verificar al recibir.' : 'El proveedor lo está preparando con lote y vencimiento registrados.'}</Nota>}
        {atrasado && <Nota tono="rojo" titulo="Se pasó la fecha prometida">Prometió {fechaDia(g.promised_at)}. Puedes llamar al proveedor, abrir un reclamo o pedir ayuda.</Nota>}
        {g.stage === 'por_verificar' && <Nota tono="ambar" titulo="Verifica antes de pagar">Cuenta los bultos y lee la fecha de vencimiento. Si no respondes en {faltan(limite, now)}, la entrega queda como conforme.</Nota>}
        {g.reception === 'parcial' && <Nota tono="ambar" titulo="Entrega parcial">Pagas solo lo aceptado: {soles(g.payable)}.</Nota>}
        {g.reception === 'rechazado' && <Nota tono="rojo" titulo="Entrega rechazada">No pagas nada de este despacho. El reclamo está registrado.</Nota>}
        {g.auto_conform ? <Nota tono="azul">Quedó conforme automáticamente al pasar {HORAS_AUTOCONFORME} horas sin respuesta.</Nota> : null}
        {g.lot_mismatch ? <Nota tono="ambar" titulo="El lote no coincide">La fecha del empaque difiere de la declarada por el proveedor. Mallki lo revisa en su auditoría de lotes.</Nota> : null}
        {g.cancelled_at && <Nota tono="rojo" titulo="Despacho cancelado">{g.cancel_reason}</Nota>}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="tabla min-w-[520px]">
          <thead><tr><th>Producto</th><th>Cantidad</th><th>Lote y vencimiento</th><th className="text-right">Importe</th></tr></thead>
          <tbody>{g.items.map((i) => <tr key={i.id}>
            <td><div className="flex items-center gap-2.5">
              <ProductArt product={i.product_id} size={40} />
              <div><Link to={`/catalogo/${i.product_id}`} className="font-medium hover:underline">{i.product}</Link>
                <p className="text-[12px] text-piedra">{i.pack}{i.brand ? `, ${i.brand}` : ''}</p><p className="text-[11.5px] text-piedra">{i.sku}</p></div>
            </div></td>
            <td className="cifra">{i.quantity} × {soles(i.price)}{i.accepted_qty !== null && i.accepted_qty < i.quantity && <span className="block text-[12px] font-semibold text-rojo">Aceptaste {i.accepted_qty}. {i.issue ? PROBLEMAS[i.issue] : ''}</span>}</td>
            <td className="text-[12.5px]">{i.min_shelf_days ? <>
              {i.lot_code ? <span className="block">Lote {i.lot_code}, vence {fecha(i.expiry)} {i.expiry ? new Date(i.expiry * 1000).getUTCFullYear() : ''}</span> : <span className="block text-piedra">Se registra al preparar</span>}
              {i.seen_expiry ? <span className="block text-piedra">En el empaque: {fecha(i.seen_expiry)} {new Date(i.seen_expiry * 1000).getUTCFullYear()}</span> : <span className="block text-piedra">Mínimo {i.min_shelf_days} días al llegar</span>}
            </> : <span className="text-piedra">No vence</span>}</td>
            <td className="cifra text-right font-semibold">{soles(i.price * i.quantity)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap justify-end gap-x-6 gap-y-1 text-[13px]">
        <span className="text-piedra">Flete: {g.freight ? soles(g.freight) : 'sin costo'}</span>
        <span>Total del despacho: <strong className="cifra">{soles(g.subtotal + g.freight)}</strong></span>
        {g.received_at && g.payable !== g.subtotal + g.freight && <span className="font-semibold text-ambar">A pagar: {soles(g.payable)}</span>}
      </div>

      {g.claim && <ReclamoVista g={g} />}

      <div className="no-imprimir mt-4 flex flex-wrap gap-2">
        {!g.cancelled_at && g.status >= 2 && !g.received_at && <button type="button" className="btn-primario" onClick={() => setModal('recibir')}><ShieldCheck size={17} aria-hidden />Verificar recepción</button>}
        {g.received_at && !g.paid_at && g.payable > 0 && <button type="button" className="btn-primario" onClick={() => setModal('pagar')}>Registrar pago de {soles(g.payable)}</button>}
        {!g.cancelled_at && !g.claim && (g.status >= 2 || g.received_at || atrasado) && <button type="button" className="btn-secundario" onClick={() => setModal('reclamar')}>Reclamar</button>}
        {!g.cancelled_at && !g.accepted_at && <button type="button" className="btn-texto" onClick={() => setModal('cancelar')}>Cancelar este despacho</button>}
        {g.supplier_phone && <a className="btn-texto" href={`tel:${g.supplier_phone.replace(/\s/g, '')}`}><Phone size={15} aria-hidden />{g.supplier_phone}</a>}
      </div>
      {g.paid_at && <p className="mt-3 text-[13px] text-piedra">Pagado el {fechaHora(g.paid_at)} por {g.paid_method}{g.paid_ref ? `, operación ${g.paid_ref}` : ''}.</p>}
      {g.received_at && g.reception !== 'rechazado' && <Calificacion o={o} g={g} onCambio={onCambio} />}
    </div>
    {modal === 'recibir' && <Recepcion o={o} g={g} onClose={cerrar} onListo={listo} />}
    {modal === 'pagar' && <Pago o={o} g={g} onClose={cerrar} onListo={listo} />}
    {modal === 'reclamar' && <Reclamo o={o} g={g} atrasado={atrasado} onClose={cerrar} onListo={listo} />}
    {modal === 'cancelar' && <Cancelacion o={o} g={g} onClose={cerrar} onListo={listo} />}
  </Card>;
}

export function ReclamoVista({ g }: { g: Group }) {
  const c = g.claim!;
  return <div className="mt-4 rounded-tarjeta bg-papel p-3.5">
    <div className="flex flex-wrap items-center gap-2">
      <p className="font-semibold">Reclamo</p>
      <Badge tono={c.closed_at ? 'gris' : 'rojo'}>{c.closed_at ? `Cerrado: ${c.resolution ?? 'resuelto'}` : 'Abierto'}</Badge>
      {c.automatic ? <Badge tono="gris">Abierto al verificar</Badge> : null}
      {c.escalated_at && <Badge tono="ambar">Subió a Mallki como excepción</Badge>}
    </div>
    <div className="mt-2">
      <Linea hitos={[
        { titulo: 'Reclamo registrado', estado: 'hecho', detalle: <>{fechaHora(c.opened_at)} {c.description}{c.amount ? ` Monto en disputa: ${soles(c.amount)}.` : ''}</> },
        { titulo: 'Respuesta del proveedor (24 h)', estado: c.responded_at ? 'hecho' : c.closed_at ? 'hecho' : 'actual', detalle: c.response ? <>{c.response}{c.proposal ? ` Propone: ${c.proposal.replace('_', ' ')}.` : ''}</> : c.supplier_deadline ? `Plazo: ${fechaHora(c.supplier_deadline)}` : undefined },
        { titulo: 'Cierre de Mallki (48 h)', estado: c.closed_at ? 'hecho' : c.responded_at ? 'actual' : 'pendiente', detalle: c.closed_at ? <>{c.resolution_note}{c.compensation ? ` Compensación: ${soles(c.compensation)}.` : ''}</> : c.buyer_deadline ? `Antes del ${fechaHora(c.buyer_deadline)}` : undefined },
      ]} />
    </div>
    {c.has_photo ? <a className="enlace mt-2 inline-block text-[13px]" href={`/api/claims/${encodeURIComponent(c.id)}/photo`} target="_blank" rel="noreferrer">Ver foto adjunta</a> : null}
  </div>;
}

function Recepcion({ o, g, onClose, onListo }: { o: Order; g: Group; onClose: () => void; onListo: () => void }) {
  const { busy, run } = useAction();
  const hoy = Math.floor(Date.now() / 1000);
  const [filas, setFilas] = useState(() => g.items.map((i) => ({ id: i.id, recibidos: i.quantity, vence: '', problema: '', aceptados: i.quantity })));
  const [nota, setNota] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const cambiar = (id: string, cambio: Partial<typeof filas[number]>) => setFilas((f) => f.map((x) => (x.id === id ? { ...x, ...cambio } : x)));
  const evaluacion = useMemo(() => g.items.map((i) => {
    const f = filas.find((x) => x.id === i.id)!;
    const vence = f.vence ? Math.floor(Date.parse(`${f.vence}T12:00:00-05:00`) / 1000) : null;
    let motivo = '';
    let aceptados = Math.min(f.recibidos, i.quantity);
    if (vence && vence < hoy) { motivo = 'vencido'; aceptados = 0; }
    else if (vence && i.min_shelf_days && vence < hoy + i.min_shelf_days * DIA) { motivo = 'vida_corta'; aceptados = 0; }
    else if (f.problema) { motivo = f.problema; aceptados = Math.min(f.aceptados, f.recibidos); }
    else if (f.recibidos < i.quantity) motivo = 'faltante';
    const falta = !!i.min_shelf_days && !f.vence && !(f.recibidos === 0);
    return { i, f, motivo, aceptados, falta, dias: vence ? Math.floor((vence - hoy) / DIA) : null, distinta: !!(vence && i.expiry && Math.abs(vence - i.expiry) > DIA) };
  }), [filas, g.items, hoy]);
  const total = evaluacion.reduce((s, e) => s + e.aceptados * e.i.price, 0);
  const pagar = total ? total + g.freight : 0;
  const hayProblema = evaluacion.some((e) => e.aceptados < e.i.quantity);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const photo = hayProblema && foto ? await codificarFoto(foto) : undefined;
      await api(`/buyer/orders/${o.id}/receive`, {
        supplier: g.id,
        items: evaluacion.map(({ i, f, motivo, aceptados }) => ({
          offer_id: i.id,
          expiry_seen: f.vence || undefined,
          ...(motivo && motivo !== 'vencido' && motivo !== 'vida_corta' ? { problem: motivo, accepted_qty: aceptados } : f.recibidos === 0 ? { problem: 'faltante', accepted_qty: 0 } : {}),
        })),
        note: nota, photo,
      });
      onListo();
    }, hayProblema ? 'Recepción registrada. El reclamo se abrió solo.' : 'Recepción conforme. Ya puedes pagar.');
  };
  return <Modal open onClose={onClose} titulo={`Verificar lo que llegó de ${g.name}`} ancho="max-w-2xl">
    <form onSubmit={enviar} id="recepcion" className="space-y-4">
      <p className="text-[13.5px] text-piedra">Revisa con el repartidor presente. Lo vencido o con poca vida útil no se paga.</p>
      {evaluacion.map(({ i, f, motivo, aceptados, falta, dias, distinta }) => <fieldset key={i.id} className="rounded-tarjeta p-3 shadow-tarjeta">
        <legend className="sr-only">{i.product}</legend>
        <div className="flex items-center gap-3">
          <ProductArt product={i.product_id} size={44} />
          <div className="min-w-0 flex-1"><p className="font-semibold">{i.product}</p><p className="text-[12.5px] text-piedra">{i.pack}. Pediste {i.quantity}.{i.lot_code ? ` Lote declarado ${i.lot_code}.` : ''}</p></div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Bultos que llegaron"><Stepper label={`Bultos recibidos de ${i.product}`} value={f.recibidos} max={i.quantity} onChange={(n) => cambiar(i.id, { recibidos: n, aceptados: n })} /></Field>
          {i.min_shelf_days ? <Field label="Vence (según el empaque)">
            <input type="date" className="control" value={f.vence} onChange={(e) => cambiar(i.id, { vence: e.target.value })} required={f.recibidos > 0} min={diaISO(hoy - 400 * DIA)} />
          </Field> : <Field label="Vencimiento"><p className="py-2 text-[13px] text-piedra">No vence</p></Field>}
          <Field label="¿Algún problema?">
            <select className="control" value={f.problema} onChange={(e) => cambiar(i.id, { problema: e.target.value, aceptados: e.target.value ? 0 : f.recibidos })}>
              <option value="">Ninguno</option>
              {['danado', 'distinto', 'faltante'].map((k) => <option key={k} value={k}>{PROBLEMAS[k]}</option>)}
            </select>
          </Field>
        </div>
        {f.problema && <div className="mt-2 flex items-center gap-2 text-[13px]">Acepto <Stepper label={`Unidades aceptadas de ${i.product}`} value={f.aceptados} max={f.recibidos} onChange={(n) => cambiar(i.id, { aceptados: n })} /> de {i.quantity}</div>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {dias !== null && <Badge tono={motivo === 'vencido' || motivo === 'vida_corta' ? 'rojo' : 'verde'}>{dias < 0 ? 'Vencido: no se acepta' : motivo === 'vida_corta' ? `Solo ${dias} días: mínimo ${i.min_shelf_days}` : `Vigente: ${dias} días`}</Badge>}
          {distinta && <Badge tono="ambar">No coincide con la fecha declarada</Badge>}
          {falta && <Badge tono="gris">Falta leer la fecha</Badge>}
          {aceptados < i.quantity && !falta && <Badge tono="ambar">Aceptas {aceptados} de {i.quantity}</Badge>}
        </div>
      </fieldset>)}
      <Field label="Observación (opcional)"><textarea className="control" rows={2} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Por ejemplo: un saco llegó húmedo" /></Field>
      {hayProblema && <Field label="Foto del problema (opcional)" hint="JPG, PNG o WebP. Se reduce antes de enviar.">
        <span className="flex items-center gap-2"><Camera size={18} className="text-piedra" aria-hidden /><input type="file" accept={FORMATOS_FOTO} capture="environment" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} className="text-[13px]" /></span>
      </Field>}
      <div className={cx('flex flex-wrap items-center justify-between gap-3 rounded-tarjeta p-3.5', hayProblema ? 'bg-ambar-suave' : 'bg-mallki-50')}>
        <div><p className="text-[12.5px] text-piedra">{hayProblema ? 'Pagarás solo lo aceptado' : 'Todo conforme'}</p><p className="precio text-[22px]">{soles(pagar)}</p></div>
        <button className="btn-primario" disabled={busy || evaluacion.some((e) => e.falta)}>{hayProblema ? 'Registrar y reclamar' : 'Confirmar conforme'}</button>
      </div>
    </form>
  </Modal>;
}

function Pago({ o, g, onClose, onListo }: { o: Order; g: Group; onClose: () => void; onListo: () => void }) {
  const medios = (g.payment_methods || 'Yape').split(',').map((m) => m.trim()).filter(Boolean);
  const [medio, setMedio] = useState(medios[0]);
  const [ref, setRef] = useState('');
  const { busy, run } = useAction();
  return <Modal open onClose={onClose} titulo="Registrar tu pago">
    <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`/buyer/orders/${o.id}/pay`, { supplier: g.id, method: medio, reference: ref }); onListo(); }, 'Pago registrado. El proveedor ya lo ve.'); }} className="space-y-3">
      <div className="rounded-tarjeta bg-mallki-50 p-4 text-center">
        <p className="text-[13px] text-piedra">Paga directamente a {g.name}</p>
        <p className="precio text-[30px]">{soles(g.payable)}</p>
        {g.supplier_phone && <p className="text-[13px]">Celular del proveedor: <strong>{g.supplier_phone}</strong></p>}
      </div>
      <Field label="¿Cómo pagaste?"><select className="control" value={medio} onChange={(e) => setMedio(e.target.value)}>{medios.map((m) => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Número de operación (opcional)"><input className="control" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={40} inputMode="numeric" /></Field>
      <p className="text-[12.5px] text-piedra">Mallki no recibe ni guarda tu dinero. En este prototipo no se mueve dinero real.</p>
      <button className="btn-primario w-full" disabled={busy}>Ya pagué</button>
    </form>
  </Modal>;
}

function Reclamo({ o, g, atrasado, onClose, onListo }: { o: Order; g: Group; atrasado: boolean; onClose: () => void; onListo: () => void }) {
  const [motivo, setMotivo] = useState(atrasado ? 'atraso' : 'calidad');
  const [texto, setTexto] = useState('');
  const [monto, setMonto] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const { busy, run } = useAction();
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const photo = foto ? await codificarFoto(foto) : undefined;
      const amount = monto ? Math.round(Number(monto.replace(',', '.')) * 100) : undefined;
      await api(`/buyer/orders/${o.id}/claim`, { supplier: g.id, reason: motivo, description: texto, amount, photo });
      onListo();
    }, 'Reclamo registrado. El proveedor responde en 24 h y Mallki lo cierra en 48 h.');
  };
  return <Modal open onClose={onClose} titulo={`Reclamar a ${g.name}`}>
    <form onSubmit={enviar} className="space-y-3">
      <Field label="Motivo"><select className="control" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
        {[['atraso', 'No llegó a tiempo'], ['calidad', 'Mala calidad'], ['incompleto', 'Llegó incompleto'], ['distinto', 'No es lo que pedí'], ['cobro', 'Cobro distinto al pedido'], ['otro', 'Otro']].map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select></Field>
      <Field label="¿Qué pasó?"><textarea className="control" rows={3} required minLength={5} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} /></Field>
      <Field label="Monto afectado en soles (opcional)" hint="Si lo dejas vacío se toma el subtotal del despacho."><input className="control" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} pattern="\d+([.,]\d{1,2})?" /></Field>
      <Field label="Foto (opcional)"><input type="file" accept={FORMATOS_FOTO} onChange={(e) => setFoto(e.target.files?.[0] ?? null)} className="text-[13px]" /></Field>
      <button className="btn-primario w-full" disabled={busy}>Enviar reclamo</button>
    </form>
  </Modal>;
}

function Cancelacion({ o, g, onClose, onListo }: { o: Order; g: Group; onClose: () => void; onListo: () => void }) {
  const [motivo, setMotivo] = useState('');
  const { busy, run } = useAction();
  return <Modal open onClose={onClose} titulo="Cancelar este despacho">
    <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`/buyer/orders/${o.id}/cancel`, { supplier: g.id, reason: motivo }); onListo(); }, 'Despacho cancelado.'); }} className="space-y-3">
      <p className="text-[13.5px]">Puedes cancelar porque {g.name} todavía no lo aceptó.</p>
      <Field label="Motivo (opcional)"><input className="control" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} /></Field>
      <button className="btn-peligro w-full" disabled={busy}>Cancelar despacho</button>
    </form>
  </Modal>;
}

function Calificacion({ o, g, onCambio }: { o: Order; g: Group; onCambio: () => void }) {
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const { busy, run } = useAction();
  if (g.rating) return <p className="mt-3 flex items-center gap-1.5 text-[13px] text-piedra">Calificaste con {g.rating.score} <Star size={14} className="fill-maiz-500 text-maiz-500" aria-label="estrellas" />{g.rating.comment ? `: “${g.rating.comment}”` : ''}</p>;
  return <form className="no-imprimir mt-4 rounded-tarjeta bg-papel p-3.5" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`/buyer/orders/${o.id}/rate`, { supplier: g.id, score: nota, comment: comentario }); onCambio(); }, 'Gracias por calificar.'); }}>
    <p className="font-semibold">¿Cómo te fue con {g.name}?</p>
    <p className="text-[12.5px] text-piedra">Tu calificación activa la curaduría: menos de 3.5 pasa al proveedor a revisión.</p>
    <div className="mt-1 flex gap-1" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} estrellas`} onClick={() => setNota(n)} className="rounded p-1">
        <Star size={26} className={n <= nota ? 'fill-maiz-500 text-maiz-500' : 'text-piedra/40'} aria-hidden />
      </button>)}
    </div>
    {nota > 0 && <div className="mt-2 flex flex-col gap-2 sm:flex-row"><input className="control" value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Comentario (opcional)" maxLength={500} aria-label="Comentario" /><button className="btn-primario" disabled={busy}>Enviar</button></div>}
  </form>;
}
