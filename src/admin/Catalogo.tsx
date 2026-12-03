// Unidad 3 (F3): homologación, ofertas y su vigencia, fichas de producto y criterios del comparador.
import { useState, type FormEvent } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Check, Pause, Play, Search, Wand2, X } from 'lucide-react';
import { api } from '../api';
import type { CambioOrden, Homologacion, Homologaciones, OfertaAdmin, ProductoAdmin } from './types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Field, Modal, Nota, Seccion, Tabs, Vacio, cx, Mas } from '../ui/kit';
import { CATEGORIAS, DIA, diaISO, fecha, fechaHora, normalizarTexto, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { homologar } from '../shared/homologa.ts';
import { CRITERIOS_RANKING } from '../shared/ranking.ts';
import { AVISO_CAMBIO_CRITERIOS_H } from '../shared/reglas.ts';
import { CrearFicha, leerPropuesta } from './CrearFicha';
import { Cabecera, ModalMotivo, useFundador, useGestion, ESTADOS } from './comun';

type Tab = 'homologacion' | 'ofertas' | 'productos' | 'criterios';

export default function Catalogo() {
  useTitulo('Catálogo');
  const [params, setParams] = useSearchParams();
  const tab = (['homologacion', 'ofertas', 'productos', 'criterios'].includes(params.get('tab') ?? '') ? params.get('tab') : 'homologacion') as Tab;
  const homo = useGestion<Homologaciones>('/admin/homologations');
  const pendientes = homo.data?.rows.filter((r) => !r.reviewed_at).length ?? 0;

  return <div>
    <Cabecera sistema="S1" titulo="Catálogo y comparador" fundadores={[3]} bajada="Un solo nombre estándar por producto, precios vigentes y criterios de orden públicos." />
    <Tabs value={tab} onChange={(v) => setParams({ tab: v })} items={[
      { id: 'homologacion', label: 'Homologación', count: pendientes }, { id: 'ofertas', label: 'Ofertas y vigencia' },
      { id: 'productos', label: 'Fichas de producto' }, { id: 'criterios', label: 'Criterios del orden' },
    ]} />
    {tab === 'homologacion' && (homo.data ? <PorHomologar data={homo.data} hecho={homo.hecho} /> : <Cargando error={homo.error} />)}
    {tab === 'ofertas' && <Ofertas />}
    {tab === 'productos' && <Productos />}
    {tab === 'criterios' && <Criterios />}
  </div>;
}

function Probador({ productos }: { productos: Homologaciones['products'] }) {
  const [texto, setTexto] = useState('HARINA PREF. SIN PREPARAR SACO X 50KG S/ 98.50');
  const r = texto.trim() ? homologar(texto) : null;
  const p = r?.n ? productos.find((x) => x.id === r.n) : null;
  return <Card>
    <h3 className="flex items-center gap-2"><Wand2 size={17} className="text-mallki-600" aria-hidden />Probar el homologador</h3>
    <p className="mt-0.5 text-[13px] text-piedra">Escribe un producto como lo escribiría un proveedor. Es una regla explicable: tipo, medida, empaque y atributo.</p>
    <input className="control mt-3" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto del producto" />
    {r && <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.4fr]">
      <div className="rounded-control bg-papel p-3">
        <Badge tono={r.resultado === 'automatico' ? 'verde' : r.resultado === 'revision' ? 'ambar' : 'rojo'}>{r.resultado === 'automatico' ? 'Entra solo' : r.resultado === 'revision' ? 'Va a revisión' : 'No se reconoce'}</Badge>
        <p className="mt-2 font-semibold">{p ? `${p.name}, ${p.pack}` : 'Sin referencia'}</p>
        {p && <p className="text-[12.5px] text-piedra">SKU {p.sku}</p>}
        <p className="mt-1 text-[12.5px]">Confianza {Math.round(r.confianza * 100)} %{r.precio ? `, precio leído ${soles(r.precio)}` : ''}{r.marca ? `, marca ${r.marca}` : ''}</p>
      </div>
      <ul className="space-y-1 text-[13px]">
        {r.chequeos.map((c) => <li key={c.campo} className="flex items-start gap-2">
          {c.ok ? <Check size={15} className="mt-0.5 shrink-0 text-verde" aria-label="Coincide" /> : <X size={15} className="mt-0.5 shrink-0 text-rojo" aria-label="No coincide" />}
          <span><strong>{c.campo}:</strong> {c.encontrado}{c.ok ? '' : ` (se esperaba ${c.esperado})`}</span>
        </li>)}
        {r.observaciones.map((o) => <li key={o} className="text-ambar">{o}</li>)}
      </ul>
    </div>}
  </Card>;
}

