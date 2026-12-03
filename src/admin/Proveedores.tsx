// Unidad 2 (F2): curaduría de proveedores con cinco verificaciones, estados con motivo e invitaciones de las cocinas.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, X } from 'lucide-react';
import { api } from '../api';
import type { Invitacion, ProveedorAdmin } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Dato, Drawer, Estrellas, Meter, Nota, Seccion, Tabs, Vacio, cx, type Tono } from '../ui/kit';
import { CATEGORIAS, fecha, fechaHora, soles } from '../ui/format';
import { textoFlete } from '../ui/delivery';
import { diasDeReparto, MODOS_ENTREGA } from '../shared/entrega.ts';
import { CHEQUEOS } from '../common/PublicSupplier';
import { Cabecera, ModalMotivo, useGestion, ESTADOS } from './comun';

const ACCIONES: Record<string, { op: 'approve' | 'reject' | 'suspend' | 'reactivate'; label: string; peligro?: boolean }[]> = {
  pendiente: [{ op: 'approve', label: 'Aprobar' }, { op: 'reject', label: 'Rechazar', peligro: true }],
  en_revision: [{ op: 'approve', label: 'Devolver a activo' }, { op: 'suspend', label: 'Suspender', peligro: true }, { op: 'reject', label: 'Rechazar', peligro: true }],
  activo: [{ op: 'suspend', label: 'Suspender', peligro: true }],
  suspendido: [{ op: 'reactivate', label: 'Reactivar' }],
  rechazado: [{ op: 'reactivate', label: 'Reactivar' }],
};
const TEXTO_OP = { approve: 'Aprobado.', reject: 'Rechazado.', suspend: 'Suspendido: sus ofertas dejaron de mostrarse.', reactivate: 'Reactivado.' };

