// Pedidos del proveedor: aceptar, registrar lote y vencimiento, despachar, reprogramar y responder reclamos.
import { useState, type FormEvent } from 'react';
import { CalendarClock, Check, ClipboardList, MapPin, Phone, Printer, Truck, User, X } from 'lucide-react';
import { api } from '../api';
import type { Group, Order } from '../types';
import { useAction, useLoad, usePulso, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Chips, Field, Linea, Modal, Nota, PageHeader, Vacio, cx, imprimirSolo } from '../ui/kit';
import { DIA, ahora, diaISO, fechaDia, fechaHora, numero, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { EtapaBadge } from '../ui/delivery';
import { hitosDespacho, PROBLEMAS, ReclamoVista } from '../buyer/Orders';

type Filtro = 'accion' | 'camino' | 'cobro' | 'cerrados' | 'todos';
type Fila = { o: Order; g: Group };

const grupoDe = ({ g }: Fila): Filtro => {
  if (['por_aceptar', 'preparando', 'listo'].includes(g.stage) || (g.claim && !g.claim.closed_at && !g.claim.response)) return 'accion';
  if (['en_camino', 'por_verificar'].includes(g.stage)) return 'camino';
  if (g.stage === 'por_pagar') return 'cobro';
  return 'cerrados';
};

export default function SupplierOrdersPage() {
  useTitulo('Pedidos');
  const pulso = usePulso(25);
  const { data, error, recargar } = useLoad<Order[]>('/supplier/orders', pulso);
  const [filtro, setFiltro] = useState<Filtro>('accion');
  const [modal, setModal] = useState<{ tipo: 'rechazar' | 'lotes' | 'reprogramar' | 'reclamo'; fila: Fila } | null>(null);
  const { busy, run } = useAction();
  if (!data) return <Cargando error={error} />;
  const filas: Fila[] = data.flatMap((o) => o.groups.map((g) => ({ o, g })));
  const cuenta = (f: Filtro) => (f === 'todos' ? filas.length : filas.filter((x) => grupoDe(x) === f).length);
  const visibles = filas.filter((x) => filtro === 'todos' || grupoDe(x) === filtro);
  const accion = (orderId: number, op: string, body: Record<string, unknown>, ok: string) => void run(async () => {
    await api(`/supplier/orders/${orderId}/${op}`, body);
    setModal(null);
    // El pedido que sale a reparto cambia de pestaña: se acompaña para que no parezca que desapareció.
    if (op === 'status' && body.status === 2) setFiltro('camino');
    recargar();
  }, ok);

  return <div>
    <PageHeader titulo="Pedidos" bajada="Acepta, prepara con lote y vencimiento, despacha y cumple la fecha prometida. El comprador te paga a ti." />
    <div className="mb-4"><Chips label="Filtrar pedidos" value={filtro} onChange={setFiltro} items={[
      { id: 'accion', label: `Por atender (${cuenta('accion')})` }, { id: 'camino', label: `En camino (${cuenta('camino')})` },
      { id: 'cobro', label: `Por cobrar (${cuenta('cobro')})` }, { id: 'cerrados', label: `Cerrados (${cuenta('cerrados')})` }, { id: 'todos', label: 'Todos' },
    ]} /></div>

    {!visibles.length ? <Vacio icono={<ClipboardList size={22} />} titulo={filtro === 'accion' ? 'No hay nada pendiente' : 'No hay pedidos aquí'}>Los pedidos nuevos aparecen solos y te llega una alerta.</Vacio>
      : <ul className="space-y-4">{visibles.slice(0, 40).map(({ o, g }) => {
        const tarde = g.promised_at && !g.delivered_at && g.promised_at < ahora();
        const reclamoPendiente = g.claim && !g.claim.closed_at && !g.claim.response;
        return <li key={`${o.id}-${g.id}`} className="tarjeta p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[17px]">Pedido {numero(o.id)} <span className="font-normal text-piedra">de {o.buyer}</span></h2>
              <p className="text-[12.5px] text-piedra">{fechaHora(o.created_at)}{o.mancha_id ? ', de una compra en mancha' : ''}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {tarde ? <Badge tono="rojo">Atrasado</Badge> : null}
              {g.lot_mismatch ? <Badge tono="ambar">Vencimiento no coincide</Badge> : null}
              {reclamoPendiente && <Badge tono="rojo">Reclamo sin responder</Badge>}
              <EtapaBadge stage={g.stage} />
            </div>
          </div>

          <div className="my-3"><Linea horizontal hitos={hitosDespacho(g, o)} /></div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <ul className="divide-y divide-linea">
              {g.items.map((i) => <li key={i.id} className="flex items-center gap-3 py-2 first:pt-0">
                <ProductImage product={i.product_id} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{i.quantity} × {i.product}</p>
                  <p className="text-[12px] text-piedra">{i.pack}{i.brand ? `, ${i.brand}` : ''}{i.lot_code ? `. Lote ${i.lot_code}` : ''}{i.expiry ? `, vence ${new Date(i.expiry * 1000).toLocaleDateString('es-PE', { timeZone: 'America/Lima' })}` : ''}</p>
                  {i.issue && <p className="text-[12px] font-semibold text-rojo">{PROBLEMAS[i.issue] ?? i.issue}: se aceptaron {i.accepted_qty ?? 0} de {i.quantity}</p>}
                </div>
                <span className="cifra font-semibold">{soles(i.price * i.quantity)}</span>
              </li>)}
              <li className="flex flex-wrap justify-between gap-2 pt-2 text-[13px]">
                <span className="text-piedra">Subtotal {soles(g.subtotal)}, flete {g.freight ? soles(g.freight) : 'sin costo'}</span>
                <span className="font-semibold">Total a cobrar {soles(g.received_at ? g.payable : g.subtotal + g.freight)}</span>
              </li>
              {g.received_at && <li className="pt-1 text-[12.5px] text-piedra">Comisión 2.5 % sobre {soles(g.accepted)}: <strong>{soles(g.commission)}</strong>, descontada de tu saldo.</li>}
            </ul>
            <div className="rounded-tarjeta bg-papel p-3 text-[13px]">
              <p className="flex gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-piedra" aria-hidden />{o.address ?? 'Dirección no indicada'}</p>
              <p className="mt-1 flex gap-2"><User size={15} className="mt-0.5 shrink-0 text-piedra" aria-hidden />Recibe {o.receiver ?? '—'}{o.window_text ? `, ${o.window_text}` : ''}</p>
              {o.phone && <p className="mt-1 flex gap-2"><Phone size={15} className="mt-0.5 shrink-0 text-piedra" aria-hidden />{o.phone}</p>}
              <p className="mt-1 flex gap-2"><CalendarClock size={15} className="mt-0.5 shrink-0 text-piedra" aria-hidden />Prometido para {fechaDia(g.promised_at)}</p>
              <p className="mt-1 flex gap-2"><Truck size={15} className="mt-0.5 shrink-0 text-piedra" aria-hidden />Pago: {g.paid_at ? `recibido por ${g.paid_method}${g.paid_ref ? ` (${g.paid_ref})` : ''}` : o.payment_method ?? 'al verificar'}</p>
              {o.notes && <p className="mt-2 rounded-control bg-blanco p-2">{o.notes}</p>}
              {g.cancel_reason && <p className="mt-2 text-rojo">{g.cancel_reason}</p>}
              {g.reception_note && <p className="mt-2">Nota de recepción: {g.reception_note}</p>}
              {g.rating && <p className="mt-2">Calificación: {g.rating.score} de 5{g.rating.comment ? `. «${g.rating.comment}»` : ''}</p>}
            </div>
          </div>

          {g.claim && <ReclamoVista g={g} />}

          <div className="no-imprimir mt-3 flex flex-wrap gap-2 border-t border-linea pt-3">
            {g.stage === 'por_aceptar' && <>
              <button type="button" className="btn-primario" disabled={busy} onClick={() => accion(o.id, 'accept', {}, 'Pedido aceptado.')}><Check size={16} aria-hidden />Aceptar pedido</button>
              <button type="button" className="btn-peligro" onClick={() => setModal({ tipo: 'rechazar', fila: { o, g } })}><X size={16} aria-hidden />Rechazar</button>
            </>}
            {g.stage === 'preparando' && <button type="button" className="btn-primario" onClick={() => setModal({ tipo: 'lotes', fila: { o, g } })}>Registrar lotes y marcar listo</button>}
            {g.stage === 'listo' && <button type="button" className="btn-primario" disabled={busy} onClick={() => accion(o.id, 'status', { status: 2 }, 'En camino. La cocina ya lo ve.')}><Truck size={16} aria-hidden />Salió a reparto</button>}
            {g.stage === 'en_camino' && <button type="button" className="btn-primario" disabled={busy} onClick={() => accion(o.id, 'status', { status: 3 }, 'Entregado. La cocina tiene 48 h para verificar.')}>Marcar entregado</button>}
            {['preparando', 'listo', 'en_camino'].includes(g.stage) && <button type="button" className="btn-secundario" onClick={() => setModal({ tipo: 'reprogramar', fila: { o, g } })}><CalendarClock size={16} aria-hidden />Reprogramar</button>}
            {g.stage === 'por_verificar' && <p className="self-center text-[13px] text-piedra">Esperando que la cocina verifique. A las 48 h queda como conforme.</p>}
            {reclamoPendiente && <button type="button" className="btn-primario" onClick={() => setModal({ tipo: 'reclamo', fila: { o, g } })}>Responder reclamo</button>}
            <button type="button" className="btn-texto ml-auto" onClick={(e) => imprimirSolo(e.currentTarget.closest('li'))}><Printer size={15} aria-hidden />Imprimir hoja de despacho</button>
          </div>
        </li>;
      })}</ul>}
    {visibles.length > 40 && <p className="mt-3 text-center text-[13px] text-piedra">Se muestran los 40 más recientes de {plural(visibles.length, 'pedido')}.</p>}

    {modal?.tipo === 'rechazar' && <Rechazar onCerrar={() => setModal(null)} busy={busy} onEnviar={(reason) => accion(modal.fila.o.id, 'reject', { reason }, 'Pedido rechazado. La cocina recibió el aviso.')} />}
    {modal?.tipo === 'lotes' && <Lotes fila={modal.fila} onCerrar={() => setModal(null)} busy={busy} onEnviar={(lots) => accion(modal.fila.o.id, 'status', { status: 1, lots }, 'Lotes registrados. Listo para despacho.')} />}
    {modal?.tipo === 'reprogramar' && <Reprogramar onCerrar={() => setModal(null)} busy={busy} onEnviar={(date) => accion(modal.fila.o.id, 'promise', { date }, 'Nueva fecha enviada a la cocina.')} />}
    {modal?.tipo === 'reclamo' && <Responder fila={modal.fila} onCerrar={() => setModal(null)} busy={busy} onEnviar={(response, proposal) => accion(modal.fila.o.id, 'claim', { response, proposal }, 'Respuesta enviada.')} />}
  </div>;
}

function Rechazar({ onCerrar, onEnviar, busy }: { onCerrar: () => void; onEnviar: (r: string) => void; busy: boolean }) {
  const [reason, setReason] = useState('');
  return <Modal open onClose={onCerrar} titulo="Rechazar pedido" pie={<><button type="button" className="btn-texto" onClick={onCerrar}>Volver</button><button type="button" className="btn-peligro" disabled={busy || reason.trim().length < 5} onClick={() => onEnviar(reason)}>Rechazar</button></>}>
    <Field label="Motivo" hint="La cocina lo verá. Rechazos repetidos afectan tu curaduría."><textarea className="control" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} /></Field>
  </Modal>;
}