function PorHomologar({ data, hecho }: { data: Homologaciones; hecho: () => void }) {
  const [elegido, setElegido] = useState<Record<string, number>>({});
  const [rechazar, setRechazar] = useState<Homologacion | null>(null);
  const [crear, setCrear] = useState<Homologacion | null>(null);
  const { busy, run } = useAction();
  const pendientes = data.rows.filter((r) => !r.reviewed_at);
  const revisadas = data.rows.filter((r) => r.reviewed_at);
  return <>
    <Probador productos={data.products} />
    <Seccion titulo="Esperan revisión" nota="Lo que el sistema reconoce con seguridad (85 % o más y sin dudas) entra solo. Aquí llega lo dudoso.">
      {!pendientes.length ? <Vacio icono={<Check size={20} />} titulo="Nada pendiente de homologar" /> : <ul className="space-y-3">{pendientes.map((h) => {
        const opciones = data.products.filter((p) => p.category === h.category);
        const valor = elegido[h.id] ?? (opciones.some((p) => p.id === h.product_id) ? h.product_id! : 0);
        return <li key={h.id} className="tarjeta p-4">
          <p className="text-[12.5px] text-piedra">{h.supplier} {h.proposal ? 'propuso' : 'escribió'}, {fechaHora(h.created_at)}:</p>
          <p className="mt-0.5 rounded-control bg-papel px-3 py-2 font-semibold">{h.raw}</p>
          <p className="mt-2 text-[13px] text-ambar">{h.detail}</p>
          {leerPropuesta(h)?.brand && <p className="text-[12.5px] text-piedra">Marca que vende: {leerPropuesta(h)!.brand}</p>}
          <p className="text-[12.5px] text-piedra">Sugerencia: {h.product ?? 'ninguna'} (confianza {Math.round(h.confidence * 100)} %){h.offer ? `, precio leído ${soles(Number(h.offer))}` : ''}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select className="control min-w-0 flex-1" aria-label="Referencia estándar" value={valor} onChange={(e) => setElegido((x) => ({ ...x, [h.id]: Number(e.target.value) }))}>
              <option value={0}>Elige la referencia estándar</option>
              {opciones.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.pack} ({p.sku})</option>)}
            </select>
            <button type="button" className="btn-primario" disabled={busy || !valor} onClick={() => void run(async () => { await api(`/admin/homologations/${h.id}/approve`, { product_id: valor }); hecho(); }, 'Homologación aprobada.')}>Aprobar</button>
            <button type="button" className="btn-secundario" onClick={() => setRechazar(h)}>Rechazar</button>
            <button type="button" className={h.proposal ? 'btn-primario' : 'btn-secundario'} onClick={() => setCrear(h)}>Crear ficha nueva</button>
          </div>
        </li>;
      })}</ul>}
    </Seccion>
    {revisadas.length > 0 && <details className="mt-4"><summary className="font-semibold text-mallki-700">Revisadas ({revisadas.length})</summary>
      <ul className="mt-2 divide-y divide-linea">{revisadas.map((h) => <li key={h.id} className="flex flex-wrap items-center gap-2 py-2 text-[13px]">
        <Badge tono={h.result === 'aprobado' ? 'verde' : 'rojo'}>{h.result === 'aprobado' ? 'Aprobada' : 'Rechazada'}</Badge>
        <span className="min-w-0 flex-1">{h.supplier}: «{h.raw}»{h.result === 'aprobado' && h.product ? `, quedó como ${h.product}` : ''}</span>
        <span className="text-piedra">{fecha(h.reviewed_at)}</span>
      </li>)}</ul>
    </details>}
    {crear && <CrearFicha fila={crear} productos={data.products} onCerrar={() => setCrear(null)} onCreada={() => { setCrear(null); hecho(); }} />}
    <ModalMotivo open={!!rechazar} onClose={() => setRechazar(null)} titulo="Rechazar homologación" descripcion={rechazar?.raw} etiqueta="Qué debe corregir el proveedor" boton="Rechazar" peligro ok="Se avisó al proveedor."
      onConfirm={async (reason) => { await api(`/admin/homologations/${rechazar!.id}/reject`, { reason }); hecho(); }} />
  </>;
}