export default function Proveedores() {
  useTitulo('Proveedores');
  const lista = useGestion<ProveedorAdmin[]>('/admin/suppliers');
  const invites = useGestion<Invitacion[]>('/admin/invites');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'invitaciones' ? 'invitaciones' : 'curaduria';
  const [estado, setEstado] = useState('todos');
  const abierto = params.get('ver');
  const [accion, setAccion] = useState<{ op: keyof typeof TEXTO_OP; label: string; peligro?: boolean } | null>(null);
  const { busy, run } = useAction();
  if (!lista.data) return <Cargando error={lista.error} />;
  const todos = lista.data;
  const p = todos.find((x) => x.id === abierto) ?? null;
  const visibles = todos.filter((x) => estado === 'todos' || x.status === estado);
  const nuevas = (invites.data ?? []).filter((i) => i.status === 'nueva').length;
  const abrir = (id: string | null) => setParams((q) => { if (id) q.set('ver', id); else q.delete('ver'); return q; }, { replace: true });

  return <div>
    <Cabecera sistema="S1" titulo="Proveedores" fundadores={[2]} bajada="Nadie vende sin pasar las cinco verificaciones. Cada cambio de estado queda con motivo y responsable." />
    <Tabs value={tab} onChange={(v) => setParams(v === 'curaduria' ? {} : { tab: v })} items={[{ id: 'curaduria', label: 'Curaduría', count: todos.filter((x) => x.status === 'pendiente' || x.status === 'en_revision').length }, { id: 'invitaciones', label: 'Invitaciones de las cocinas', count: nuevas }]} />

    {tab === 'curaduria' && <>
      <Chips label="Estado" value={estado} onChange={setEstado} items={[{ id: 'todos', label: `Todos (${todos.length})` }, ...Object.entries(ESTADOS).filter(([k]) => todos.some((x) => x.status === k)).map(([k, [label]]) => ({ id: k, label: `${label} (${todos.filter((x) => x.status === k).length})` }))]} />
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {visibles.map((s) => { const hechas = s.checks.filter((c) => c.ok).length; return <li key={s.id}>
          <button type="button" onClick={() => abrir(s.id)} className="tarjeta flex w-full flex-col gap-2 p-4 text-left transition-shadow hover:shadow-alzada">
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0"><span className="block truncate font-titulo text-[16px] font-bold">{s.name}</span><span className="text-[12.5px] text-piedra">{CATEGORIAS[s.category]}{s.ruc ? `, RUC ${s.ruc}` : ''}</span></span>
              <Badge tono={ESTADOS[s.status]?.[1]}>{ESTADOS[s.status]?.[0] ?? s.status}</Badge>
            </span>
            <span className="grid grid-cols-3 gap-2 text-[12.5px]">
              <span><span className="block text-piedra">Ofertas vigentes</span><strong className="cifra">{s.offers}</strong></span>
              <span><span className="block text-piedra">Ventas 30 días</span><strong className="cifra">{soles(s.sales30)}</strong></span>
              <span><span className="block text-piedra">Saldo</span><strong className={cx('cifra', s.balance <= 0 && 'text-rojo')}>{soles(s.balance)}</strong></span>
            </span>
            <span className="flex items-center gap-2 text-[12.5px] text-piedra">
              <span className="w-24"><Meter label="Verificaciones" value={hechas} max={5} tono={hechas === 5 ? 'verde' : 'ambar'} /></span>{hechas} de 5 verificaciones
              {s.rating > 0 && <span className="ml-auto inline-flex items-center gap-1"><Estrellas value={s.rating / 10} size={12} />{(s.rating / 10).toFixed(1)}</span>}
              <ChevronRight size={16} className={s.rating > 0 ? '' : 'ml-auto'} aria-hidden />
            </span>
            {s.status !== 'activo' && s.review_note && <span className="rounded-control bg-papel px-2.5 py-1.5 text-[12.5px]">{s.review_note}</span>}
          </button>
        </li>; })}
      </ul>
      {!visibles.length && <Vacio titulo="Ningún proveedor en ese estado" />}
    </>}

    {tab === 'invitaciones' && <>
      <p className="mb-3 text-piedra">Las cocinas piden que Mallki sume a su casero o a un proveedor que conocen. Es la forma de que nadie pierda su relación de confianza.</p>
      {!invites.data ? <Cargando error={invites.error} /> : !invites.data.length ? <Vacio titulo="Todavía no hay invitaciones" /> : <ul className="space-y-2">
        {invites.data.map((i) => <li key={i.id} className="tarjeta flex flex-wrap items-center gap-3 p-3.5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{i.name} <Badge className="ml-1" tono={i.kind === 'casero' ? 'maiz' : 'gris'}>{i.kind === 'casero' ? 'Su casero' : 'Proveedor sugerido'}</Badge></p>
            <p className="text-[13px] text-piedra">Contacto: {i.contact}{i.category ? `, ${CATEGORIAS[i.category] ?? i.category}` : ''}. Lo pidió {i.business} el {fecha(i.created_at)}.</p>
            {i.note && <p className="text-[13px]">{i.note}</p>}
          </div>
          {i.status === 'nueva' || i.status === 'contactada' ? <div className="flex flex-wrap gap-2">
            {i.status === 'contactada' && <Badge tono="azul">Contactada</Badge>}
            {(i.status === 'nueva' ? [['contactada', 'Marcar contactada']] : []).concat([['registrada', 'Ya se registró'], ['descartada', 'Descartar']]).map(([status, label]) => <button key={status} type="button" disabled={busy} className={status === 'descartada' ? 'btn-secundario btn-chico' : 'btn-suave btn-chico'}
              onClick={() => void run(async () => { await api(`/admin/invites/${i.id}/status`, { status }); invites.hecho(); }, 'Invitación actualizada.')}>{label}</button>)}
          </div> : <Badge tono={i.status === 'registrada' ? 'verde' : 'gris'}>{i.status === 'registrada' ? 'Se registró' : 'Descartada'}</Badge>}
        </li>)}
      </ul>}
    </>}

    <Drawer open={!!p} onClose={() => abrir(null)} titulo={p?.name ?? ''} ancho="max-w-xl"
      pie={p && <div className="flex flex-wrap justify-end gap-2">
        {(ACCIONES[p.status] ?? []).map((a) => <button key={a.op} type="button" className={a.peligro ? 'btn-secundario !text-rojo' : 'btn-primario'} disabled={p.status === 'pendiente' && a.op === 'approve' && p.checks.filter((c) => c.ok).length < 5} onClick={() => setAccion(a)}>{a.label}</button>)}
      </div>}>
      {p && <>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tono={ESTADOS[p.status]?.[1]}>{ESTADOS[p.status]?.[0]}</Badge>
          <Link to={`/proveedores/${p.id}`} className="text-[13px] font-semibold text-mallki-700 underline">Ver como lo ve una cocina</Link>
        </div>
        {p.status === 'pendiente' && p.checks.filter((c) => c.ok).length < 5 && <Nota tono="azul" className="mt-3">Para aprobar una solicitud nueva faltan {5 - p.checks.filter((c) => c.ok).length} verificaciones.</Nota>}

        <Seccion titulo="Verificaciones" className="!mt-5">
          <ul className="space-y-2">{Object.entries(CHEQUEOS).map(([item, label]) => { const c = p.checks.find((x) => x.item === item); return <li key={`${p.id}-${item}`} className="tarjeta p-3">
            <div className="flex items-center gap-2">
              <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full', c?.ok ? 'bg-verde text-blanco' : c ? 'bg-rojo text-blanco' : 'bg-linea text-piedra')}>{c?.ok ? <Check size={14} aria-label="Conforme" /> : c ? <X size={14} aria-label="No conforme" /> : null}</span>
              <span className="min-w-0 flex-1 font-semibold">{label}</span>
              <button type="button" className="btn-suave btn-chico" disabled={busy || c?.ok === 1} onClick={() => void run(async () => { await api(`/admin/suppliers/${p.id}/check`, { item, ok: 1, note: 'Verificado' }); lista.hecho(); }, `${label}: conforme.`)}>Conforme</button>
              <button type="button" className="btn-secundario btn-chico" disabled={busy || c?.ok === 0} onClick={() => void run(async () => { await api(`/admin/suppliers/${p.id}/check`, { item, ok: 0, note: 'No cumple' }); lista.hecho(); }, `${label}: no conforme.`)}>No</button>
            </div>
            {c && <p className="mt-1 pl-8 text-[12px] text-piedra">{c.note ? `${c.note}. ` : ''}{fecha(c.at)}</p>}
          </li>; })}</ul>
        </Seccion>

        <Seccion titulo="Cómo entrega y cobra">
          {p.terms ? <Card><dl>
            <Dato k="Forma de entrega">{MODOS_ENTREGA[p.terms.delivery_mode] ?? p.terms.delivery_mode}</Dato>
            <Dato k="Flete">{textoFlete(p.terms)}</Dato>
            <Dato k="Pedido mínimo">{p.terms.min_order ? soles(p.terms.min_order) : 'Sin mínimo'}</Dato>
            <Dato k="Reparte">{diasDeReparto(p.terms.delivery_days)}, {p.terms.window_text}</Dato>
            <Dato k="Hora de corte">{p.terms.cutoff_hour ?? 17}:00</Dato>
            <Dato k="Zonas">{p.terms.zones}</Dato>
            <Dato k="Pagos que acepta">{p.terms.payment_methods}</Dato>
            <Dato k="Registro sanitario">{p.terms.sanitary_registry ?? 'No declara'}</Dato>
            <Dato k="Devoluciones">{p.terms.returns_policy}</Dato>
          </dl></Card> : <p className="text-piedra">Todavía no registró sus condiciones.</p>}
        </Seccion>

        <Seccion titulo="Historial">
          {p.events.length ? <ul className="space-y-2">{p.events.map((e) => <li key={e.id} className="text-[13px]">
            <p><Badge tono={ESTADOS[e.to_status]?.[1]}>{ESTADOS[e.to_status]?.[0] ?? e.to_status}</Badge> <span className="ml-1">{e.reason}</span></p>
            <p className="text-[12px] text-piedra">{fechaHora(e.at)}, {e.actor_name ?? 'regla automática'}</p>
          </li>)}</ul> : <p className="text-piedra">Sin cambios de estado.</p>}
        </Seccion>
      </>}
    </Drawer>

    <ModalMotivo open={!!accion && !!p} onClose={() => setAccion(null)} titulo={`${accion?.label ?? ''}: ${p?.name ?? ''}`} boton={accion?.label ?? ''} peligro={accion?.peligro}
      descripcion="El proveedor verá este motivo en su panel." ok={accion ? TEXTO_OP[accion.op] : undefined}
      onConfirm={async (reason) => { await api(`/admin/suppliers/${p!.id}/${accion!.op}`, { reason }); lista.hecho(); }} />
  </div>;
}