function Lotes({ fila, onCerrar, onEnviar, busy }: { fila: Fila; onCerrar: () => void; onEnviar: (l: { offer_id: string; lot_code: string; expiry: string }[]) => void; busy: boolean }) {
  const [lots, setLots] = useState(() => Object.fromEntries(fila.g.items.map((i) => [i.id, { lot_code: '', expiry: '' }])));
  const set = (id: string, k: 'lot_code' | 'expiry', v: string) => setLots((l) => ({ ...l, [id]: { ...l[id], [k]: v } }));
  const enviar = (e: FormEvent) => { e.preventDefault(); onEnviar(fila.g.items.map((i) => ({ offer_id: i.id, ...lots[i.id] }))); };
  return <Modal open onClose={onCerrar} titulo="Lote y vencimiento" ancho="max-w-2xl">
    <form onSubmit={enviar}>
      <Nota tono="azul" className="mb-3">Escribe lo que dice cada empaque. La cocina lo compara al recibir; si no coincide se abre una revisión.</Nota>
      <ul className="space-y-3">{fila.g.items.map((i) => {
        const minimo = ahora() + i.min_shelf_days * DIA + DIA;
        return <li key={i.id} className="rounded-tarjeta bg-papel p-3">
          <p className="mb-2 flex items-center gap-2 font-semibold"><ProductImage product={i.product_id} size={34} />{i.quantity} × {i.product}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Lote"><input className="control" required minLength={2} maxLength={30} value={lots[i.id].lot_code} onChange={(e) => set(i.id, 'lot_code', e.target.value)} /></Field>
            <Field label="Vence" hint={i.min_shelf_days ? `Debe tener al menos ${i.min_shelf_days} días de vida útil` : 'No aplica para este producto'}>
              <input className="control" type="date" required={i.min_shelf_days > 0} min={i.min_shelf_days ? diaISO(minimo) : undefined} value={lots[i.id].expiry} onChange={(e) => set(i.id, 'expiry', e.target.value)} />
            </Field>
          </div>
        </li>;
      })}</ul>
      <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-texto" onClick={onCerrar}>Cancelar</button><button className="btn-primario" disabled={busy}>Marcar listo para despacho</button></div>
    </form>
  </Modal>;
}

