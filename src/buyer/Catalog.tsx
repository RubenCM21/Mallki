import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Leaf, Search, SearchX } from 'lucide-react';
import type { Catalog, Offer, Product } from '../types';
import { useLoad, useTitulo } from '../ui/hooks';
import { Badge, Cargando, Chips, Nota, PageHeader, Vacio, cx } from '../ui/kit';
import { CATEGORIAS, fecha, normalizarTexto, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { useAgregar } from '../ui/cart';
import { precioPorMedida } from '../shared/catalogo.ts';
import { ordenar } from '../shared/ranking.ts';

export function Liquidez({ n }: { n: number }) {
  const tono = n >= 3 ? 'verde' : n === 2 ? 'ambar' : 'rojo';
  return <Badge tono={tono}><span className={cx('h-1.5 w-1.5 rounded-full', n >= 3 ? 'bg-verde' : n === 2 ? 'bg-ambar' : 'bg-rojo')} aria-hidden />{n === 0 ? 'Sin oferta vigente' : plural(n, 'oferta')}</Badge>;
}

export default function CatalogPage() {
  useTitulo('Catálogo');
  const cat = useLoad<Catalog>('/catalog');
  const campaigns = useLoad<{ id: string; product_id: number; product: string; name: string; partner: string | null; starts_at: number; target_buyers: number }[]>('/campaigns');
  const changes = useLoad<{ id: string; description: string; announced_at: number; effective_at: number }[]>('/ranking-changes');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const categoria = (params.get('categoria') ?? 'todas') as 'todas' | 'abarrotes' | 'envases';
  const [sub, setSub] = useState('');
  const [eco, setEco] = useState(false);
  const [orden, setOrden] = useState<'catalogo' | 'ofertas' | 'precio'>('catalogo');
  const { agregar, busy, puede } = useAgregar();
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v && v !== 'todas') p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };

  const lista = useMemo(() => {
    if (!cat.data) return [];
    const texto = normalizarTexto(q);
    const filas = cat.data.products.filter((p) => p.active)
      .map((p) => {
        const ofertas = cat.data!.offers.filter((o) => o.product_id === p.id);
        return { p, ofertas, mejor: ofertas.length ? ordenar(ofertas, 1)[0] : null, min: ofertas.length ? Math.min(...ofertas.map((o) => o.price)) : null };
      })
      .filter(({ p, ofertas }) => (categoria === 'todas' || p.category === categoria)
        && (!sub || p.subcategory === sub) && (!eco || p.eco)
        && (!texto || normalizarTexto(`${p.name} ${p.pack} ${p.sku} ${p.subcategory} ${ofertas.map((o) => `${o.brand ?? ''} ${o.supplier}`).join(' ')}`).includes(texto)));
    if (orden === 'ofertas') filas.sort((a, b) => b.ofertas.length - a.ofertas.length);
    if (orden === 'precio') filas.sort((a, b) => (a.min ?? Infinity) - (b.min ?? Infinity));
    return filas;
  }, [cat.data, q, categoria, sub, eco, orden]);

  if (!cat.data) return <Cargando error={cat.error} filas={4} />;
  const subcategorias = [...new Set(cat.data.products.filter((p) => categoria === 'todas' || p.category === categoria).map((p) => p.subcategory))];
  const cambio = (ofertas: Offer[]) => cat.data!.changes.find((c) => ofertas.some((o) => o.id === c.offer_id));
  const vigentes = cat.data.offers.length;

  return <div>
    <PageHeader titulo="Catálogo homologado" bajada={`${cat.data.products.filter((p) => p.active).length} referencias con código SKU y ${vigentes} precios vigentes. El mismo producto se compara igual aunque cada proveedor lo llame distinto.`} />
    {cat.data.nino && <Nota tono="ambar" titulo="Protocolo El Niño activo" className="mb-4">Los precios se confirman cada {cat.data.vigencia} días. Revisa alternativas antes de que se interrumpan rutas.</Nota>}
    {changes.data?.filter((c) => c.effective_at > cat.data!.now).map((c) => <Nota key={c.id} tono="azul" titulo={`Cambio en el orden del comparador desde el ${fecha(c.effective_at)}`} className="mb-4">{c.description}</Nota>)}
    {campaigns.data?.map((c) => <Nota key={c.id} tono="maiz" titulo={c.name} className="mb-4" accion={<Link className="btn-secundario btn-chico" to={`/catalogo/${c.product_id}`}>Ver {c.product}</Link>}>
      Campaña desde el {fecha(c.starts_at)}{c.partner ? ` con ${c.partner}` : ''}. Meta: {c.target_buyers} negocios.
    </Nota>)}

    <div className="sticky top-[58px] z-10 -mx-3 mb-4 space-y-2 border-b border-linea bg-papel/95 px-3 py-2.5 backdrop-blur sm:-mx-5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <Chips label="Categoría" value={categoria} onChange={(v) => { setSub(''); set('categoria', v); }} items={[{ id: 'todas', label: 'Todo' }, { id: 'abarrotes', label: CATEGORIAS.abarrotes }, { id: 'envases', label: CATEGORIAS.envases }]} />
        <label className="ml-auto flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-blanco px-3 text-[13px] font-semibold shadow-tarjeta">
          <input type="checkbox" checked={eco} onChange={(e) => setEco(e.target.checked)} className="accent-mallki-600" /><Leaf size={14} className="text-verde" aria-hidden />Biodegradables
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-piedra" aria-hidden />
          <input className="control pl-9" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Nombre, marca, proveedor o SKU" aria-label="Filtrar el catálogo" />
        </div>
        <select className="control w-auto" value={sub} onChange={(e) => setSub(e.target.value)} aria-label="Subcategoría">
          <option value="">Todas las subcategorías</option>
          {subcategorias.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="control w-auto" value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)} aria-label="Ordenar productos">
          <option value="catalogo">Orden del catálogo</option>
          <option value="ofertas">Más ofertas primero</option>
          <option value="precio">Menor precio primero</option>
        </select>
      </div>
    </div>

    {!lista.length && <Vacio icono={<SearchX size={22} />} titulo="No encontramos ese producto" accion={<button className="btn-secundario" type="button" onClick={() => { setParams({}); setSub(''); setEco(false); }}>Quitar filtros</button>}>
      Prueba con otra palabra. Si falta en el catálogo, cuéntanos en Ayuda.
    </Vacio>}
    <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {lista.map(({ p, ofertas, mejor, min }) => <TarjetaProducto key={p.id} p={p} ofertas={ofertas} mejor={mejor} min={min} cambio={cambio(ofertas)} puede={puede} busy={busy} onAgregar={agregar} />)}
    </ul>
    <p className="mt-6 text-[12.5px] text-piedra">Un precio es vigente si el proveedor lo confirmó en los últimos {cat.data.vigencia} días. Las ilustraciones muestran el empaque; las fotos reales las sube cada proveedor.</p>
  </div>;
}

