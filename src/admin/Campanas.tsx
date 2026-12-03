// Campañas: cada una tiene unidad encargada, fundador responsable, presupuesto, tareas y semáforo de oferta.
import { useState, type FormEvent } from 'react';
import { CalendarDays, Check, Plus, Users } from 'lucide-react';
import { api } from '../api';
import type { CampanaAdmin, Campanas as Datos } from './types';
import { useAction, useAviso, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Field, Modal, Seccion, Vacio, cx } from '../ui/kit';
import { aCentimos, diaISO, fecha, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { OFERTAS_AMBAR, OFERTAS_VERDE } from '../shared/reglas.ts';
import { FUNDADORES } from '../shared/gobierno.ts';
import { Avatar, Cabecera, ModalMotivo, useFundador, useGestion } from './comun';

const UNIDADES = { U1: 'U1 Comprador', U2: 'U2 Proveedor', U3: 'U3 Analítica' } as const;
const semaforo = (n: number) => (n >= OFERTAS_VERDE ? 'verde' : n >= OFERTAS_AMBAR ? 'ambar' : 'rojo') as 'verde' | 'ambar' | 'rojo';

export default function PantallaCampanas() {
  useTitulo('Campañas');
  const datos = useGestion<Datos>('/admin/campaigns');
  const [nueva, setNueva] = useState(false);
  const [tarea, setTarea] = useState<CampanaAdmin | null>(null);
  const yo = useFundador();
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const { campaigns, products } = datos.data;
  const activas = campaigns.filter((c) => c.status !== 'cerrada');
  const cerradas = campaigns.filter((c) => c.status === 'cerrada');

  return <div>
    <Cabecera sistema="S1" titulo="Campañas" fundadores={[1, 2, 3]} bajada={`Ninguna campaña sale sin oferta suficiente: si menos de ${OFERTAS_VERDE} proveedores tienen oferta vigente del producto, queda postergada sola.`}
      acciones={<button type="button" className="btn-primario" onClick={() => setNueva(true)} disabled={!yo}><Plus size={16} aria-hidden />Nueva campaña</button>} />

    {!activas.length ? <Vacio titulo="No hay campañas en marcha" /> : <ul className="grid gap-4 lg:grid-cols-2">{activas.map((c) => {
      const hechas = c.tasks.filter((t) => t.done_at).length;
      return <li key={c.id} className="tarjeta flex flex-col p-4">
        <div className="flex gap-3">
          <ProductArt product={c.product_id} size={60} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="min-w-0">{c.name}</h3><Badge tono={c.status === 'abierta' ? 'verde' : 'ambar'}>{c.status === 'abierta' ? 'Abierta' : 'Postergada'}</Badge></div>
            <p className="text-[13px] text-piedra">{c.product}{c.partner ? `, con ${c.partner}` : ''}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
          <p><span className="block text-[12px] text-piedra">Inicia</span><span className="inline-flex items-center gap-1 font-semibold"><CalendarDays size={13} aria-hidden />{fecha(c.starts_at)}</span></p>
          <p><span className="block text-[12px] text-piedra">Meta</span><span className="inline-flex items-center gap-1 font-semibold"><Users size={13} aria-hidden />{c.target_buyers} cocinas</span></p>
          <p><span className="block text-[12px] text-piedra">Presupuesto</span><span className="font-semibold">{soles(c.budget)}</span></p>
          <p><span className="block text-[12px] text-piedra">Ofertas hoy</span><Badge tono={semaforo(c.offers)}>{c.offers}</Badge></p>
        </div>
        <p className="mt-2 text-[12.5px] text-piedra">{c.reason}</p>
        <div className="mt-3 flex items-center gap-2 rounded-control bg-papel px-3 py-2 text-[13px]">
          <Avatar n={c.owner_founder} size={24} /><span>Encargada: <strong>{UNIDADES[c.unit]}</strong>. Responde el Fundador {c.owner_founder}.</span>
        </div>
        <p className="mt-3 text-[13px] font-semibold">Tareas ({hechas} de {c.tasks.length})</p>
        <ul className="mt-1 space-y-1">{c.tasks.map((t) => <li key={t.id} className="flex items-center gap-2 text-[13px]">
          <button type="button" disabled={busy || !!t.done_at} aria-label={t.done_at ? 'Tarea completa' : `Completar: ${t.title}`}
            className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-[6px] border', t.done_at ? 'border-verde bg-verde text-blanco' : 'border-linea bg-blanco hover:border-mallki-500')}
            onClick={() => void run(async () => { await api(`/admin/tasks/${t.id}/done`, {}); datos.hecho(); }, 'Tarea completada.')}>{t.done_at && <Check size={14} aria-hidden />}</button>
          <span className={cx('min-w-0 flex-1', !!t.done_at && 'text-piedra line-through')}>{t.title}</span><Avatar n={t.founder_no} size={20} />
        </li>)}{!c.tasks.length && <li className="text-[13px] text-piedra">Sin tareas todavía.</li>}</ul>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          <button type="button" className="btn-suave btn-chico" onClick={() => setTarea(c)}>Agregar tarea</button>
          <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/campaigns/${c.id}/close`, {}); datos.hecho(); }, 'Campaña cerrada.')}>Cerrar campaña</button>
        </div>
      </li>;
    })}</ul>}

    {cerradas.length > 0 && <Seccion titulo="Cerradas"><ul className="tarjeta divide-y divide-linea">{cerradas.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 p-3 text-[13px]">
      <strong className="min-w-0 flex-1">{c.name}</strong><span className="text-piedra">{UNIDADES[c.unit]}, {fecha(c.starts_at)}, {soles(c.budget)}</span>
    </li>)}</ul></Seccion>}

    {nueva && <NuevaCampana productos={products} onClose={() => setNueva(false)} hecho={datos.hecho} />}
    <ModalMotivo open={!!tarea} onClose={() => setTarea(null)} titulo="Agregar tarea" descripcion={tarea?.name} etiqueta="Qué hay que hacer" min={3} boton="Agregar" ok="Tarea agregada."
      campos={[{ name: 'founder', label: 'Responsable', type: 'select', options: FUNDADORES.map((f) => ({ value: String(f.n), label: `F${f.n} ${f.rol}` })), defaultValue: String(tarea?.owner_founder ?? 1) }]}
      onConfirm={async (title, extra) => { await api(`/admin/campaigns/${tarea!.id}/task`, { title, founder_no: Number(extra.founder) }); datos.hecho(); }} />
  </div>;
}

function NuevaCampana({ productos, onClose, hecho }: { productos: Datos['products']; onClose: () => void; hecho: () => void }) {
  const { busy, run } = useAction();
  const avisar = useAviso();
  const yo = useFundador() ?? 1;
  const activos = productos.filter((p) => p.active);
  const [producto, setProducto] = useState(activos.find((p) => p.offers >= OFERTAS_VERDE)?.id ?? activos[0]?.id);
  const elegido = activos.find((p) => p.id === producto);
  const crear = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      const presupuesto = aCentimos(texto('budget') || '0');
      if (presupuesto === null) throw new Error('Escribe el presupuesto en soles.');
      const primera = texto('task');
      const r = await api<{ id: string; status: string }>('/admin/campaigns', {
        name: texto('name'), product_id: producto, starts_at: Math.floor(new Date(`${texto('start')}T09:00:00-05:00`).getTime() / 1000),
        target_buyers: Number(texto('target')), partner: texto('partner'), unit: texto('unit'), owner_founder: Number(texto('owner')), budget: presupuesto,
      });
      if (primera) await api(`/admin/campaigns/${r.id}/task`, { title: primera, founder_no: Number(texto('owner')) });
      onClose(); hecho();
      avisar(r.status === 'postergada' ? 'Quedó postergada: todavía no hay oferta suficiente para ese producto.' : 'Campaña creada con sus tareas.', r.status === 'postergada');
    });
  };
  return <Modal open onClose={onClose} titulo="Nueva campaña">
    <form onSubmit={crear} className="grid gap-3 sm:grid-cols-2">
      <Field label="Nombre" className="sm:col-span-2"><input name="name" className="control" required minLength={3} maxLength={100} /></Field>
      <Field label="Producto" className="sm:col-span-2"><select className="control" value={producto} onChange={(e) => setProducto(Number(e.target.value))}>
        {activos.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.offers} ofertas)</option>)}
      </select></Field>
      {elegido && <p className="sm:col-span-2"><Badge tono={semaforo(elegido.offers)}>{elegido.offers >= OFERTAS_VERDE ? 'Oferta suficiente: se abre' : `${elegido.offers} de ${OFERTAS_VERDE} ofertas necesarias: quedará postergada`}</Badge></p>}
      <Field label="Fecha de inicio"><input name="start" type="date" className="control" required min={diaISO(Math.floor(Date.now() / 1000))} /></Field>
      <Field label="Meta de cocinas"><input name="target" type="number" className="control" min={1} max={10000} defaultValue={10} required /></Field>
      <Field label="Unidad encargada"><select name="unit" className="control">{Object.entries(UNIDADES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <Field label="Fundador responsable"><select name="owner" className="control" defaultValue={yo}>{FUNDADORES.map((f) => <option key={f.n} value={f.n}>F{f.n} {f.rol}</option>)}</select></Field>
      <Field label="Presupuesto en soles"><input name="budget" className="control" inputMode="decimal" defaultValue="0" /></Field>
      <Field label="Aliado (opcional)"><input name="partner" className="control" maxLength={100} placeholder="Gremio, mercado o asociación" /></Field>
      <Field label="Tarea adicional (opcional)" className="sm:col-span-2" hint="Se crean tres tareas estándar para los Fundadores 2, 1 y 3."><input name="task" className="control" maxLength={120} /></Field>
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secundario" onClick={onClose}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Crear campaña</button></div>
    </form>
  </Modal>;
}
