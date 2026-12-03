// Avisos generales a cocinas y proveedores, con duración definida.
import { useState, type FormEvent } from 'react';
import { Megaphone } from 'lucide-react';
import { api } from '../api';
import type { Aviso } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Seccion } from '../ui/kit';
import { fecha } from '../ui/format';
import { Cabecera, useGestion } from './comun';

const PUBLICO = { todos: 'Todos', buyer: 'Cocinas', supplier: 'Proveedores' };

export default function PantallaAvisos() {
  useTitulo('Avisos');
  const datos = useGestion<Aviso[]>('/admin/announcements');
  const { busy, run } = useAction();
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  if (!datos.data) return <Cargando error={datos.error} />;
  const now = Math.floor(Date.now() / 1000);
  const vigentes = datos.data.filter((a) => !a.expires_at || a.expires_at > now);
  const pasados = datos.data.filter((a) => a.expires_at && a.expires_at <= now);

  const publicar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(async () => {
      await api('/admin/announcements', { audience: f.get('audience'), title: titulo, body: cuerpo, days: Number(f.get('days')) });
      setTitulo(''); setCuerpo(''); datos.hecho();
    }, 'Aviso publicado.');
  };

  return <div>
    <Cabecera sistema="S2" titulo="Avisos" fundadores={[1, 2, 3]} bajada="Lo que todos deben saber a tiempo: cambios, campañas, alertas de clima o de abastecimiento." />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><form onSubmit={publicar} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Para"><select name="audience" className="control">{Object.entries(PUBLICO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
          <Field label="Duración en días"><input name="days" type="number" min={1} max={90} defaultValue={7} className="control" required /></Field>
        </div>
        <Field label="Título"><input className="control" value={titulo} onChange={(e) => setTitulo(e.target.value)} required minLength={3} maxLength={90} /></Field>
        <Field label="Mensaje"><textarea className="control" rows={4} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} required minLength={10} maxLength={400} /></Field>
        <button type="submit" className="btn-primario" disabled={busy}><Megaphone size={16} aria-hidden />Publicar</button>
      </form></Card>
      <div>
        <p className="mb-2 text-[13px] text-piedra">Así lo verán:</p>
        <div className="rounded-tarjeta bg-maiz-50 p-4 text-maiz-800">
          <p className="flex items-center gap-2 font-semibold"><Megaphone size={16} aria-hidden />{titulo || 'Título del aviso'}</p>
          <p className="mt-1 text-[13.5px] text-tinta">{cuerpo || 'El mensaje aparece en las notificaciones y en la página de ayuda.'}</p>
        </div>
      </div>
    </div>
    <Seccion titulo={`Vigentes (${vigentes.length})`}>
      {!vigentes.length ? <p className="text-piedra">No hay avisos vigentes.</p> : <ul className="space-y-2">{vigentes.map((a) => <li key={a.id} className="tarjeta flex flex-wrap items-center gap-3 p-3.5">
        <Badge tono="mallki">{PUBLICO[a.audience]}</Badge>
        <div className="min-w-0 flex-1"><p className="font-semibold">{a.title}</p><p className="text-[13px] text-piedra">{a.body} Termina {fecha(a.expires_at)}.</p></div>
        <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/announcements/${a.id}/end`, {}); datos.hecho(); }, 'Aviso terminado.')}>Terminar</button>
      </li>)}</ul>}
    </Seccion>
    {pasados.length > 0 && <details className="mt-3"><summary className="font-semibold text-mallki-700">Anteriores ({pasados.length})</summary>
      <ul className="mt-2 divide-y divide-linea">{pasados.map((a) => <li key={a.id} className="py-2 text-[13px]"><strong>{a.title}</strong> <span className="text-piedra">({PUBLICO[a.audience]}, terminó {fecha(a.expires_at)})</span></li>)}</ul>
    </details>}
  </div>;
}