type Filtro = 'todas' | 'vigentes' | 'vencidas' | 'pausadas' | 'lote';

function Ofertas() {
  const datos = useGestion<{ rows: OfertaAdmin[]; vigencia: number; now: number }>('/admin/offers');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [texto, setTexto] = useState('');
  const [accion, setAccion] = useState<{ o: OfertaAdmin; op: 'pause' | 'enable' } | null>(null);
  const [limite, setLimite] = useState(25);
  if (!datos.data) return <Cargando error={datos.error} />;
  const { rows, vigencia, now } = datos.data;
  const porVencerLote = (o: OfertaAdmin) => !!o.lot_expiry && o.lot_expiry < now + 60 * DIA;
  const pasa: Record<Filtro, (o: OfertaAdmin) => boolean> = {
    todas: () => true, vigentes: (o) => o.fresh && !!o.enabled, vencidas: (o) => !o.fresh, pausadas: (o) => !o.enabled, lote: porVencerLote,
  };
  const q = normalizarTexto(texto);
  const visibles = rows.filter((o) => pasa[filtro](o) && (!q || normalizarTexto(`${o.product} ${o.supplier} ${o.sku}`).includes(q)));
  const cuenta = (f: Filtro) => rows.filter(pasa[f]).length;
  return <>
    <Nota tono="azul" className="mb-3">Un precio vale {vigencia} días desde que el proveedor lo confirma. Pasado ese plazo la oferta sale del comparador sola, hasta que la vuelva a confirmar.</Nota>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3 top-3 text-piedra" aria-hidden />
        <input className="control !pl-9" placeholder="Buscar producto, proveedor o SKU" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar ofertas" />
      </label>
      <Chips label="Filtrar ofertas" value={filtro} onChange={setFiltro} items={[
        { id: 'todas', label: `Todas (${rows.length})` }, { id: 'vigentes', label: `Vigentes (${cuenta('vigentes')})` }, { id: 'vencidas', label: `Sin confirmar (${cuenta('vencidas')})` },
        { id: 'lote', label: `Lote por vencer (${cuenta('lote')})` }, { id: 'pausadas', label: `Pausadas (${cuenta('pausadas')})` },
      ]} />
    </div>
    <div className="tarjeta overflow-x-auto"><table className="tabla min-w-[760px]">
      <thead><tr><th>Producto</th><th>Proveedor</th><th className="!text-right">Precio</th><th>Vigencia del precio</th><th>Vence el lote</th><th className="!text-right">Stock</th><th><span className="sr-only">Acciones</span></th></tr></thead>
      <tbody>{visibles.slice(0, limite).map((o) => <tr key={o.id} className={cx(!o.enabled && 'opacity-60')}>
        <td><Link to={`/catalogo/${o.product_id}`} className="font-semibold text-mallki-700 hover:underline">{o.product}</Link><span className="block text-[12px] text-piedra">{o.sku}</span></td>
        <td>{o.supplier}{o.supplier_status !== 'activo' && <Badge className="ml-1" tono="ambar">{ESTADOS[o.supplier_status]?.[0] ?? o.supplier_status}</Badge>}</td>
        <td className="precio text-right">{soles(o.price)}</td>
        <td>{!o.enabled ? <Badge>Pausada</Badge> : o.fresh ? <Badge tono={o.confirmed_at + vigencia * DIA - now < 2 * DIA ? 'ambar' : 'verde'}>Hasta {fecha(o.confirmed_at + vigencia * DIA)}</Badge> : <Badge tono="rojo">Sin confirmar desde {fecha(o.confirmed_at)}</Badge>}</td>
        <td className="whitespace-nowrap">{o.lot_expiry ? <span className={cx(porVencerLote(o) && 'font-semibold text-ambar')}>{fecha(o.lot_expiry)}</span> : <span className="text-piedra">No declara</span>}</td>
        <td className="cifra text-right">{o.stock ?? '—'}</td>
        <td className="text-right">{o.enabled
          ? <button type="button" className="btn-secundario btn-chico" onClick={() => setAccion({ o, op: 'pause' })}><Pause size={13} aria-hidden />Pausar</button>
          : <button type="button" className="btn-suave btn-chico" onClick={() => setAccion({ o, op: 'enable' })}><Play size={13} aria-hidden />Activar</button>}</td>
      </tr>)}</tbody>
    </table></div>
    <Mas quedan={visibles.length - limite} onClick={() => setLimite(limite + 40)} />
    {!visibles.length && <p className="mt-2 text-piedra">Ninguna oferta con ese filtro.</p>}
    <ModalMotivo open={!!accion} onClose={() => setAccion(null)} titulo={`${accion?.op === 'pause' ? 'Pausar' : 'Activar'} oferta`} descripcion={accion ? `${accion.o.product}, de ${accion.o.supplier}` : ''} boton={accion?.op === 'pause' ? 'Pausar' : 'Activar'} peligro={accion?.op === 'pause'} ok="Oferta actualizada."
      onConfirm={async (reason) => { await api(`/admin/offers/${accion!.o.id}/${accion!.op}`, { reason }); datos.hecho(); }} />
  </>;
}