function TarjetaProducto({ p, ofertas, mejor, min, cambio, puede, busy, onAgregar }: {
  p: Product; ofertas: Offer[]; mejor: Offer | null; min: number | null; cambio?: { old_price: number; new_price: number }; puede: boolean; busy: boolean; onAgregar: (o: Offer, n: number) => void;
}) {
  const medida = min ? precioPorMedida(min, p.id, p) : null;
  const foto = ofertas.find((o) => o.has_photo);
  // En celular la tarjeta es horizontal para recorrer el catálogo sin tanto desplazamiento.
  return <li className="tarjeta group grid grid-cols-[104px_minmax(0,1fr)] grid-rows-[auto_1fr] overflow-hidden transition-shadow hover:shadow-alzada min-[480px]:flex min-[480px]:flex-col">
    <Link to={`/catalogo/${p.id}`} tabIndex={-1} aria-hidden className="relative row-span-2 grid place-items-center bg-gradient-to-b from-papel to-blanco min-[480px]:h-[132px]">
      <div className="transition-transform duration-300 group-hover:scale-110 max-[479px]:mt-5 max-[479px]:[&>*]:!h-[88px] max-[479px]:[&>*]:!w-[88px] max-[479px]:[&_svg]:h-[76px] max-[479px]:[&_svg]:w-[76px]"><ProductImage product={p.id} offerId={foto?.id} hasPhoto={foto?.has_photo} empaque={p.package} size={112} className="bg-transparent" /></div>
      <span className="absolute left-2 top-2"><Liquidez n={ofertas.length} /></span>
      {!!p.eco && <span className="absolute bottom-2 left-2 min-[480px]:bottom-auto min-[480px]:left-auto min-[480px]:right-2 min-[480px]:top-2"><Badge tono="verde" icono={<Leaf size={11} aria-hidden />}>Eco</Badge></span>}
    </Link>
    <Link to={`/catalogo/${p.id}`} className="block px-3.5 pt-3">
      <h3 className="line-clamp-2 text-[15px] leading-snug min-[480px]:min-h-[42px]">{p.name}</h3>
      <p className="text-[12.5px] text-piedra">{p.pack}</p>
      <p className="mt-0.5 break-all text-[11.5px] text-piedra">SKU {p.sku}</p>
    </Link>
    <div className="mt-auto flex items-end justify-between gap-2 px-3.5 pb-3.5 pt-3">
      <div>
        {min ? <>
          <p className="text-[11.5px] text-piedra">desde</p>
          <p className="precio text-[19px] leading-tight">{soles(min)}</p>
          {medida && <p className="text-[11.5px] text-piedra">{soles(medida.valor)} por {medida.medida}</p>}
        </> : <p className="text-[13px] text-piedra">Te avisamos cuando haya oferta.</p>}
        {cambio && <p className={cx('flex items-center gap-0.5 text-[11.5px] font-semibold', cambio.new_price > cambio.old_price ? 'text-rojo' : 'text-verde')}>
          {cambio.new_price > cambio.old_price ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}{cambio.new_price > cambio.old_price ? 'Subió' : 'Bajó'} esta semana
        </p>}
      </div>
      {mejor && puede && <button type="button" className="btn-suave btn-chico shrink-0" disabled={busy} onClick={() => onAgregar(mejor, mejor.min_qty || 1)} title={`Agregar la mejor oferta: ${mejor.supplier}`}>Agregar</button>}
    </div>
  </li>;
}
