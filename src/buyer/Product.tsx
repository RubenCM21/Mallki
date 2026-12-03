import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronDown, ChevronLeft, ClipboardList, Leaf, Store, Truck } from 'lucide-react';
import type { Offer, ProductDetail } from '../types';
import { useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Dato, Drawer, Estrellas, Nota, Seccion, Stepper, Vacio, cx } from '../ui/kit';
import { alzaPlanB } from '../shared/reglas.ts';
import { CATEGORIAS, fecha, fechaDia, pct, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { FichaDespacho, PorQue, razones, textoFlete, VigenciaBadge } from '../ui/delivery';
import { LineChart, COLOR_SERIE } from '../ui/charts';
import { useAgregar } from '../ui/cart';
import { ficha, precioPorMedida } from '../shared/catalogo.ts';
import { costo, ordenar } from '../shared/ranking.ts';
import { fechaPrevista } from '../shared/entrega.ts';
import { Liquidez } from './Catalog';

export default function ProductPage() {
  const { id } = useParams();
  const { account } = useSesion();
  const detail = useLoad<ProductDetail>(`/products/${Number(id) || 0}`);
  const [qty, setQty] = useState(1);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [ficha_, setFicha] = useState<Offer | null>(null);
  const { agregar, busy, puede } = useAgregar();
  useTitulo(detail.data?.product?.name ?? 'Producto');
  if (!detail.data) return <Cargando error={detail.error} />;
  const { product: p, offers, history, changes, similar, now, vigencia } = detail.data;
  if (!p) return <Vacio titulo="Ese producto no existe" accion={<Link className="btn-primario" to="/catalogo">Ir al catálogo</Link>} />;
  const f = ficha(p.id);
  const orden = ordenar(offers, qty);
  const medidaMin = orden[0] ? precioPorMedida(orden[0].price, p.id, p) : null;
  const foto = offers.find((o) => o.has_photo);
  const alza = alzaPlanB(history);

  return <div>
    <Link to="/catalogo" className="btn-texto btn-chico -ml-2 mb-2"><ChevronLeft size={16} aria-hidden />Catálogo</Link>
    <section className="tarjeta grid gap-5 p-4 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,280px)]">
      <div className="grid place-items-center rounded-tarjeta bg-papel p-3"><ProductImage product={p.id} offerId={foto?.id} hasPhoto={foto?.has_photo} empaque={p.package} size={168} className="bg-transparent" /></div>
      <div className="min-w-0">
        <div className="flex flex-wrap gap-1.5">
          <Liquidez n={offers.length} />
          <Badge>{CATEGORIAS[p.category]}</Badge>
          <Badge>{p.subcategory}</Badge>
          {!!p.eco && <Badge tono="verde" icono={<Leaf size={11} aria-hidden />}>Biodegradable</Badge>}
        </div>
        <h1 className="mt-2">{p.name}</h1>
        <p className="text-[15px] text-piedra">{p.pack}</p>
        <p className="mt-1 text-[13px]">Código SKU <strong className="cifra">{p.sku}</strong></p>
        {orden[0] ? <p className="mt-3">
          <span className="text-[13px] text-piedra">Mejor costo para {plural(qty, 'unidad', 'unidades')}, flete incluido: </span>
          <span className="precio text-[24px]">{soles(costo(orden[0], qty).total)}</span>
          {medidaMin && <span className="ml-2 text-[13px] text-piedra">({soles(medidaMin.valor)} por {medidaMin.medida} sin flete)</span>}
        </p> : <p className="mt-3 font-semibold text-ambar">Sin oferta vigente en este momento.</p>}
      </div>
      <div>
        <h2 className="mb-1 text-[15px]">Ficha técnica</h2>
        <dl>
          <Dato k="Presentación">{f?.comoLlega ?? p.pack}</Dato>
          <Dato k="Peso aproximado">{p.weight_kg} kg</Dato>
          <Dato k="Calidad esperada">{p.quality ?? 'Por completar'}</Dato>
          <Dato k="Conservación">{p.storage ?? 'Por completar'}</Dato>
          <Dato k="Se usa en">{p.uses ?? 'Por completar'}</Dato>
          <Dato k="Vida útil mínima al llegar">{p.min_shelf_days ? `${p.min_shelf_days} días` : 'No vence'}</Dato>
        </dl>
      </div>
    </section>

    {alza !== null && <Nota tono="ambar" titulo={`Plan B: subió ${alza} % en 3 meses`} className="mt-4">
      {orden.length > 1 ? `Hoy tienes ${orden.length} ofertas vigentes. Compara y deja elegido un respaldo antes de que falte.`
        : 'Hay pocas ofertas vigentes. Pide ayuda para conseguir un respaldo antes de que falte.'}
    </Nota>}

    <Seccion titulo="Ofertas vigentes" nota="Mismo producto, distintos proveedores. El orden cambia según tu cantidad."
      accion={<label className="flex items-center gap-2 text-[13.5px] font-semibold">Cantidad<Stepper label="Cantidad a comparar" value={qty} min={1} onChange={setQty} /></label>}>
      {!orden.length && <Vacio icono={<Store size={22} />} titulo="Nadie tiene este precio vigente hoy">Los proveedores deben confirmar sus precios cada {vigencia} días. Cuando haya oferta aparecerá aquí.</Vacio>}
      <ol className="space-y-3">
        {orden.map((o, i) => {
          const c = costo(o, qty);
          const r = razones(o, offers, qty, now, vigencia);
          const abiertaEsta = abierta === o.id;
          const llega = fechaPrevista(now, o.delivery_hours, o);
          return <li key={o.id} className={cx('tarjeta overflow-hidden', i === 0 && 'ring-2 ring-mallki-500')}>
            <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center">
              <div className="flex min-w-0 gap-3">
                <span className={cx('precio grid h-9 w-9 shrink-0 place-items-center rounded-full text-[16px]', i === 0 ? 'bg-mallki-600 text-blanco' : 'bg-papel')} aria-label={`Puesto ${i + 1}`}>{i + 1}</span>
                <div className="min-w-0">
                  <Link to={`/proveedores/${o.supplier_id}`} className="font-titulo text-[16px] font-semibold hover:underline">{o.supplier}</Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-piedra">
                    {o.stats.ratings ? <span className="flex items-center gap-1"><Estrellas value={o.stats.average ?? 0} size={12} />{o.stats.average?.toFixed(1)} ({o.stats.ratings})</span> : <span>Sin calificaciones</span>}
                    {o.stats.on_time_pct !== null && <span>{pct(o.stats.on_time_pct)} a tiempo</span>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <VigenciaBadge confirmedAt={o.confirmed_at} vigencia={vigencia} now={now} />
                    {i === 0 && <Badge tono="mallki" icono={<Check size={11} aria-hidden />}>Más conveniente</Badge>}
                    {c.sinStock && <Badge tono="rojo">Sin stock suficiente</Badge>}
                    {c.bajoMinimo && <Badge tono="ambar">Bajo el mínimo</Badge>}
                  </div>
                  {o.brand && <p className="mt-1 text-[12.5px] text-piedra">Marca {o.brand}{o.origin ? `, ${o.origin}` : ''}</p>}
                </div>
              </div>
              <div className="text-[13px]">
                <p className="flex items-center gap-1.5"><Truck size={14} className="text-mallki-500" aria-hidden />Llega <strong>{fechaDia(llega)}</strong></p>
                <p className="text-piedra">{textoFlete(o)}</p>
                <p className="text-piedra">{o.stock !== null ? `Stock: ${o.stock}` : 'Stock no declarado'}{o.min_order ? `, pedido mínimo ${soles(o.min_order)}` : ''}</p>
              </div>
              <div className="flex items-center justify-between gap-4 md:flex-col md:items-end md:gap-1">
                <div className="md:text-right">
                  <p className="precio text-[22px] leading-tight">{soles(o.price)}</p>
                  <p className="text-[12.5px] text-piedra">Total {soles(c.total)}</p>
                </div>
                {puede && <button type="button" className={i === 0 ? 'btn-primario' : 'btn-secundario'} disabled={busy || c.sinStock} onClick={() => agregar(o, Math.max(qty, o.min_qty || 1))}>Agregar {qty > 1 ? qty : ''}</button>}
              </div>
            </div>
            <div className="flex flex-wrap gap-1 border-t border-linea bg-papel/60 px-3 py-1.5">
              <button type="button" className="btn-texto btn-chico" aria-expanded={abiertaEsta} onClick={() => setAbierta(abiertaEsta ? null : o.id)}>
                <ChevronDown size={15} className={cx('transition-transform', abiertaEsta && 'rotate-180')} aria-hidden />¿Por qué aparece aquí?
                <span className="font-normal text-piedra">{r.favor.length} a favor, {r.contra.length} a revisar</span>
              </button>
              <button type="button" className="btn-texto btn-chico ml-auto" onClick={() => setFicha(o)}><ClipboardList size={15} aria-hidden />Ficha de despacho</button>
            </div>
            {abiertaEsta && <div className="animate-entra border-t border-linea p-4 sm:p-5"><PorQue offer={o} ofertas={offers} qty={qty} now={now} vigencia={vigencia} /></div>}
          </li>;
        })}
      </ol>
      {!account && orden.length > 0 && <p className="mt-3 text-[13px] text-piedra">Para pedir, <Link to="/registro" className="enlace">crea tu cuenta gratis</Link> o <Link to="/acceso" className="enlace">ingresa</Link>.</p>}
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Seccion titulo="Cómo ha variado el precio" nota="Precio mediano semanal de los últimos meses (datos de demostración).">
        <Card>
          <LineChart titulo={`Precio semanal de ${p.name}`} etiquetas={history.map((h) => fecha(h.week * 7 * 86400))}
            series={[{ nombre: 'Precio mediano', color: COLOR_SERIE.observado, valores: history.map((h) => h.price) }]} formato={(v) => soles(v)} />
          {account?.role === 'buyer' && <p className="mt-2 text-[13px]"><Link to="/predictivo" className="enlace">Ver el pronóstico en el Plan Predictivo</Link></p>}
        </Card>
      </Seccion>
      <Seccion titulo="Últimos cambios">
        <Card>
          {!changes.length ? <p className="text-piedra">Sin cambios recientes.</p> : <ul className="divide-y divide-linea">
            {changes.slice(0, 7).map((c) => <li key={`${c.supplier}-${c.changed_at}`} className="flex justify-between gap-3 py-2 text-[13px]">
              <span className="min-w-0"><span className="block truncate font-medium">{c.supplier}</span><span className="text-piedra">{fecha(c.changed_at)}</span></span>
              <span className="cifra shrink-0"><span className="text-piedra line-through">{soles(c.old_price)}</span> <strong className={c.new_price > c.old_price ? 'text-rojo' : 'text-verde'}>{soles(c.new_price)}</strong></span>
            </li>)}
          </ul>}
        </Card>
      </Seccion>
    </div>

    {similar.length > 0 && <Seccion titulo="Productos parecidos">
      <ul className="flex flex-wrap gap-2">
        {similar.map((s) => <li key={s.id}><Link to={`/catalogo/${s.id}`} className="tarjeta flex items-center gap-2 py-2 pl-2 pr-3 hover:shadow-alzada">
          <ProductImage product={s.id} size={40} /><span><span className="block text-[13px] font-semibold">{s.name}</span><span className="text-[12px] text-piedra">{s.pack}</span></span>
        </Link></li>)}
      </ul>
    </Seccion>}

    <Drawer open={!!ficha_} onClose={() => setFicha(null)} titulo={ficha_?.supplier ?? ''}
      pie={ficha_ && puede ? <button type="button" className="btn-primario w-full" disabled={busy} onClick={() => { agregar(ficha_, Math.max(qty, ficha_.min_qty || 1)); setFicha(null); }}>Agregar {Math.max(qty, ficha_.min_qty || 1)} al carrito</button> : undefined}>
      {ficha_ && <div className="space-y-4">
        <FichaDespacho offer={ficha_} product={p} qty={qty} now={now} />
        <Card>
          <h3 className="mb-1">Garantías y proveedor</h3>
          <dl>
            <Dato k="Cambios y devoluciones">{ficha_.returns_policy || 'No publicado'}</Dato>
            <Dato k="Registro sanitario">{ficha_.sanitary_registry || 'No aplica'}</Dato>
            <Dato k="RUC">{ficha_.ruc || 'No publicado'}</Dato>
            <Dato k="Dirección">{ficha_.address}</Dato>
            <Dato k="Zonas de reparto">{ficha_.zones}</Dato>
            <Dato k="Respuesta habitual">{ficha_.response_hours} h</Dato>
            {ficha_.description && <Dato k="Detalle de la oferta">{ficha_.description}</Dato>}
          </dl>
        </Card>
      </div>}
    </Drawer>
  </div>;
}