function Productos() {
  const datos = useGestion<ProductoAdmin[]>('/admin/products');
  const [categoria, setCategoria] = useState('todas');
  const [editar, setEditar] = useState<ProductoAdmin | null>(null);
  const { busy, run } = useAction();
  if (!datos.data) return <Cargando error={datos.error} />;
  const visibles = datos.data.filter((p) => categoria === 'todas' || p.category === categoria);
  const guardar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      await api(`/admin/products/${editar!.id}`, {
        name: texto('name'), pack: texto('pack'), storage: texto('storage'), quality: texto('quality'), uses: texto('uses'),
        min_shelf_days: texto('min_shelf_days') ? Number(texto('min_shelf_days')) : null, eco: f.get('eco') ? 1 : 0, active: f.get('active') ? 1 : 0,
      });
      setEditar(null); datos.hecho();
    }, 'Ficha actualizada.');
  };
  return <>
    <Chips label="Categoría" value={categoria} onChange={setCategoria} items={[{ id: 'todas', label: 'Todas' }, ...Object.entries(CATEGORIAS).map(([id, label]) => ({ id, label }))]} />
    <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visibles.map((p) => <li key={p.id} className={cx('tarjeta flex gap-3 p-3', !p.active && 'opacity-60')}>
      <ProductArt product={p.id} empaque={p.package} size={64} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{p.name}</p>
        <p className="text-[12.5px] text-piedra">{p.pack}</p>
        <p className="text-[12px] text-piedra">{p.sku}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tono={p.offers >= 3 ? 'verde' : p.offers === 2 ? 'ambar' : 'rojo'}>{p.offers} {p.offers === 1 ? 'oferta' : 'ofertas'}</Badge>
          {!!p.anchor && <Badge tono="maiz">Ancla</Badge>}
          <button type="button" className="btn-suave btn-chico ml-auto" onClick={() => setEditar(p)}>Editar ficha</button>
        </div>
      </div>
    </li>)}</ul>
    <Modal open={!!editar} onClose={() => setEditar(null)} titulo={`Ficha ${editar?.sku ?? ''}`}>
      {editar && <form onSubmit={guardar} className="space-y-3">
        <Field label="Nombre estándar"><input name="name" className="control" defaultValue={editar.name} required minLength={2} maxLength={100} /></Field>
        <Field label="Presentación"><input name="pack" className="control" defaultValue={editar.pack} required minLength={2} maxLength={100} /></Field>
        <Field label="Cómo se conserva"><textarea name="storage" className="control" rows={2} defaultValue={editar.storage ?? ''} maxLength={240} /></Field>
        <Field label="Qué revisar al recibir"><textarea name="quality" className="control" rows={2} defaultValue={editar.quality ?? ''} maxLength={300} /></Field>
        <Field label="Usos en cocina"><input name="uses" className="control" defaultValue={editar.uses ?? ''} maxLength={200} /></Field>
        <Field label="Vida útil mínima al entregar (días)" hint="Si el proveedor declara un vencimiento más cercano, la plataforma lo marca."><input name="min_shelf_days" type="number" min={0} max={3650} className="control" defaultValue={editar.min_shelf_days ?? ''} /></Field>
        <label className="flex items-center gap-2"><input type="checkbox" name="eco" defaultChecked={!!editar.eco} />Es de menor impacto ambiental</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={!!editar.active} />Visible en el catálogo</label>
        <div className="flex justify-end gap-2"><button type="button" className="btn-secundario" onClick={() => setEditar(null)}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Guardar ficha</button></div>
      </form>}
    </Modal>
  </>;
}

