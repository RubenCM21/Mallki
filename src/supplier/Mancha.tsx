// Compra en mancha para proveedores: oferta sellada por tramos, capacidad y resultado.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Plus, Trash2, Trophy, UsersRound } from 'lucide-react';
import { api } from '../api';
import type { SupplierManchaData } from '../types';
import { useAction, useAviso, useLoad, usePulso, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Linea, Modal, Nota, PageHeader, Vacio } from '../ui/kit';
import { aCentimos, ahora, enSoles, faltan, fechaDia, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { hitosMancha } from '../buyer/Mancha';
import type { Tramo } from '../shared/mancha.ts';

type Ronda = SupplierManchaData['rounds'][number];
const tramosDe = (m: Ronda['mine']): Tramo[] => (!m ? [] : typeof m.tiers === 'string' ? JSON.parse(m.tiers) as Tramo[] : m.tiers);

export default function SupplierManchaPage() {
  useTitulo('Compra en mancha');
  const pulso = usePulso(30);
  const { data, error, recargar } = useLoad<SupplierManchaData>('/supplier/manchas', pulso);
  const [ofertar, setOfertar] = useState<Ronda | null>(null);
  if (!data) return <Cargando error={error} />;
  return <div>
    <PageHeader titulo="Compra en mancha" bajada="Varias cocinas juntan su pedido. Tú ofertas en sobre cerrado: gana el menor precio puesto en cocina." />
    <Nota tono="azul" className="mb-4" titulo="Reglas">Nadie ve tu oferta hasta que cierra el plazo, ni siquiera el equipo. Las cocinas confirman con un precio tope. Los despachos adjudicados llegan a tus pedidos y pagan la misma comisión de 2.5 %.</Nota>
    {data.balance <= 0 && <Nota tono="rojo" className="mb-4" titulo="Necesitas saldo de comisión para ofertar" accion={<Link className="btn-primario btn-chico" to="/proveedor/saldo">Recargar</Link>} />}
    {!data.rounds.length ? <Vacio icono={<UsersRound size={22} />} titulo="No hay rondas en tu categoría">Cuando Mallki abra una, te llegará una alerta.</Vacio>
      : <ul className="space-y-4">{data.rounds.map((m) => {
        const abierta = ['demanda', 'ofertas'].includes(m.stage) && m.bids_close > ahora();
        const tramos = tramosDe(m.mine);
        return <li key={m.id}><Card>
          <div className="flex flex-wrap items-start gap-3">
            <ProductImage product={m.product_id} size={56} />
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px]">{m.product}</h2>
              <p className="text-[13px] text-piedra">{m.pack}. {m.zone}. Entrega {fechaDia(m.delivery_at)}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge tono="mallki">{plural(m.kitchens, 'cocina')}, {m.units} unidades</Badge>
                {m.reference_price && <Badge>Referencia hoy {soles(m.reference_price)}</Badge>}
                <Badge icono={<Lock size={11} aria-hidden />}>{plural(m.bid_count, 'oferta sellada', 'ofertas selladas')}</Badge>
              </div>
            </div>
            {m.won ? <Badge tono="verde" icono={<Trophy size={12} aria-hidden />}>Ganaste</Badge> : m.second ? <Badge tono="ambar">Quedaste segundo</Badge> : null}
          </div>
          <div className="my-3"><Linea horizontal hitos={hitosMancha(m)} /></div>
          {m.mine ? <div className="rounded-tarjeta bg-mallki-50 p-3 text-[13.5px]">
            <p className="font-semibold">Tu oferta</p>
            <p>{tramos.map((t) => `Desde ${t.min} un.: ${soles(t.price)}`).join('. ')}. Capacidad {m.mine.capacity}, entrega en {m.mine.delivery_hours} h.</p>
          </div> : <p className="text-[13.5px] text-piedra">{abierta ? `Puedes ofertar hasta en ${faltan(m.bids_close)}.` : 'No enviaste oferta en esta ronda.'}</p>}
          {m.stage === 'adjudicada' && m.final_price && <p className="mt-2 text-[13.5px]">Adjudicada a {soles(m.final_price)} por {m.final_units} unidades.{m.won && <> <Link to="/proveedor/pedidos" className="enlace">Ver los pedidos</Link></>}</p>}
          {m.note && <p className="mt-2 text-[13px] text-piedra">{m.note}</p>}
          {abierta && <button type="button" className="btn-primario mt-3" disabled={data.balance <= 0} onClick={() => setOfertar(m)}>{m.mine ? 'Cambiar mi oferta' : 'Enviar oferta sellada'}</button>}
        </Card></li>;
      })}</ul>}
    {ofertar && <Oferta ronda={ofertar} onCerrar={() => setOfertar(null)} onListo={() => { setOfertar(null); recargar(); }} />}
  </div>;
}

