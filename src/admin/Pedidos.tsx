// Seguimiento de todos los pedidos: cada despacho con su etapa, sus fechas y la anulación con motivo.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import type { PedidosAdmin } from './types';
import type { Group, Stage } from '../types';
import { useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Dato, Drawer, Linea, Mas, Nota, Vacio, cx } from '../ui/kit';
import { fecha, fechaDia, fechaHora, normalizarTexto, numero, soles } from '../ui/format';
import { EtapaBadge, ETAPAS } from '../ui/delivery';
import { Cabecera, ModalMotivo, useGestion } from './comun';

type Filtro = 'todos' | 'atrasados' | 'por_aceptar' | 'camino' | 'recibir' | 'cerrados' | 'anulados';
const EN_CURSO: Stage[] = ['por_aceptar', 'preparando', 'listo', 'en_camino'];
const atrasado = (g: Group, now: number) => EN_CURSO.includes(g.stage) && !!g.promised_at && g.promised_at < now;
const PASA: Record<Filtro, (g: Group, now: number) => boolean> = {
  todos: () => true,
  atrasados: atrasado,
  por_aceptar: (g) => g.stage === 'por_aceptar',
  camino: (g) => g.stage === 'preparando' || g.stage === 'listo' || g.stage === 'en_camino',
  recibir: (g) => g.stage === 'por_verificar' || g.stage === 'por_pagar',
  cerrados: (g) => g.stage === 'pagado',
  anulados: (g) => g.stage === 'cancelado' || g.stage === 'rechazado',
};
const NOMBRES: Record<Filtro, string> = { todos: 'Todos', atrasados: 'Atrasados', por_aceptar: 'Por aceptar', camino: 'En preparación o camino', recibir: 'Por verificar o pagar', cerrados: 'Pagados', anulados: 'Anulados' };

