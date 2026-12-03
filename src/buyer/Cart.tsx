import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ShoppingCart, Trash2, Truck } from 'lucide-react';
import { api } from '../api';
import type { Cart, CartGroup, CartItem, Profile } from '../types';
import { emitir, useAction, useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Dato, Field, Meter, Nota, PageHeader, Stepper, Vacio } from '../ui/kit';
import { fechaDia, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { diasDeReparto, faltaParaEnvioGratis, MODOS_ENTREGA } from '../shared/entrega.ts';

export default function CartPage() {
  useTitulo('Carrito');
  const [cart, setCart] = useState<Cart>();
  const inicial = useLoad<Cart>('/buyer/cart');
  const [paso, setPaso] = useState<'carrito' | 'confirmar'>('carrito');
  const { busy, run } = useAction();
  useEffect(() => { if (inicial.data) setCart(inicial.data); }, [inicial.data]);
  if (!cart) return <Cargando error={inicial.error} />;

  const actualizar = (item: CartItem, cantidad: number) => void run(async () => {
    setCart(await api<Cart>('/buyer/cart', { id: item.id, quantity: cantidad, price: item.price, delivery_hours: item.delivery_hours }));
    emitir('carrito');
  });
  const vaciar = () => void run(async () => { setCart(await api<Cart>('/buyer/cart/clear', {})); emitir('carrito'); }, 'Carrito vacío.');
  const ejemplo = () => void run(async () => { setCart(await api<Cart>('/buyer/example', {})); emitir('carrito'); }, 'Cargamos tres productos de ejemplo.');

  if (!cart.items.length) {
    return <div>
      <PageHeader titulo="Carrito" />
      <Vacio icono={<ShoppingCart size={22} />} titulo="Tu carrito está vacío" accion={<div className="flex flex-wrap justify-center gap-2">
        <Link className="btn-primario" to="/catalogo">Ir al catálogo</Link>
        <button type="button" className="btn-secundario" onClick={ejemplo} disabled={busy}>Cargar un carrito de ejemplo</button>
      </div>}>Agrega productos desde el catálogo. Aquí verás el costo total con flete antes de pedir.</Vacio>
    </div>;
  }
  const bloqueos = [
    ...cart.groups.filter((g) => g.min_gap > 0).map((g) => `A ${g.supplier} le faltan ${soles(g.min_gap)} para su pedido mínimo.`),
    ...cart.items.filter((i) => i.no_stock).map((i) => `${i.product} de ${i.supplier}: sin stock suficiente.`),
    ...cart.items.filter((i) => i.short).map((i) => `${i.product}: la cantidad mínima es ${i.min_qty}.`),
    ...cart.items.filter((i) => !i.available).map((i) => `${i.product} de ${i.supplier} ya no está vigente.`),
  ];
  const cambios = cart.items.filter((i) => i.changed);

  return <div>
    <PageHeader titulo={paso === 'carrito' ? 'Carrito' : 'Confirmar pedido'} bajada={paso === 'carrito' ? 'Agrupado por proveedor: cada uno entrega y cobra por separado.' : 'Revisa los datos de entrega. El precio queda congelado al confirmar.'}
      acciones={paso === 'carrito' ? <button type="button" className="btn-texto" onClick={vaciar} disabled={busy}><Trash2 size={15} aria-hidden />Vaciar</button> : <button type="button" className="btn-texto" onClick={() => setPaso('carrito')}><ChevronLeft size={15} aria-hidden />Volver al carrito</button>} />
    {cambios.length > 0 && <Nota tono="ambar" titulo="Cambió un precio o plazo desde que lo agregaste" className="mb-4" accion={<button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => {
      let c = cart;
      for (const i of cambios) c = await api<Cart>('/buyer/cart', { id: i.id, quantity: i.quantity, price: i.price, delivery_hours: i.delivery_hours });
      setCart(c);
    }, 'Precios actualizados.')}>Aceptar nuevos valores</button>}>
      {cambios.map((i) => <span key={i.id} className="block">{i.product}: {i.seen_price !== i.price ? `${soles(i.seen_price)} pasa a ${soles(i.price)}` : `plazo ${i.seen_delivery} h pasa a ${i.delivery_hours} h`}</span>)}
    </Nota>}

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        {paso === 'carrito' ? cart.groups.map((g) => <Grupo key={g.supplier_id} g={g} busy={busy} onCantidad={actualizar} />) : <Confirmar cart={cart} bloqueado={bloqueos.length > 0 || cambios.length > 0} />}
      </div>
      <aside className="lg:sticky lg:top-[76px] lg:self-start">
        <Card>
          <h2 className="mb-2">Resumen</h2>
          <dl>
            <Dato k={plural(cart.items.length, 'producto')}>{soles(cart.totals.subtotal)}</Dato>
            <Dato k="Flete total">{cart.totals.freight ? soles(cart.totals.freight) : <span className="font-semibold text-verde">Sin costo</span>}</Dato>
            <Dato k="Proveedores">{cart.groups.length}</Dato>
            <Dato k="Bultos">{cart.groups.reduce((s, g) => s + g.packages, 0)}, {cart.groups.reduce((s, g) => s + g.weight_kg, 0).toFixed(0)} kg aprox.</Dato>
          </dl>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-semibold">Total puesto en tu local</span>
            <span className="precio text-[26px]">{soles(cart.totals.total)}</span>
          </div>
          <p className="mt-1 text-[12.5px] text-piedra">Pagas a cada proveedor después de verificar lo que llega. Mallki no te cobra nada.</p>
          {bloqueos.length > 0 && <Nota tono="rojo" titulo="Falta corregir" className="mt-3"><ul className="list-disc pl-4">{bloqueos.map((b) => <li key={b}>{b}</li>)}</ul></Nota>}
          {paso === 'carrito' && <button type="button" className="btn-primario btn-grande mt-3 w-full" disabled={bloqueos.length > 0 || cambios.length > 0} onClick={() => { setPaso('confirmar'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Continuar con la entrega</button>}
        </Card>
      </aside>
    </div>
  </div>;
}

function Grupo({ g, busy, onCantidad }: { g: CartGroup; busy: boolean; onCantidad: (i: CartItem, n: number) => void }) {
  const t = g.terms;
  const falta = faltaParaEnvioGratis(g.subtotal, t);
  const meta = g.min_gap > 0 ? t.min_order ?? 0 : t.free_from ?? 0;
  return <Card className="!p-0 overflow-hidden">
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-linea px-4 py-3">
      <div>
        <Link to={`/proveedores/${g.supplier_id}`} className="font-titulo text-[16px] font-semibold hover:underline">{g.supplier}</Link>
        <p className="flex items-center gap-1.5 text-[12.5px] text-piedra"><Truck size={13} aria-hidden />{MODOS_ENTREGA[t.delivery_mode || 'reparto_propio']}. Reparte {diasDeReparto(t.delivery_days)}, {t.window_text}.</p>
      </div>
      <div className="text-right">
        <p className="text-[12px] text-piedra">Llega</p>
        <p className="font-semibold">{fechaDia(g.promised_at)}</p>
      </div>
    </div>
    <ul>
      {g.items.map((i) => <li key={i.id} className="flex gap-3 border-b border-linea/70 px-4 py-3">
        <ProductImage product={i.product_id} offerId={i.id} hasPhoto={i.has_photo} size={60} />
        <div className="min-w-0 flex-1">
          <Link to={`/catalogo/${i.product_id}`} className="font-semibold hover:underline">{i.product}</Link>
          <p className="text-[12.5px] text-piedra">{i.pack}{i.brand ? `, ${i.brand}` : ''}. {soles(i.price)} c/u.</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {i.changed && <Badge tono="ambar" icono={<AlertTriangle size={11} aria-hidden />}>Cambió</Badge>}
            {i.no_stock && <Badge tono="rojo">Quedan {i.stock}</Badge>}
            {i.short && <Badge tono="ambar">Mínimo {i.min_qty}</Badge>}
            {!i.available && <Badge tono="rojo">Ya no vigente</Badge>}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Stepper label={`Cantidad de ${i.product}`} value={i.quantity} min={1} disabled={busy} onChange={(n) => onCantidad(i, n)} />
            <button type="button" className="btn-texto btn-chico text-piedra" onClick={() => onCantidad(i, 0)} disabled={busy} aria-label={`Quitar ${i.product}`}><Trash2 size={15} aria-hidden />Quitar</button>
          </div>
        </div>
        <p className="precio shrink-0 text-[17px]">{soles(i.price * i.quantity)}</p>
      </li>)}
    </ul>
    <div className="space-y-2 px-4 py-3">
      {(g.min_gap > 0 || (falta !== null && falta > 0)) && <div>
        <p className="mb-1 text-[12.5px]">{g.min_gap > 0 ? <span className="font-semibold text-ambar">Te faltan {soles(g.min_gap)} para el pedido mínimo de {soles(t.min_order)}.</span> : <>Agrega {soles(falta)} y la entrega te sale gratis.</>}</p>
        <Meter value={g.subtotal} max={meta || 1} tono={g.min_gap > 0 ? 'ambar' : 'mallki'} label="Avance hacia el mínimo" />
      </div>}
      <div className="flex flex-wrap justify-between gap-2 text-[13px]">
        <span className="text-piedra">Subtotal {soles(g.subtotal)}, flete {g.freight ? soles(g.freight) : 'sin costo'}. {plural(g.packages, 'bulto')}, {g.weight_kg.toFixed(0)} kg.</span>
        <span className="font-semibold">{soles(g.total)}</span>
      </div>
      <p className="text-[12px] text-piedra">Cambios: {t.returns_policy} {t.packing_note ? `Embalaje: ${t.packing_note}` : ''}</p>
    </div>
  </Card>;
}

function Confirmar({ cart, bloqueado }: { cart: Cart; bloqueado: boolean }) {
  const { account } = useSesion();
  const perfil = useLoad<Profile | null>('/buyer/profile');
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const clave = useRef(crypto.randomUUID());
  const [f, setF] = useState({ address: '', receiver: account?.name ?? '', phone: '', window: '8:00 a 11:00', payment_method: 'Al verificar la entrega', notes: '' });
  useEffect(() => {
    if (perfil.data) setF((x) => ({ ...x, address: perfil.data?.address || x.address, receiver: perfil.data?.receiver || x.receiver, phone: perfil.data?.phone || x.phone, window: perfil.data?.window_text || x.window }));
  }, [perfil.data]);
  const c = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await api<{ id: number }>('/buyer/checkout', { key: clave.current, version: cart.version, ...f });
      emitir('carrito');
      emitir('alertas');
      navigate(`/pedidos/${r.id}`);
    }, 'Pedido enviado a los proveedores.');
  };
  return <form onSubmit={enviar} className="space-y-4">
    <Card>
      <h2 className="mb-3">¿Dónde y a quién entregamos?</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Dirección de entrega" className="sm:col-span-2"><input className="control" value={f.address} onChange={c('address')} required minLength={5} maxLength={200} autoComplete="street-address" /></Field>
        <Field label="Quién recibe"><input className="control" value={f.receiver} onChange={c('receiver')} required minLength={2} maxLength={80} /></Field>
        <Field label="Celular de quien recibe"><input className="control" value={f.phone} onChange={c('phone')} maxLength={30} inputMode="tel" /></Field>
        <Field label="Horario en que pueden recibir"><input className="control" value={f.window} onChange={c('window')} maxLength={60} /></Field>
        <Field label="¿Cómo pagarás?"><select className="control" value={f.payment_method} onChange={c('payment_method')}>
          {['Al verificar la entrega', 'Yape', 'Plin', 'Transferencia', 'Efectivo al recibir'].map((m) => <option key={m}>{m}</option>)}
        </select></Field>
        <Field label="Indicaciones (opcional)" className="sm:col-span-2"><textarea className="control" rows={2} value={f.notes} onChange={c('notes')} maxLength={300} placeholder="Por ejemplo: tocar la puerta lateral" /></Field>
      </div>
    </Card>
    <Card>
      <h2 className="mb-2">Lo que pasará después</h2>
      <ol className="space-y-2 text-[13.5px]">
        {['Cada proveedor acepta y confirma la fecha.', 'Antes de despachar registra el lote y el vencimiento.', 'Al recibir, verificas cantidad, estado y fecha. Lo que no cumpla no se paga.', 'Pagas directo al proveedor y lo calificas.'].map((t, i) => <li key={t} className="flex gap-2.5"><span className="precio grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mallki-600 text-[11px] text-blanco">{i + 1}</span>{t}</li>)}
      </ol>
      <ul className="mt-3 space-y-1 border-t border-linea pt-3 text-[13px]">
        {cart.groups.map((g) => <li key={g.supplier_id} className="flex justify-between gap-3"><span>{g.supplier}, llega {fechaDia(g.promised_at)}</span><span className="cifra font-semibold">{soles(g.total)}</span></li>)}
      </ul>
    </Card>
    <button className="btn-primario btn-grande w-full" disabled={busy || bloqueado}>Confirmar pedido por {soles(cart.totals.total)}</button>
  </form>;
}
