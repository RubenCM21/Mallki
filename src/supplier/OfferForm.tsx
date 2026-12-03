// Formulario de una oferta: precio, plazo, stock, lote, vencimiento y foto, con la ficha que verá la cocina.
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, ImageOff, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { Product, SupplierCatalogData } from '../types';
import { useAction, useAviso, mensajeDe } from '../ui/hooks';
import { Dato, Field, Modal, Nota } from '../ui/kit';
import { aCentimos, diaISO, enSoles, soles, ahora, DIA } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { codificarFoto, FORMATOS_FOTO } from '../ui/photo';
import { precioPorMedida, ficha } from '../shared/catalogo.ts';

export type OfertaPropia = SupplierCatalogData['offers'][number];

export interface Prefill { price?: number | null; brand?: string | null; raw?: string }

export function OfferForm({ product, offer, prefill, onCerrar, onGuardado }: {
  product: Product; offer?: OfertaPropia; prefill?: Prefill; onCerrar: () => void; onGuardado: () => void;
}) {
  const t = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  const [f, setF] = useState({
    price: enSoles(prefill?.price ?? offer?.price),
    delivery_hours: t(offer?.delivery_hours ?? 24),
    brand: t(prefill?.brand ?? offer?.brand), origin: t(offer?.origin), description: t(offer?.description),
    stock: t(offer?.stock), min_qty: t(offer?.min_qty ?? 1),
    lot_code: t(offer?.lot_code), lot_expiry: offer?.lot_expiry ? diaISO(offer.lot_expiry) : '',
  });
  const [foto, setFoto] = useState<string | null>(null);
  const { busy, run } = useAction();
  const avisar = useAviso();
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const precio = aCentimos(f.price);
  const info = ficha(product.id);
  const minima = diaISO(ahora() + product.min_shelf_days * DIA + DIA);
  const medida = precio ? precioPorMedida(precio, product.id, product) : null;

  const elegirFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { setFoto(await codificarFoto(file)); } catch (error) { avisar(mensajeDe(error), true); }
  };

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!precio) { avisar('Escribe el precio en soles, por ejemplo 118.50.', true); return; }
    void run(async () => {
      await api('/supplier/catalog', {
        product_id: product.id, price: precio, delivery_hours: Number(f.delivery_hours),
        brand: f.brand, origin: f.origin, description: f.description,
        stock: f.stock === '' ? null : Number(f.stock), min_qty: Number(f.min_qty) || 1,
        lot_code: f.lot_code, lot_expiry: f.lot_expiry || undefined,
        raw_name: prefill?.raw, photo: foto ?? undefined,
      });
      onGuardado();
    }, offer ? 'Oferta actualizada y confirmada.' : 'Oferta publicada. Ya aparece en el comparador si tu cuenta está activa.');
  };

  return <Modal open onClose={onCerrar} titulo={offer ? `Editar: ${product.name}` : `Publicar: ${product.name}`} ancho="max-w-3xl">
    <form onSubmit={guardar} className="grid gap-5 md:grid-cols-[1fr_240px]">
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <Field label="Precio por unidad de venta (S/)" hint={medida ? `${soles(medida.valor)} por ${medida.medida}` : product.pack}>
          <input className="control" inputMode="decimal" value={f.price} onChange={set('price')} required placeholder="0.00" />
        </Field>
        <Field label="Plazo de entrega">
          <select className="control" value={f.delivery_hours} onChange={set('delivery_hours')}>
            {[...new Set(['24', '48', '72', '96', '120', f.delivery_hours])].sort((a, b) => Number(a) - Number(b)).map((h) => <option key={h} value={h}>{h} horas</option>)}
          </select>
        </Field>
        <Field label="Marca"><input className="control" value={f.brand} onChange={set('brand')} maxLength={60} /></Field>
        <Field label="Procedencia"><input className="control" value={f.origin} onChange={set('origin')} maxLength={60} placeholder="Ej. Perú, Lima" /></Field>
        <Field label="Stock disponible" hint="Vacío si no lo controlas"><input className="control" inputMode="numeric" value={f.stock} onChange={set('stock')} /></Field>
        <Field label="Cantidad mínima por pedido"><input className="control" inputMode="numeric" value={f.min_qty} onChange={set('min_qty')} /></Field>
        <Field label="Lote actual"><input className="control" value={f.lot_code} onChange={set('lot_code')} maxLength={30} /></Field>
        <Field label="Vencimiento del lote" hint={product.min_shelf_days ? `Mínimo ${product.min_shelf_days} días de vida útil` : 'Si aplica'}>
          <input className="control" type="date" value={f.lot_expiry} onChange={set('lot_expiry')} min={product.min_shelf_days ? minima : undefined} />
        </Field>
        <Field label="Descripción" className="sm:col-span-2"><textarea className="control" rows={2} value={f.description} onChange={set('description')} maxLength={300} placeholder="Lo que la cocina debe saber" /></Field>
        <div className="sm:col-span-2">
          <p className="mb-1 text-[13px] font-semibold">Foto del producto</p>
          <div className="flex items-center gap-3">
            {foto ? <img src={`data:image/jpeg;base64,${foto}`} alt="Vista previa de la foto" className="h-20 w-20 rounded-control object-cover" />
              : offer?.has_photo ? <img src={`/api/offers/${encodeURIComponent(offer.id)}/photo`} alt="Foto actual" className="h-20 w-20 rounded-control object-cover" />
                : <span className="grid h-20 w-20 place-items-center rounded-control bg-papel text-piedra"><ImageOff size={22} aria-hidden /></span>}
            <label className="btn-secundario cursor-pointer"><Camera size={16} aria-hidden />{foto || offer?.has_photo ? 'Cambiar foto' : 'Subir foto'}
              <input type="file" accept={FORMATOS_FOTO} className="sr-only" onChange={elegirFoto} />
            </label>
            {offer?.has_photo && !foto ? <button type="button" className="btn-texto btn-chico" disabled={busy}
              onClick={() => void run(async () => { await api(`/supplier/catalog/${encodeURIComponent(offer.id)}/delete-photo`, {}); onGuardado(); }, 'Foto eliminada.')}><Trash2 size={14} aria-hidden />Quitar</button> : null}
          </div>
          <p className="mt-1 text-[12px] text-piedra">Sin foto se muestra un dibujo del empaque.</p>
        </div>
      </div>
      <aside className="rounded-tarjeta bg-papel p-3">
        <div className="flex justify-center"><ProductArt product={product.id} empaque={product.package} size={110} plain /></div>
        <p className="mt-1 text-center text-[12px] text-piedra">Así lo identifica Mallki</p>
        <dl className="mt-2">
          <Dato k="SKU">{product.sku}</Dato>
          <Dato k="Presentación">{product.pack}</Dato>
          <Dato k="Peso">{product.weight_kg} kg</Dato>
          {info?.comoLlega && <Dato k="Llega">{info.comoLlega}</Dato>}
          <Dato k="Vida mínima">{product.min_shelf_days ? `${product.min_shelf_days} días` : 'No aplica'}</Dato>
        </dl>
        <p className="mt-2 text-[12px] text-piedra"><strong>Calidad exigida:</strong> {product.quality}</p>
      </aside>
      <div className="flex flex-wrap justify-end gap-2 md:col-span-2">
        {product.min_shelf_days > 0 && !f.lot_expiry && <Nota tono="ambar" className="mr-auto !p-2">Sin fecha de vencimiento, la cocina no verá la vida útil de tu lote.</Nota>}
        <button type="button" className="btn-texto" onClick={onCerrar}>Cancelar</button>
        <button className="btn-primario" disabled={busy}>{offer ? 'Guardar y confirmar precio' : 'Publicar oferta'}</button>
      </div>
    </form>
  </Modal>;
}
