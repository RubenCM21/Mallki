// Publicar: escribe el producto como lo llamas y mira cómo se homologa al código estándar, campo por campo.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleHelp, Clock3, Plus, Wand2, X } from 'lucide-react';
import { api } from '../api';
import type { Homologacion, Product, SupplierCatalogData } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Meter, Nota, PageHeader, Seccion, cx } from '../ui/kit';
import { fechaHora, normalizarTexto, soles } from '../ui/format';
import { ProductArt, ProductImage } from '../ui/ProductArt';
import { EJEMPLOS_HOMOLOGACION } from '../shared/homologa.ts';
import { OfferForm, type OfertaPropia, type Prefill } from './OfferForm';
import { Proponer, type Propuesta } from './Proponer';

const RESULTADO: Record<string, { texto: string; tono: 'verde' | 'ambar' | 'rojo' | 'azul' }> = {
  automatico: { texto: 'Reconocido automáticamente', tono: 'verde' },
  revision: { texto: 'En revisión humana', tono: 'ambar' },
  no_reconocido: { texto: 'No reconocido', tono: 'rojo' },
  rechazado: { texto: 'Rechazado', tono: 'rojo' },
  aprobado: { texto: 'Aprobado por el equipo', tono: 'verde' },
};

const PASOS = ['Escribes como siempre', 'Se limpia el texto', 'Se compara con el catálogo estándar', 'Si coincide, queda en un solo SKU'];

