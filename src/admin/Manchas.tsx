// Compra en mancha (F2): varias cocinas piden juntas, los proveedores ofertan en sobre cerrado y cada cocina confirma.
import { useState, type FormEvent } from 'react';
import { FastForward, Lock, Plus, Trophy } from 'lucide-react';
import { api } from '../api';
import type { RondaAdmin } from './types';
import type { Product } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Field, Linea, Modal, Vacio } from '../ui/kit';
import { faltan, fechaDia, fechaHora, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { Cabecera, useFundador, useGestion } from './comun';

const ETAPAS = ['demanda', 'ofertas', 'confirmacion', 'adjudicada'] as const;
const TEXTO: Record<string, string> = { demanda: 'Juntando pedidos', ofertas: 'Ofertas selladas', confirmacion: 'Confirmando', adjudicada: 'Adjudicada', sin_oferta: 'Sin acuerdo' };

export default function PantallaManchas() {
  useTitulo('Compra en mancha');
  const datos = useGestion<RondaAdmin[]>('/admin/manchas');
  const [nueva, setNueva] = useState(false);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const now = Math.floor(Date.now() / 1000);

  return <div>
    <Cabecera sistema="S1" titulo="Compra en mancha" fundadores={[2]} bajada="Nadie queda obligado hasta confirmar y nadie ve las ofertas de otro antes del cierre."
      acciones={<button type="button" className="btn-primario" onClick={() => setNueva(true)} disabled={!yo}><Plus size={16} aria-hidden />Abrir ronda</button>} />
    {!datos.data.length ? <Vacio titulo="Todavía no hay rondas" /> : <ul className="space-y-4">{datos.data.map((m) => {
      const cerrada = m.stage === 'adjudicada' || m.stage === 'sin_oferta';
      const actual = ETAPAS.indexOf(m.stage as typeof ETAPAS[number]);
      const limite = m.stage === 'demanda' ? m.demand_closes : m.stage === 'ofertas' ? m.bids_close : m.confirm_closes;
      return <li key={m.id} className="tarjeta p-4">
        <div className="flex flex-wrap items-center gap-3">
          <ProductArt product={m.product_id} size={56} />
          <div className="min-w-0 flex-1">
            <h3>{m.product}</h3>
            <p className="text-[13px] text-piedra">{m.pack}, {m.zone}. Entrega {fechaDia(m.delivery_at)}.</p>
          </div>
          <div className="text-right"><Badge tono={m.stage === 'adjudicada' ? 'verde' : m.stage === 'sin_oferta' ? 'rojo' : 'azul'}>{TEXTO[m.stage]}</Badge>
            {!cerrada && <p className="mt-1 text-[12.5px] text-piedra">Cierra en {faltan(limite, now)}</p>}</div>
        </div>
        <div className="mt-3"><Linea horizontal hitos={[
          { titulo: 'Pedidos', detalle: fechaHora(m.demand_closes), estado: m.stage === 'demanda' ? 'actual' : 'hecho' },
          { titulo: 'Ofertas', detalle: fechaHora(m.bids_close), estado: m.stage === 'ofertas' ? 'actual' : actual > 1 || cerrada ? 'hecho' : 'pendiente' },
          { titulo: 'Confirmación', detalle: fechaHora(m.confirm_closes), estado: m.stage === 'confirmacion' ? 'actual' : cerrada ? 'hecho' : 'pendiente' },
          { titulo: 'Resultado', estado: m.stage === 'adjudicada' ? 'hecho' : m.stage === 'sin_oferta' ? 'mal' : 'pendiente' },
        ]} /></div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
          <p><span className="block text-[12px] text-piedra">Cocinas</span><strong>{m.kitchens}</strong>{m.confirmed_kitchens > 0 ? `, ${m.confirmed_kitchens} confirmaron` : ''}</p>
          <p><span className="block text-[12px] text-piedra">Unidades pedidas</span><strong>{m.units}</strong></p>
          <p><span className="block text-[12px] text-piedra">Precio de referencia</span><strong className="cifra">{soles(m.reference_price)}</strong></p>
          <p><span className="block text-[12px] text-piedra">Precio final</span><strong className="cifra">{soles(m.final_price)}</strong></p>
        </div>
        {m.bids ? <div className="mt-3 overflow-x-auto"><table className="tabla min-w-[480px]">
          <thead><tr><th>Proveedor</th><th>Precio por volumen</th><th className="!text-right">Capacidad</th><th className="!text-right">Entrega</th></tr></thead>
          <tbody>{m.bids.map((b) => <tr key={b.id}>
            <td>{b.supplier} {b.supplier === m.winner && <Badge tono="verde" icono={<Trophy size={11} aria-hidden />}>Ganó</Badge>}</td>
            <td className="cifra">{b.tiers.map((t) => `desde ${t.min}: ${soles(t.price)}`).join('; ')}</td>
            <td className="cifra text-right">{b.capacity}</td><td className="text-right">{b.delivery_hours} h</td>
          </tr>)}{!m.bids.length && <tr><td colSpan={4} className="text-piedra">No llegaron ofertas.</td></tr>}</tbody>
        </table></div> : <p className="mt-3 flex items-center gap-2 rounded-control bg-papel px-3 py-2 text-[13px] text-piedra"><Lock size={14} aria-hidden />{m.bid_count} {m.bid_count === 1 ? 'oferta sellada' : 'ofertas selladas'}. Ni el equipo puede verlas hasta el cierre.</p>}
        {m.demands.length > 0 && <details className="mt-2 text-[13px]"><summary className="font-semibold text-mallki-700">Pedidos de las cocinas</summary>
          <ul className="mt-1 divide-y divide-linea">{m.demands.map((d) => <li key={d.buyer_id} className="flex justify-between gap-2 py-1.5"><span>{d.business}</span><span className="text-piedra">{d.quantity} u.{d.outcome ? `, ${d.outcome.replaceAll('_', ' ')}` : d.confirmed_at ? ', confirmó' : ''}</span></li>)}</ul>
        </details>}
        {m.note && <p className="mt-2 text-[13px] text-piedra">{m.note}</p>}
        {!cerrada && yo && <button type="button" className="btn-secundario btn-chico mt-3" disabled={busy} onClick={() => void run(async () => { await api(`/admin/manchas/${m.id}/advance`, {}); datos.hecho(); }, 'Etapa cerrada.')}><FastForward size={14} aria-hidden />Cerrar etapa ahora (demostración)</button>}
      </li>;
    })}</ul>}
    {nueva && <NuevaRonda onClose={() => setNueva(false)} hecho={datos.hecho} />}
  </div>;
}

function NuevaRonda({ onClose, hecho }: { onClose: () => void; hecho: () => void }) {
  const catalogo = useLoad<{ products: Product[] }>('/catalog');
  const { busy, run } = useAction();
  const crear = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = (k: string) => Number(f.get(k));
    void run(async () => {
      await api('/admin/manchas', { product_id: n('product'), zone: String(f.get('zone')), demand_hours: n('demand'), bid_hours: n('bid'), confirm_hours: n('confirm') });
      onClose(); hecho();
    }, 'Ronda abierta. Las cocinas ya pueden sumarse.');
  };
  return <Modal open onClose={onClose} titulo="Abrir ronda de compra en mancha">
    {!catalogo.data ? <Cargando error={catalogo.error} /> : <form onSubmit={crear} className="grid gap-3 sm:grid-cols-3">
      <Field label="Producto" className="sm:col-span-3"><select name="product" className="control">{catalogo.data.products.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}, {p.pack}</option>)}</select></Field>
      <Field label="Zona" className="sm:col-span-3"><input name="zone" className="control" defaultValue="Lima Centro" required maxLength={60} /></Field>
      <Field label="Horas para pedir"><input name="demand" type="number" className="control" min={1} max={240} defaultValue={48} required /></Field>
      <Field label="Horas para ofertar"><input name="bid" type="number" className="control" min={1} max={240} defaultValue={24} required /></Field>
      <Field label="Horas para confirmar"><input name="confirm" type="number" className="control" min={1} max={240} defaultValue={24} required /></Field>
      <div className="flex justify-end gap-2 sm:col-span-3"><button type="button" className="btn-secundario" onClick={onClose}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Abrir ronda</button></div>
    </form>}
  </Modal>;
}
