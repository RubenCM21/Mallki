// Producto fuera del catálogo: se envían sus datos y el equipo crea la ficha estándar.
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import type { Categoria } from '../types';
import { useAction } from '../ui/hooks';
import { Field, Modal, Nota } from '../ui/kit';
import { CATEGORIAS } from '../ui/format';
import { EMPAQUES, MEDIDAS_PROPUESTA } from '../shared/propuesta.ts';

export interface Propuesta { nombre?: string; marca?: string | null; precio?: number | null; reviewId?: string | null }

export function Proponer({ inicial, categoria, onCerrar, onEnviado }: { inicial: Propuesta; categoria: Categoria; onCerrar: () => void; onEnviado: () => void }) {
  const [empaque, setEmpaque] = useState('');
  const { busy, run } = useAction();
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? '').trim();
    void run(async () => {
      await api('/supplier/proposals', {
        name: texto('name'), pack: texto('pack'), package: empaque, content: Number(texto('content')), measure: texto('measure'),
        brand: texto('brand'), price: texto('price') ? Math.round(Number(texto('price')) * 100) : null, review_id: inicial.reviewId ?? null,
      });
      onEnviado();
    }, 'Propuesta enviada. Te avisamos cuando el equipo responda.');
  };
  return <Modal open onClose={onCerrar} titulo="Proponer producto nuevo">
    <form onSubmit={enviar} className="space-y-3">
      <Nota tono="azul">El equipo revisa que no exista y crea una sola ficha para todos los proveedores. Cuando la apruebe, publicas tu precio. Por ahora tu categoría es {CATEGORIAS[categoria].toLowerCase()}.</Nota>
      <Field label="Nombre del producto" hint="Sin marca ni precio. Ej. Vinagre blanco"><input name="name" className="control" defaultValue={inicial.nombre ?? ''} required minLength={4} maxLength={80} /></Field>
      <Field label="Presentación" hint="Ej. Caja con 12 botellas de 1 L"><input name="pack" className="control" required minLength={4} maxLength={100} /></Field>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
        <Field label="Empaque"><select className="control" value={empaque} onChange={(e) => setEmpaque(e.target.value)} required>
          <option value="">Elige</option>{EMPAQUES.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
        </select></Field>
        <Field label="Contiene"><input name="content" type="number" className="control" min="0.001" step="any" required /></Field>
        <Field label="Medida"><select name="measure" className="control" defaultValue="" required>
          <option value="" disabled>Elige</option>{MEDIDAS_PROPUESTA.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
        </select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Marca que vendes (opcional)"><input name="brand" className="control" defaultValue={inicial.marca ?? ''} maxLength={60} /></Field>
        <Field label="Tu precio en soles (opcional)"><input name="price" type="number" className="control" min="0.01" max="100000" step="0.01" defaultValue={inicial.precio ? (inicial.precio / 100).toFixed(2) : ''} /></Field>
      </div>
      <div className="flex justify-end gap-2"><button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn-primario" disabled={busy}>Enviar propuesta</button></div>
    </form>
  </Modal>;
}