function Oferta({ ronda, onCerrar, onListo }: { ronda: Ronda; onCerrar: () => void; onListo: () => void }) {
  const previos = tramosDe(ronda.mine);
  const [tramos, setTramos] = useState<{ min: string; price: string }[]>(previos.length ? previos.map((t) => ({ min: String(t.min), price: enSoles(t.price) })) : [{ min: String(Math.max(1, Math.min(ronda.units, 5))), price: enSoles(ronda.reference_price) }]);
  const [capacity, setCapacity] = useState(String(ronda.mine?.capacity ?? Math.max(ronda.units, 20)));
  const [hours, setHours] = useState(String(ronda.mine?.delivery_hours ?? 48));
  const { busy, run } = useAction();
  const avisar = useAviso();
  const set = (i: number, k: 'min' | 'price', v: string) => setTramos((t) => t.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const tiers = tramos.map((t) => ({ min: Number(t.min), price: aCentimos(t.price) }));
    if (tiers.some((t) => !Number.isInteger(t.min) || !t.price)) { avisar('Revisa cantidades y precios de cada tramo.', true); return; }
    void run(async () => {
      await api(`/supplier/manchas/${encodeURIComponent(ronda.id)}/bid`, { tiers, capacity: Number(capacity), delivery_hours: Number(hours) });
      onListo();
    }, 'Oferta sellada enviada. Puedes cambiarla hasta el cierre.');
  };
  return <Modal open onClose={onCerrar} titulo={`Oferta sellada: ${ronda.product}`}>
    <form onSubmit={enviar}>
      <p className="mb-3 text-[13.5px] text-piedra">Precio por {ronda.pack.toLowerCase()} puesto en cocina. Más unidades no puede costar más.</p>
      <ul className="space-y-2">{tramos.map((t, i) => <li key={i} className="flex items-end gap-2">
        <Field label={`Tramo ${i + 1}: desde`} className="w-28"><input className="control" inputMode="numeric" value={t.min} onChange={(e) => set(i, 'min', e.target.value.replace(/\D/g, ''))} required /></Field>
        <Field label="Precio por unidad (S/)" className="flex-1"><input className="control" inputMode="decimal" value={t.price} onChange={(e) => set(i, 'price', e.target.value)} required /></Field>
        {tramos.length > 1 && <button type="button" className="btn-texto" onClick={() => setTramos((x) => x.filter((_, j) => j !== i))} aria-label={`Quitar tramo ${i + 1}`}><Trash2 size={16} /></button>}
      </li>)}</ul>
      {tramos.length < 3 && <button type="button" className="btn-texto btn-chico mt-1" onClick={() => setTramos((x) => [...x, { min: String(Number(x.at(-1)!.min) + 5), price: x.at(-1)!.price }])}><Plus size={14} aria-hidden />Agregar tramo</button>}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Capacidad máxima (unidades)"><input className="control" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))} required /></Field>
        <Field label="Plazo de entrega"><select className="control" value={hours} onChange={(e) => setHours(e.target.value)}>{['24', '48', '72', '96'].map((h) => <option key={h} value={h}>{h} horas</option>)}</select></Field>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-texto" onClick={onCerrar}>Cancelar</button><button className="btn-primario" disabled={busy}>Sellar y enviar</button></div>
    </form>
  </Modal>;
}