export default function PublishPage() {
  useTitulo('Publicar productos');
  const { data, error, recargar } = useLoad<SupplierCatalogData>('/supplier/catalog');
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Homologacion[] | null>(null);
  const [form, setForm] = useState<{ product: Product; offer?: OfertaPropia; prefill?: Prefill } | null>(null);
  const { busy, run } = useAction();
  const [filtro, setFiltro] = useState<'faltan' | 'todos' | null>(null);
  const [buscar, setBuscar] = useState('');
  const [proponer, setProponer] = useState<Propuesta | null>(null);
  if (!data) return <Cargando error={error} />;
  const { products, offers, supplier, reviews } = data;
  const bloqueado = !['activo', 'pendiente', 'en_revision'].includes(supplier.status);

  const homologar = () => void run(async () => {
    const r = await api<{ results: Homologacion[] }>('/supplier/homologate', { text: texto });
    setResultados(r.results);
    recargar();
  });
  const abrir = (product: Product, prefill?: Prefill) => setForm({ product, offer: offers.find((o) => o.product_id === product.id), prefill });
  const verFiltro = filtro ?? (products.some((p) => !offers.some((o) => o.product_id === p.id)) ? 'faltan' : 'todos');
  const visibles = products.filter((p) => (verFiltro === 'todos' || !offers.some((o) => o.product_id === p.id))
    && (!buscar || normalizarTexto(`${p.name} ${p.sku} ${p.subcategory}`).includes(normalizarTexto(buscar))));
  // Aprobada por el equipo y todavía sin precio publicado.
  const porPublicar = (r: SupplierCatalogData['reviews'][number]) => r.result === 'aprobado' && !offers.some((o) => o.product_id === r.product_id)
    ? products.find((p) => p.id === r.product_id) : undefined;
  const automaticos = resultados?.filter((r) => r.resultado === 'automatico').length ?? 0;

  return <div>
    <PageHeader titulo="Publicar productos" bajada="Pega tu lista como la tienes. Mallki reconoce cada producto, lo une a un solo código y así las cocinas comparan igual con igual." />
    {bloqueado && <Nota tono="rojo" className="mb-4">Con tu estado actual no puedes publicar. Escríbenos desde Ayuda.</Nota>}

    <ol className="mb-4 grid gap-2 sm:grid-cols-4">{PASOS.map((p, i) => <li key={p} className="flex items-center gap-2 rounded-tarjeta bg-blanco p-3 text-[13px] font-medium shadow-tarjeta">
      <span className="precio grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mallki-600 text-[13px] text-blanco">{i + 1}</span>{p}
    </li>)}</ol>

    <Card>
      <label className="block">
        <span className="mb-1 block font-semibold">Tu lista, un producto por línea</span>
        <textarea className="control font-[450]" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Ej. ACEITE VEG. BIDÓN 18LT Sol Andino S/ 118.00'} maxLength={4000} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primario" disabled={busy || !texto.trim() || bloqueado} onClick={homologar}><Wand2 size={16} aria-hidden />Homologar</button>
        <button type="button" className="btn-secundario btn-chico" onClick={() => setTexto(EJEMPLOS_HOMOLOGACION[supplier.category].join('\n'))}>Probar con ejemplos</button>
        <span className="text-[12.5px] text-piedra">Hasta 40 líneas. Puedes incluir marca y precio.</span>
      </div>
    </Card>

    {resultados && <Seccion titulo={`Resultado: ${automaticos} de ${resultados.length} reconocidos automáticamente`} nota="Lo que no se reconoce con certeza pasa a una persona del equipo. Nunca se adivina.">
      <ul className="space-y-3">{resultados.map((r, i) => <Resultado key={`${r.original}-${i}`} r={r} bloqueado={bloqueado}
        onProponer={() => setProponer({ nombre: r.original.replace(/s\/\.?\s*\d+(?:[.,]\d{1,2})?/i, '').trim(), marca: r.marca, precio: r.precio, reviewId: r.review_id })}
        onPublicar={() => r.product && abrir(products.find((p) => p.id === r.product?.id) ?? r.product, { price: r.precio, brand: r.marca, raw: r.original })} />)}</ul>
    </Seccion>}

    {reviews.length > 0 && <Seccion titulo="En revisión y resueltos">
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[560px]">
          <thead><tr><th>Texto enviado</th><th>Estado</th><th>Detalle</th><th>Fecha</th><th><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>{reviews.map((r) => <tr key={r.id}>
            <td className="font-medium">{r.raw}</td>
            <td><Badge tono={RESULTADO[r.result]?.tono ?? 'ambar'}>{RESULTADO[r.result]?.texto ?? r.result}</Badge></td>
            <td className="text-[13px] text-piedra">{r.detail}</td>
            <td className="text-[13px] text-piedra">{fechaHora(r.created_at)}</td>
            <td className="text-right">{porPublicar(r) && <button type="button" className="btn-primario btn-chico whitespace-nowrap" disabled={bloqueado}
              onClick={() => abrir(porPublicar(r)!, { price: r.offer ? Number(r.offer) : null, brand: r.proposal ? JSON.parse(r.proposal).brand : null, raw: r.raw })}>Publicar precio</button>}</td>
          </tr>)}</tbody>
        </table>
      </Card>
    </Seccion>}

    <Seccion titulo="O elige del catálogo estándar" nota={`Referencias de tu categoría (${products.length}).`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Chips label="Mostrar" value={verFiltro} onChange={setFiltro} items={[{ id: 'faltan', label: 'Que aún no vendo' }, { id: 'todos', label: 'Todos' }]} />
        <input className="control w-full sm:w-64" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o SKU" aria-label="Buscar producto" />
        <button type="button" className="btn-secundario btn-chico sm:ml-auto" disabled={bloqueado} onClick={() => setProponer({})}><Plus size={14} aria-hidden />Proponer producto nuevo</button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visibles.map((p) => {
        const propia = offers.find((o) => o.product_id === p.id);
        return <li key={p.id} className="tarjeta flex items-center gap-3 p-3">
          <ProductImage product={p.id} offerId={propia?.id} hasPhoto={propia?.has_photo} empaque={p.package} size={58} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{p.name}</p>
            <p className="truncate text-[12px] text-piedra">{p.pack}</p>
            <p className="truncate font-mono text-[11px] text-piedra">{p.sku}</p>
          </div>
          <button type="button" className={cx('btn-chico', propia ? 'btn-secundario' : 'btn-suave')} onClick={() => abrir(p)} disabled={bloqueado}>{propia ? 'Editar' : 'Publicar'}</button>
        </li>;
      })}</ul>
      {!visibles.length && <p className="text-piedra">{verFiltro === 'faltan' ? 'Ya publicas todas las referencias de tu categoría.' : 'Sin resultados.'} <Link to="/proveedor/ofertas" className="enlace">Ver mis ofertas</Link></p>}
    </Seccion>

    {proponer && <Proponer inicial={proponer} categoria={supplier.category} onCerrar={() => setProponer(null)} onEnviado={() => { setProponer(null); setResultados(null); recargar(); }} />}
    {form && <OfferForm product={form.product} offer={form.offer} prefill={form.prefill} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />}
  </div>;
}

