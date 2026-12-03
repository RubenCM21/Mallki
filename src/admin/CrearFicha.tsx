// Crear la ficha estándar de un producto que un proveedor escribió o propuso y no estaba en el catálogo.
import type { FormEvent } from 'react';
import { api } from '../api';
import type { Homologacion, Homologaciones } from './types';
import { useAction } from '../ui/hooks';
import { Field, Modal } from '../ui/kit';
import { CATEGORIAS } from '../ui/format';
import { EMPAQUES, MEDIDAS_PROPUESTA } from '../shared/propuesta.ts';

export interface DatosPropuestos { name: string; pack: string; package: string; content: number; unit: string; brand: string | null }

export const leerPropuesta = (h: Homologacion): DatosPropuestos | null => h.proposal ? JSON.parse(h.proposal) as DatosPropuestos : null;

export function CrearFicha({ fila, productos, onCerrar, onCreada }: { fila: Homologacion; productos: Homologaciones['products']; onCerrar: () => void; onCreada: () => void }) {
  const p = leerPropuesta(fila);
  const grande = p && (p.unit === 'g' || p.unit === 'ml') && p.content >= 1000;
  const medida = !p ? '' : p.unit === 'g' ? (grande ? 'kg' : 'g') : p.unit === 'ml' ? (grande ? 'l' : 'ml') : p.unit;
  const subcategorias = [...new Set(productos.filter((x) => x.category === fila.category).map((x) => x.subcategory))];
  const { busy, run } = useAction();
  const crear = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      await api(`/admin/homologations/${fila.id}/create`, {
        name: texto('name'), pack: texto('pack'), subcategory: texto('subcategory'), package: texto('package'),
        content: Number(texto('content')), measure: texto('measure'), weight_kg: Number(texto('weight_kg')),
        min_shelf_days: Number(texto('min_shelf_days') || 0), eco: f.get('eco') ? 1 : 0,
        storage: texto('storage'), quality: texto('quality'), uses: texto('uses'),
      });
      onCreada();
    }, 'Ficha creada. Se avisó al proveedor para que publique su precio.');
  };
  return <Modal open onClose={onCerrar} titulo="Crear ficha nueva" ancho="max-w-xl">
    <form onSubmit={crear} className="space-y-3">
      <p className="rounded-control bg-papel px-3 py-2 text-[13px]">{fila.supplier} ({CATEGORIAS[fila.category]}): <strong>{fila.raw}</strong></p>
      <Field label="Nombre estándar" hint="Sin marca: la marca va en la oferta de cada proveedor."><input name="name" className="control" defaultValue={p?.name ?? fila.raw} required minLength={4} maxLength={80} /></Field>
      <Field label="Presentación"><input name="pack" className="control" defaultValue={p?.pack ?? ''} required minLength={4} maxLength={100} /></Field>
      <Field label="Subcategoría"><input name="subcategory" className="control" list="subcategorias" required minLength={3} maxLength={40} />
        <datalist id="subcategorias">{subcategorias.map((s) => <option key={s} value={s} />)}</datalist></Field>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
        <Field label="Empaque"><select name="package" className="control" defaultValue={p?.package ?? ''} required>
          <option value="" disabled>Elige</option>{EMPAQUES.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
        </select></Field>
        <Field label="Contiene"><input name="content" type="number" className="control" min="0.001" step="any" defaultValue={p ? (grande ? p.content / 1000 : p.content) : ''} required /></Field>
        <Field label="Medida"><select name="measure" className="control" defaultValue={medida} required>
          <option value="" disabled>Elige</option>{MEDIDAS_PROPUESTA.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
        </select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Peso aproximado (kg)"><input name="weight_kg" type="number" className="control" min="0.01" max="2000" step="any" required /></Field>
        <Field label="Vida útil mínima al entregar (días)" hint="0 si no vence."><input name="min_shelf_days" type="number" className="control" min={0} max={3650} defaultValue={0} /></Field>
      </div>
      <Field label="Cómo se conserva"><input name="storage" className="control" maxLength={240} /></Field>
      <Field label="Qué revisar al recibir"><input name="quality" className="control" maxLength={300} /></Field>
      <Field label="Usos en cocina"><input name="uses" className="control" maxLength={200} /></Field>
      <label className="flex items-center gap-2"><input type="checkbox" name="eco" />Es de menor impacto ambiental</label>
      <div className="flex justify-end gap-2"><button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Crear ficha</button></div>
    </form>
  </Modal>;
}