function Criterios() {
  const cambios = useLoad<CambioOrden[]>('/ranking-changes');
  const yo = useFundador();
  const [texto, setTexto] = useState('');
  const [fechaEfecto, setFechaEfecto] = useState('');
  const { busy, run } = useAction();
  const ahora = Math.floor(Date.now() / 1000);
  const minimo = diaISO(ahora + (AVISO_CAMBIO_CRITERIOS_H + 24) * 3600);
  const anunciar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/admin/ranking-changes', { description: texto, effective_at: Math.floor(new Date(`${fechaEfecto}T09:00:00-05:00`).getTime() / 1000) });
      setTexto(''); setFechaEfecto(''); cambios.recargar();
    }, 'Cambio anunciado a todos.');
  };
  return <div className="grid gap-4 lg:grid-cols-2">
    <Card>
      <h3>Cómo ordena hoy el comparador</h3>
      <ol className="mt-2 space-y-2">{CRITERIOS_RANKING.map((c, i) => <li key={c} className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mallki-50 text-[12px] font-bold text-mallki-700">{i + 1}</span><span>{c}</span>
      </li>)}</ol>
    </Card>
    <Card>
      <h3>Anunciar un cambio</h3>
      <p className="mt-0.5 text-[13px] text-piedra">Cualquier cambio se publica con al menos {AVISO_CAMBIO_CRITERIOS_H} horas de anticipación (mecanismo M4). La posición nunca se vende.</p>
      <form onSubmit={anunciar} className="mt-3 space-y-3">
        <Field label="Qué cambia y por qué"><textarea className="control" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} required minLength={5} maxLength={400} /></Field>
        <Field label="Desde cuándo"><input type="date" className="control" min={minimo} value={fechaEfecto} onChange={(e) => setFechaEfecto(e.target.value)} required /></Field>
        <button type="submit" className="btn-primario" disabled={busy || yo !== 3}>Anunciar cambio</button>
        {yo !== 3 && <p className="text-[12.5px] text-piedra">Lo anuncia el Fundador 3, responsable de la Unidad 3.</p>}
      </form>
      {!!cambios.data?.length && <><h4 className="mt-4 text-[13px] font-semibold">Cambios anunciados</h4>
        <ul className="mt-1 divide-y divide-linea">{cambios.data.map((c) => <li key={c.id} className="py-2 text-[13px]">
          <p>{c.description}</p><p className="text-piedra">Anunciado {fecha(c.announced_at)}, rige desde {fecha(c.effective_at)}.</p>
        </li>)}</ul></>}
    </Card>
  </div>;
}