function Resultado({ r, onPublicar, onProponer, bloqueado }: { r: Homologacion; onPublicar: () => void; onProponer: () => void; bloqueado: boolean }) {
  const est = RESULTADO[r.resultado] ?? RESULTADO.revision;
  const Icono = r.resultado === 'automatico' ? Check : r.resultado === 'no_reconocido' ? CircleHelp : Clock3;
  return <li className="tarjeta animate-entra overflow-hidden">
    <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
      <div>
        <p className="text-[12px] text-piedra">Tú escribiste</p>
        <p className="font-medium">{r.original}</p>
        <p className="mt-2 text-[12px] text-piedra">Texto limpio</p>
        <p className="font-mono text-[12.5px] text-piedra">{r.normalizado}</p>
        {(r.marca || r.precio) && <p className="mt-2 flex flex-wrap gap-1.5">{r.marca && <Badge tono="azul">Marca: {r.marca}</Badge>}{r.precio ? <Badge tono="azul">Precio leído: {soles(r.precio)}</Badge> : null}</p>}
      </div>
      <div>
        <table className="w-full text-[12.5px]">
          <caption className="sr-only">Chequeos de homologación</caption>
          <thead><tr className="text-left text-piedra"><th className="pb-1 font-medium">Campo</th><th className="pb-1 font-medium">Estándar</th><th className="pb-1 font-medium">Encontrado</th><th /></tr></thead>
          <tbody>{r.chequeos.map((c) => <tr key={c.campo} className="border-t border-linea/70">
            <td className="py-1 font-medium">{c.campo}</td><td className="py-1">{c.esperado}</td><td className="py-1">{c.encontrado}</td>
            <td className="py-1 text-right">{c.ok ? <Check size={14} className="inline text-verde" aria-label="Coincide" /> : <X size={14} className="inline text-rojo" aria-label="No coincide" />}</td>
          </tr>)}</tbody>
        </table>
        {r.observaciones.map((o) => <p key={o} className="mt-1 text-[12.5px] text-ambar">{o}</p>)}
      </div>
      <div className="flex flex-col items-start gap-2 rounded-tarjeta bg-papel p-3">
        <Badge tono={est.tono} icono={<Icono size={12} aria-hidden />}>{est.texto}</Badge>
        {r.product ? <>
          <div className="flex items-center gap-2">
            <ProductArt product={r.product.id} empaque={r.product.package} size={48} />
            <div className="min-w-0">
              <p className="font-semibold leading-tight">{r.product.name}</p>
              <p className="text-[12px] text-piedra">{r.product.pack}</p>
              <p className="font-mono text-[11px] text-piedra">{r.product.sku}</p>
            </div>
          </div>
          <div className="w-full"><p className="mb-1 flex justify-between text-[12px]"><span>Confianza</span><span className="cifra font-semibold">{Math.round(r.confianza * 100)} %</span></p><Meter value={r.confianza * 100} label="Confianza de la coincidencia" tono={r.confianza >= 0.85 ? 'verde' : 'ambar'} /></div>
        </> : <p className="text-[13px] text-piedra">No encontramos una referencia parecida. Quedó en revisión. Si es un producto nuevo, completa sus datos para que el equipo cree la ficha.</p>}
        {r.resultado === 'automatico' && r.product && <button type="button" className="btn-primario btn-chico" onClick={onPublicar}>{r.offer ? 'Actualizar mi oferta' : 'Completar y publicar'}</button>}
        {r.resultado !== 'automatico' && <button type="button" className="btn-secundario btn-chico" disabled={bloqueado} onClick={onProponer}><Plus size={14} aria-hidden />Proponer como nuevo</button>}
      </div>
    </div>
  </li>;
}