function Reprogramar({ onCerrar, onEnviar, busy }: { onCerrar: () => void; onEnviar: (d: string) => void; busy: boolean }) {
  const [date, setDate] = useState('');
  return <Modal open onClose={onCerrar} titulo="Nueva fecha de entrega" pie={<><button type="button" className="btn-texto" onClick={onCerrar}>Volver</button><button type="button" className="btn-primario" disabled={busy || !date} onClick={() => onEnviar(date)}>Enviar nueva fecha</button></>}>
    <Field label="Fecha prevista" hint="Avisa con tiempo: la puntualidad se mide contra la fecha vigente."><input type="date" className="control" min={diaISO(ahora() + DIA)} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
  </Modal>;
}

const PROPUESTAS = [['reposicion', 'Repongo el producto'], ['reembolso', 'Devuelvo el dinero'], ['sin_fundamento', 'No corresponde']] as const;

function Responder({ fila, onCerrar, onEnviar, busy }: { fila: Fila; onCerrar: () => void; onEnviar: (r: string, p: string) => void; busy: boolean }) {
  const [response, setResponse] = useState('');
  const [proposal, setProposal] = useState('reposicion');
  return <Modal open onClose={onCerrar} titulo="Responder reclamo" pie={<><button type="button" className="btn-texto" onClick={onCerrar}>Volver</button><button type="button" className="btn-primario" disabled={busy || response.trim().length < 5} onClick={() => onEnviar(response, proposal)}>Enviar respuesta</button></>}>
    <p className="mb-3 rounded-tarjeta bg-papel p-3 text-[13.5px]">{fila.g.claim?.description}</p>
    <p className="mb-1 text-[13px] font-semibold">Qué propones</p>
    <div className="mb-3 grid gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Propuesta">{PROPUESTAS.map(([id, t]) => <button key={id} type="button" role="radio" aria-checked={proposal === id} onClick={() => setProposal(id)}
      className={cx('min-h-[40px] rounded-control border px-2 text-[13px] font-semibold', proposal === id ? 'border-mallki-600 bg-mallki-50 text-mallki-700' : 'border-linea text-piedra')}>{t}</button>)}</div>
    <Field label="Tu descargo" hint="Plazo: 24 horas desde el reclamo."><textarea className="control" rows={3} value={response} onChange={(e) => setResponse(e.target.value)} maxLength={500} /></Field>
  </Modal>;
}
