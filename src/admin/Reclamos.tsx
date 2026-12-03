// Unidad 1 (F1): reclamos con plazo de 48 horas, foto y resolución; quejas y sugerencias con respuesta.
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, CircleCheck, Clock } from 'lucide-react';
import { api } from '../api';
import type { Atencion, ReclamoAdmin, Reclamos as DatosReclamos } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Field, Modal, Nota, Tabs, Vacio, cx } from '../ui/kit';
import { aCentimos, faltan, fechaHora, numero, soles } from '../ui/format';
import { COMPENSACION_MAXIMA, PLAZO_RECLAMO_U1_H, UMBRAL_RECLAMO_S3 } from '../shared/reglas.ts';
import { Cabecera, ModalMotivo, useGestion } from './comun';

const RESOLUCION: Record<string, string> = { reposicion: 'Reposición del producto', reembolso: 'Reembolso', rechazado: 'No procede' };

export default function PantallaReclamos() {
  useTitulo('Reclamos y quejas');
  const reclamos = useGestion<DatosReclamos>('/admin/claims');
  const atencion = useGestion<Atencion>('/admin/assistance');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'quejas' ? 'quejas' : 'reclamos';
  const [cerrar, setCerrar] = useState<ReclamoAdmin | null>(null);
  const [responder, setResponder] = useState<string | null>(null);
  if (!reclamos.data) return <Cargando error={reclamos.error} />;
  const { rows, now } = reclamos.data;
  const abiertos = rows.filter((r) => !r.closed_at).sort((a, b) => a.opened_at - b.opened_at);
  const cerrados = rows.filter((r) => r.closed_at);
  const quejas = atencion.data?.complaints ?? [];
  const sinResponder = quejas.filter((c) => c.status === 'abierta');

  return <div>
    <Cabecera sistema="S1" titulo="Reclamos y quejas" fundadores={[1]} bajada={`Cada reclamo se cierra en ${PLAZO_RECLAMO_U1_H} horas. El proveedor da su descargo primero; el pago de ese pedido queda retenido hasta resolver.`} />
    <Tabs value={tab} onChange={(v) => setParams(v === 'quejas' ? { tab: v } : {})} items={[{ id: 'reclamos', label: 'Reclamos', count: abiertos.length }, { id: 'quejas', label: 'Quejas y sugerencias', count: sinResponder.length }]} />

    {tab === 'reclamos' && <>
      {!abiertos.length ? <Vacio icono={<CircleCheck size={20} />} titulo="No hay reclamos abiertos" /> : <ul className="space-y-3">{abiertos.map((r) => {
        const limite = r.opened_at + PLAZO_RECLAMO_U1_H * 3600;
        const tarde = limite < now;
        return <li key={r.id} className="tarjeta p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tono={tarde ? 'rojo' : limite - now < 12 * 3600 ? 'ambar' : 'azul'} icono={<Clock size={11} aria-hidden />}>{tarde ? 'Fuera de plazo' : `Quedan ${faltan(limite, now)}`}</Badge>
            {(r.escalated_at || r.amount > UMBRAL_RECLAMO_S3) && <Badge tono="rojo">Excepción: sube al Fundador 5</Badge>}
            {!!r.automatic && <Badge>Abierto por la verificación de recepción</Badge>}
            <span className="precio ml-auto">{soles(r.amount)}</span>
          </div>
          <p className="mt-2 font-semibold">{r.buyer} reclama a {r.supplier}, pedido {numero(r.order_id)}</p>
          <p className="mt-0.5">{r.description}</p>
          <p className="mt-1 text-[12.5px] text-piedra">Abierto {fechaHora(r.opened_at)}</p>
          {r.response ? <Nota tono="azul" className="mt-2" titulo="Descargo del proveedor">{r.response}</Nota>
            : <p className="mt-2 text-[13px] text-ambar">El proveedor todavía no responde.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primario btn-chico" onClick={() => setCerrar(r)}>Resolver</button>
            {!!r.has_photo && <a className="btn-secundario btn-chico" href={`/api/claims/${encodeURIComponent(r.id)}/photo`} target="_blank" rel="noreferrer"><Camera size={14} aria-hidden />Ver foto</a>}
          </div>
        </li>;
      })}</ul>}
      {cerrados.length > 0 && <details className="mt-4"><summary className="font-semibold text-mallki-700">Cerrados ({cerrados.length})</summary>
        <div className="tarjeta mt-2 overflow-x-auto"><table className="tabla min-w-[640px]">
          <thead><tr><th>Pedido</th><th>Cocina y proveedor</th><th>Resultado</th><th>Tiempo</th><th className="!text-right">Compensación</th></tr></thead>
          <tbody>{cerrados.map((r) => { const horas = Math.round((r.closed_at! - r.opened_at) / 3600); return <tr key={r.id}>
            <td>{numero(r.order_id)}</td><td>{r.buyer}<span className="block text-[12px] text-piedra">{r.supplier}</span></td>
            <td>{r.resolution ? RESOLUCION[r.resolution] ?? r.resolution : 'Cerrado'}{r.resolution_note && <span className="block text-[12px] text-piedra">{r.resolution_note}</span>}</td>
            <td><Badge tono={horas <= PLAZO_RECLAMO_U1_H ? 'verde' : 'rojo'}>{horas} h</Badge></td>
            <td className="cifra text-right">{soles(r.compensation ?? 0)}</td>
          </tr>; })}</tbody>
        </table></div>
      </details>}
    </>}

    {tab === 'quejas' && (!atencion.data ? <Cargando error={atencion.error} /> : !quejas.length ? <Vacio titulo="No hay quejas ni sugerencias" /> : <ul className="space-y-3">
      {quejas.map((c) => <li key={c.id} className={cx('tarjeta p-4', c.status !== 'abierta' && 'opacity-80')}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tono={c.kind === 'queja' ? 'rojo' : 'azul'}>{c.kind === 'queja' ? 'Queja' : 'Sugerencia'}</Badge>
          <Badge tono="mallki">La atiende {c.unit}</Badge>
          <span className="ml-auto text-[12.5px] text-piedra">{fechaHora(c.created_at)}</span>
        </div>
        <p className="mt-2 font-semibold">{c.subject}</p>
        <p>{c.detail}</p>
        <p className="text-[12.5px] text-piedra">De {c.business} ({c.role === 'supplier' ? 'proveedor' : 'cocina'}).</p>
        {c.response ? <Nota tono="verde" className="mt-2" titulo="Respuesta enviada">{c.response}</Nota>
          : <button type="button" className="btn-primario btn-chico mt-3" onClick={() => setResponder(c.id)}>Responder</button>}
      </li>)}
    </ul>)}

    <CerrarReclamo reclamo={cerrar} onClose={() => setCerrar(null)} hecho={reclamos.hecho} />
    <ModalMotivo open={!!responder} onClose={() => setResponder(null)} titulo="Responder" etiqueta="Tu respuesta" boton="Enviar respuesta" ok="Respuesta enviada."
      onConfirm={async (response) => { await api(`/admin/complaints/${responder}/respond`, { response }); atencion.hecho(); }} />
  </div>;
}

function CerrarReclamo({ reclamo, onClose, hecho }: { reclamo: ReclamoAdmin | null; onClose: () => void; hecho: () => void }) {
  const { busy, run } = useAction();
  if (!reclamo) return null;
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const monto = String(f.get('compensation') || '0');
    void run(async () => {
      const c = aCentimos(monto);
      if (c === null || c > COMPENSACION_MAXIMA) throw new Error('La compensación va de 0 a 550 soles.');
      await api(`/admin/claims/${reclamo.id}/close`, { compensation: c, resolution: f.get('resolution'), note: f.get('note') });
      onClose(); hecho();
    }, 'Reclamo cerrado. La cocina y el proveedor ya lo ven.');
  };
  return <Modal open onClose={onClose} titulo={`Resolver reclamo del pedido ${numero(reclamo.order_id)}`}>
    <form onSubmit={enviar} className="space-y-3">
      <p className="text-[13.5px] text-piedra">{reclamo.description}</p>
      <Field label="Resultado"><select name="resolution" className="control" defaultValue="reposicion">{Object.entries(RESOLUCION).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="Compensación en soles" hint={`De 0 a ${soles(COMPENSACION_MAXIMA)}. La acuerdan la cocina y el proveedor; Mallki la registra.`}><input name="compensation" className="control" inputMode="decimal" defaultValue="0" /></Field>
      <Field label="Qué se decidió"><textarea name="note" className="control" rows={3} maxLength={300} required minLength={5} /></Field>
      <p className="text-[12.5px] text-piedra">Si es reembolso, Mallki devuelve al proveedor la comisión de ese monto.</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn-secundario" onClick={onClose}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Cerrar reclamo</button></div>
    </form>
  </Modal>;
}
