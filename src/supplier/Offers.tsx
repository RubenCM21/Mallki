// Mis ofertas: vigencia del precio, stock, lote, vencimiento y posición en el comparador.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, PackagePlus, Pause, Pencil, RefreshCw } from 'lucide-react';
import { api } from '../api';
import type { Insights, Product, SupplierCatalogData } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Chips, Field, Modal, Nota, PageHeader, Stat, Vacio, cx } from '../ui/kit';
import { DIA, fecha, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { diasVigencia, VigenciaBadge } from '../ui/delivery';
import { precioPorMedida } from '../shared/catalogo.ts';
import { POR_VENCER_DIAS } from '../shared/reglas.ts';
import { OfferForm, type OfertaPropia } from './OfferForm';

type Filtro = 'todas' | 'vencidas' | 'por_vencer' | 'sin_stock' | 'pausadas';

export default function OffersPage() {
  useTitulo('Mis ofertas');
  const { data, error, recargar } = useLoad<SupplierCatalogData>('/supplier/catalog');
  const insights = useLoad<Insights>('/supplier/insights');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [editar, setEditar] = useState<{ product: Product; offer: OfertaPropia } | null>(null);
  const [confirmar, setConfirmar] = useState<OfertaPropia | null>(null);
  const [stock, setStock] = useState('');
  const { busy, run } = useAction();
  if (!data) return <Cargando error={error} />;
  const { offers, products, vigencia, now, nino, supplier } = data;
  const estado = (o: OfertaPropia) => ({
    pausada: !o.enabled,
    vencida: Boolean(o.enabled) && diasVigencia(o.confirmed_at, vigencia, now) <= 0,
    porVencer: Boolean(o.enabled) && diasVigencia(o.confirmed_at, vigencia, now) > 0 && diasVigencia(o.confirmed_at, vigencia, now) <= POR_VENCER_DIAS,
    sinStock: o.stock === 0,
    loteCorto: Boolean(o.lot_expiry && o.min_shelf_days && o.lot_expiry < now + o.min_shelf_days * DIA),
  });
  const cuenta = {
    vencidas: offers.filter((o) => estado(o).vencida).length, por_vencer: offers.filter((o) => estado(o).porVencer).length,
    sin_stock: offers.filter((o) => estado(o).sinStock).length, pausadas: offers.filter((o) => estado(o).pausada).length,
  };
  const visibles = offers.filter((o) => filtro === 'todas' || (filtro === 'vencidas' && estado(o).vencida) || (filtro === 'por_vencer' && estado(o).porVencer)
    || (filtro === 'sin_stock' && estado(o).sinStock) || (filtro === 'pausadas' && estado(o).pausada));
  const todas = () => void run(async () => {
    const r = await api<{ count: number }>('/supplier/catalog/confirm-all', {});
    recargar(); insights.recargar();
    return r;
  }, 'Confirmaste todos tus precios activos.');
  const confirmarUna = () => confirmar && void run(async () => {
    await api(`/supplier/catalog/${encodeURIComponent(confirmar.id)}/confirm`, stock === '' ? {} : { stock: Number(stock) });
    setConfirmar(null); recargar();
  }, 'Precio confirmado.');

  return <div>
    <PageHeader titulo="Mis ofertas" bajada={`Un precio vale ${vigencia} días desde que lo confirmas. Después sale del comparador solo.`}
      acciones={<>
        <button type="button" className="btn-primario" disabled={busy || !offers.length} onClick={todas}><CheckCheck size={16} aria-hidden />Confirmar todos</button>
        <Link to="/proveedor/publicar" className="btn-secundario"><PackagePlus size={16} aria-hidden />Publicar más</Link>
      </>} />
    {nino && <Nota tono="ambar" className="mb-4" titulo="Protocolo El Niño activo">La vigencia se acortó a {vigencia} días para que ningún comprador vea precios viejos.</Nota>}
    {supplier.status !== 'activo' && <Nota tono="azul" className="mb-4">Tus ofertas se mostrarán cuando tu cuenta esté activa.</Nota>}

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Publicadas" valor={offers.length} />
      <Stat label="Fuera del comparador" valor={cuenta.vencidas + cuenta.pausadas} tono={cuenta.vencidas ? 'rojo' : undefined} />
      <Stat label="Por vencer" valor={cuenta.por_vencer} tono={cuenta.por_vencer ? 'ambar' : undefined} />
      <Stat label="Sin stock" valor={cuenta.sin_stock} tono={cuenta.sin_stock ? 'ambar' : undefined} />
    </div>

    <div className="my-4">
      <Chips label="Filtrar ofertas" value={filtro} onChange={setFiltro} items={[
        { id: 'todas', label: `Todas (${offers.length})` }, { id: 'vencidas', label: `Vencidas (${cuenta.vencidas})` },
        { id: 'por_vencer', label: `Por vencer (${cuenta.por_vencer})` }, { id: 'sin_stock', label: `Sin stock (${cuenta.sin_stock})` },
        { id: 'pausadas', label: `Pausadas (${cuenta.pausadas})` },
      ]} />
    </div>

    {!visibles.length ? <Vacio icono={<PackagePlus size={22} />} titulo={offers.length ? 'Nada con ese filtro' : 'Aún no tienes ofertas'}
      accion={!offers.length && <Link to="/proveedor/publicar" className="btn-primario">Publicar productos</Link>}>
      {offers.length ? 'Cambia el filtro para ver las demás.' : 'Pega tu lista y Mallki la ordena por ti.'}
    </Vacio> : <ul className="space-y-3">
      {visibles.map((o) => {
        const e = estado(o);
        const p = products.find((x) => x.id === o.product_id);
        const pos = insights.data?.positions.find((x) => x.id === o.id);
        const medida = precioPorMedida(o.price, o.product_id, o);
        return <li key={o.id} className={cx('tarjeta grid gap-3 p-4 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center', (e.vencida || e.pausada) && 'bg-papel')}>
          <ProductImage product={o.product_id} offerId={o.id} hasPhoto={o.has_photo} size={68} />
          <div className="min-w-0">
            <p className="font-semibold">{o.product}</p>
            <p className="text-[12.5px] text-piedra">{o.pack}{o.brand ? `, ${o.brand}` : ''}</p>
            <p className="font-mono text-[11px] text-piedra">{o.sku}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {e.pausada ? <Badge tono="gris">Pausada</Badge> : <VigenciaBadge confirmedAt={o.confirmed_at} vigencia={vigencia} now={now} />}
              {e.sinStock && <Badge tono="rojo">Sin stock</Badge>}
              {e.loteCorto && <Badge tono="rojo">Lote con poca vida útil</Badge>}
              {pos && <Badge tono={pos.rank === 1 ? 'verde' : 'gris'}>Puesto {pos.rank}</Badge>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
            <div><dt className="text-piedra">Precio</dt><dd className="precio text-[18px]">{soles(o.price)}</dd>{medida && <dd className="text-[11.5px] text-piedra">{soles(medida.valor)}/{medida.medida}</dd>}</div>
            <div><dt className="text-piedra">Stock</dt><dd className="cifra font-semibold">{o.stock ?? 'Sin control'}</dd></div>
            <div><dt className="text-piedra">Lote</dt><dd>{o.lot_code ?? '—'}</dd></div>
            <div><dt className="text-piedra">Vence</dt><dd className={cx(e.loteCorto && 'font-semibold text-rojo')}>{o.lot_expiry ? fecha(o.lot_expiry) : '—'}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-1.5 md:flex-col">
            <button type="button" className="btn-suave btn-chico" onClick={() => { setConfirmar(o); setStock(o.stock === null || o.stock === undefined ? '' : String(o.stock)); }}><RefreshCw size={14} aria-hidden />{e.pausada ? 'Reactivar' : 'Confirmar'}</button>
            {p && <button type="button" className="btn-secundario btn-chico" onClick={() => setEditar({ product: p, offer: o })}><Pencil size={14} aria-hidden />Editar</button>}
            {!e.pausada && <button type="button" className="btn-texto btn-chico" disabled={busy}
              onClick={() => void run(async () => { await api(`/supplier/catalog/${encodeURIComponent(o.id)}/pause`, {}); recargar(); }, 'Oferta pausada: ya no se muestra.')}><Pause size={14} aria-hidden />Pausar</button>}
          </div>
        </li>;
      })}
    </ul>}
    <p className="mt-3 text-[12.5px] text-piedra">{plural(offers.length, 'oferta')}. {insights.data ? 'El puesto compara el precio de cada producto con las demás ofertas vigentes.' : <>Con el <Link to="/planes" className="enlace">Plan Predictivo</Link> ves en qué puesto está cada precio.</>}</p>

    {editar && <OfferForm product={editar.product} offer={editar.offer} onCerrar={() => setEditar(null)} onGuardado={() => { setEditar(null); recargar(); insights.recargar(); }} />}
    <Modal open={Boolean(confirmar)} onClose={() => setConfirmar(null)} titulo="Confirmar precio y stock"
      pie={<><button type="button" className="btn-texto" onClick={() => setConfirmar(null)}>Cancelar</button><button type="button" className="btn-primario" disabled={busy} onClick={confirmarUna}>Confirmar</button></>}>
      {confirmar && <>
        <p className="mb-3">{confirmar.product} a <strong>{soles(confirmar.price)}</strong>. Confirma que ese precio sigue vigente.</p>
        <Field label="Stock disponible hoy" hint="Opcional"><input className="control" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))} /></Field>
      </>}
    </Modal>
  </div>;
}