export default function PedidosAdminPantalla() {
  useTitulo('Pedidos');
  const datos = useGestion<PedidosAdmin>('/admin/orders');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [limite, setLimite] = useState(20);
  const [texto, setTexto] = useState('');
  const [ver, setVer] = useState<number | null>(null);
  const [anular, setAnular] = useState<{ order: number; group: Group } | null>(null);
  if (!datos.data) return <Cargando error={datos.error} />;
  const { orders, now } = datos.data;
  const q = normalizarTexto(texto);
  const visibles = orders.filter((o) => o.groups.some((g) => PASA[filtro](g, now)) && (!q || normalizarTexto(`${numero(o.id)} ${o.buyer} ${o.groups.map((g) => g.name).join(' ')}`).includes(q)));
  const o = orders.find((x) => x.id === ver);
  const tarde = orders.reduce((n, x) => n + x.groups.filter((g) => atrasado(g, now)).length, 0);

  return <div>
    <Cabecera sistema="S1" titulo="Pedidos" fundadores={[2, 4]} bajada="Cada pedido se divide en un despacho por proveedor. Aquí se ve cuál va tarde y por qué." />
    {tarde > 0 && <Nota tono="ambar" className="mb-3" titulo={`${tarde} ${tarde === 1 ? 'despacho pasó' : 'despachos pasaron'} su fecha prevista`} accion={<button type="button" className="btn-secundario btn-chico" onClick={() => setFiltro('atrasados')}>Ver</button>}>La cocina ya fue avisada en su panel. Conviene llamar al proveedor.</Nota>}
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3 top-3 text-piedra" aria-hidden />
        <input className="control !pl-9" placeholder="Buscar por número, cocina o proveedor" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar pedidos" />
      </label>
      <Chips label="Filtrar pedidos" value={filtro} onChange={(v) => { setFiltro(v); setLimite(20); }} items={(Object.keys(NOMBRES) as Filtro[]).map((id) => ({ id, label: `${NOMBRES[id]} (${orders.filter((x) => x.groups.some((g) => PASA[id](g, now))).length})` }))} />
    </div>
    {!visibles.length ? <Vacio titulo="Ningún pedido con ese filtro" /> : <ul className="space-y-2">{visibles.slice(0, limite).map((x) => <li key={x.id}>
      <button type="button" onClick={() => setVer(x.id)} className="tarjeta flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-3.5 text-left transition-shadow hover:shadow-alzada">
        <span className="w-16 sm:w-24"><span className="block font-titulo font-bold">N.º {numero(x.id)}</span><span className="text-[12px] text-piedra">{fecha(x.created_at)}</span></span>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{x.buyer}</span>
          <span className="mt-1 flex flex-wrap gap-1.5">{x.groups.map((g) => <span key={g.id} className="inline-flex items-center gap-1.5 text-[12.5px] text-piedra">{g.name} <EtapaBadge stage={g.stage} />{atrasado(g, now) && <Badge tono="rojo">Atrasado</Badge>}</span>)}</span>
        </span>
        <span className="precio ml-auto">{soles(x.grand_total)}</span>
      </button>
    </li>)}</ul>}
    <Mas quedan={visibles.length - limite} onClick={() => setLimite(limite + 20)} />

    <Drawer open={!!o} onClose={() => setVer(null)} titulo={o ? `Pedido ${numero(o.id)}, ${o.buyer}` : ''} ancho="max-w-xl">
      {o && <div className="space-y-3">
        <Card><dl>
          <Dato k="Creado">{fechaHora(o.created_at)}</Dato>
          <Dato k="Entrega en">{o.address ?? 'Sin dirección'}{o.reference ? `, ${o.reference}` : ''}</Dato>
          <Dato k="Recibe">{o.receiver ?? '—'}{o.phone ? `, ${o.phone}` : ''}</Dato>
          <Dato k="Horario">{o.window_text ?? '—'}</Dato>
          <Dato k="Total con flete">{soles(o.grand_total)}</Dato>
          <Dato k="Comisión 2.5 %">{soles(o.commission)}</Dato>
          {o.notes && <Dato k="Indicaciones">{o.notes}</Dato>}
        </dl></Card>
        {o.groups.map((g) => <Card key={g.id}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3>{g.name}</h3><EtapaBadge stage={g.stage} /></div>
          {g.supplier_phone && <p className="text-[12.5px] text-piedra">Teléfono del proveedor: {g.supplier_phone}</p>}
          <ul className="mt-2 divide-y divide-linea text-[13px]">{g.items.map((i) => <li key={i.id} className="flex justify-between gap-3 py-1.5">
            <span>{i.quantity} × {i.product} <span className="text-piedra">({i.pack}){i.lot_code ? `, lote ${i.lot_code}` : ''}{i.expiry ? `, vence ${fecha(i.expiry)}` : ''}</span></span>
            <span className="cifra whitespace-nowrap">{soles(i.price * i.quantity)}</span>
          </li>)}</ul>
          <p className="mt-1 text-right text-[13px]">Subtotal {soles(g.subtotal)}{g.freight ? `, flete ${soles(g.freight)}` : ', flete sin costo'}</p>
          <div className="mt-3"><Linea hitos={[
            { titulo: 'Aceptado', detalle: g.accepted_at ? fechaHora(g.accepted_at) : undefined, estado: g.accepted_at ? 'hecho' : g.stage === 'cancelado' || g.stage === 'rechazado' ? 'mal' : 'actual' },
            { titulo: 'Despachado', detalle: g.dispatched_at ? fechaHora(g.dispatched_at) : undefined, estado: g.dispatched_at ? 'hecho' : g.accepted_at ? 'actual' : 'pendiente' },
            { titulo: 'Entregado', detalle: g.delivered_at ? fechaHora(g.delivered_at) : g.promised_at ? `Previsto ${fechaDia(g.promised_at)}` : undefined, estado: g.delivered_at ? 'hecho' : g.dispatched_at ? 'actual' : 'pendiente' },
            { titulo: 'Verificado por la cocina', detalle: g.received_at ? `${g.reception === 'conforme' ? 'Conforme' : 'Con observaciones'}${g.auto_conform ? ' (automático)' : ''}` : undefined, estado: g.received_at ? 'hecho' : g.delivered_at ? 'actual' : 'pendiente' },
            { titulo: 'Pagado', detalle: g.paid_at ? `${fechaHora(g.paid_at)}${g.paid_method ? `, ${g.paid_method}` : ''}` : undefined, estado: g.paid_at ? 'hecho' : 'pendiente' },
          ]} /></div>
          {g.lot_mismatch > 0 && <Nota tono="ambar" className="mt-2">Lo recibido no coincidió con el lote o vencimiento declarado.</Nota>}
          {g.reception_note && <p className="mt-2 text-[13px]">Nota de la cocina: {g.reception_note}</p>}
          {g.cancel_reason && <Nota tono="rojo" className="mt-2">{g.cancel_reason}</Nota>}
          {g.claim && <Nota tono="ambar" className="mt-2" titulo={g.claim.closed_at ? 'Reclamo cerrado' : 'Reclamo abierto'}>{g.claim.description}</Nota>}
          <p className={cx('mt-2 text-[12.5px] text-piedra')}>Etapa actual: {ETAPAS[g.stage].texto}.</p>
          {!g.cancelled_at && !g.received_at && !g.paid_at && <button type="button" className="btn-secundario btn-chico mt-2 !text-rojo" onClick={() => setAnular({ order: o.id, group: g })}>Anular este despacho</button>}
        </Card>)}
      </div>}
    </Drawer>
    <ModalMotivo open={!!anular} onClose={() => setAnular(null)} titulo="Anular despacho" descripcion={anular ? `${anular.group.name}, pedido ${numero(anular.order)}. El stock vuelve al proveedor.` : ''} boton="Anular" peligro ok="Despacho anulado."
      onConfirm={async (reason) => { await api(`/admin/orders/${anular!.order}/cancel`, { supplier: anular!.group.id, reason }); datos.hecho(); }} />
  </div>;
}
