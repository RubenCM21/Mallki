import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Handshake, Scale, Trash2, UserPlus } from 'lucide-react';
import { api } from '../api';
import type { Catalog, Habitual, Invite } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, PageHeader, Seccion, Vacio, cx } from '../ui/kit';
import { aCentimos, fecha, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';

const VEREDICTOS = {
  ahorra: { tono: 'verde', etiqueta: 'Ahorras' }, quedate: { tono: 'mallki', etiqueta: 'Quédate' },
  respaldo: { tono: 'ambar', etiqueta: 'Ten un respaldo' }, sin_oferta: { tono: 'gris', etiqueta: 'Sin oferta' },
} as const;
const INVITE_ESTADO: Record<string, string> = { nueva: 'Recibida', contactada: 'Ya lo contactamos', registrada: 'Se registró', descartada: 'No continuó' };

export default function Conviene() {
  useTitulo('¿Te conviene?');
  const [v, setV] = useState(0);
  const data = useLoad<{ list: Habitual[]; invites: Invite[] }>('/buyer/habituals', v);
  const cat = useLoad<Catalog>('/catalog');
  const { busy, run } = useAction();
  const [f, setF] = useState({ product_id: '', supplier_name: '', price: '', freight: '', delivery_hours: '24', quantity: '1', fails: false });
  const recargar = () => setV((x) => x + 1);
  if (!data.data || !cat.data) return <Cargando error={data.error || cat.error} />;
  const ahorro = data.data.list.reduce((s, h) => s + Math.max(0, h.result.ahorroMensual), 0);
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const price = aCentimos(f.price);
      const freight = f.freight ? aCentimos(f.freight) : 0;
      if (price === null || freight === null) throw new Error('Escribe los montos en soles, por ejemplo 118.50.');
      await api('/buyer/habituals', { product_id: Number(f.product_id), supplier_name: f.supplier_name, price, freight, delivery_hours: Number(f.delivery_hours), quantity: Number(f.quantity), fails: f.fails });
      setF({ product_id: '', supplier_name: '', price: '', freight: '', delivery_hours: '24', quantity: '1', fails: false });
      recargar();
    }, 'Comparación lista.');
  };
  const c = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  return <div>
    <PageHeader titulo="¿Te conviene cambiar?" bajada="Escribe lo que pagas hoy. Te decimos con franqueza si conviene quedarte con tu casero, ahorrar o guardar un respaldo." />
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card className="self-start">
        <h2 className="mb-3">Lo que pagas hoy</h2>
        <form onSubmit={guardar} className="space-y-3">
          <Field label="Producto"><select className="control" required value={f.product_id} onChange={c('product_id')}>
            <option value="">Elige un producto</option>
            {cat.data.products.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}, {p.pack}</option>)}
          </select></Field>
          <Field label="Tu proveedor de siempre"><input className="control" required minLength={2} value={f.supplier_name} onChange={c('supplier_name')} placeholder="Nombre del casero o la tienda" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio por unidad (S/)"><input className="control" required inputMode="decimal" value={f.price} onChange={c('price')} placeholder="118.00" /></Field>
            <Field label="Flete que pagas (S/)"><input className="control" inputMode="decimal" value={f.freight} onChange={c('freight')} placeholder="0" /></Field>
            <Field label="Compras al mes"><input className="control" required type="number" min={1} max={999} value={f.quantity} onChange={c('quantity')} /></Field>
            <Field label="Demora en llegar"><select className="control" value={f.delivery_hours} onChange={c('delivery_hours')}>{[['12', 'Mismo día'], ['24', '1 día'], ['48', '2 días'], ['72', '3 días']].map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
          </div>
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="h-4 w-4 accent-mallki-600" checked={f.fails} onChange={(e) => setF((x) => ({ ...x, fails: e.target.checked }))} />Alguna vez me ha fallado</label>
          <button className="btn-primario w-full" disabled={busy}><Scale size={16} aria-hidden />Comparar</button>
        </form>
      </Card>

      <div>
        {ahorro > 0 && <div className="mb-3 flex items-center justify-between gap-3 rounded-tarjeta bg-mallki-900 p-4 text-blanco">
          <div><p className="text-[13px] text-mallki-200">Ahorro posible al mes</p><p className="precio text-[28px]">{soles(ahorro)}</p></div>
          <Link className="btn-maiz" to="/catalogo">Ver ofertas</Link>
        </div>}
        {!data.data.list.length && <Vacio icono={<Scale size={22} />} titulo="Aún no comparas nada">Empieza con el producto que más compras.</Vacio>}
        <ul className="space-y-3">
          {data.data.list.map((h) => {
            const r = h.result;
            const veredicto = VEREDICTOS[r.veredicto];
            const max = Math.max(r.habitualMensual, r.mallkiMensual ?? 0, 1);
            return <li key={h.product_id} className="tarjeta p-4">
              <div className="flex gap-3">
                <ProductArt product={h.product_id} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><Badge tono={veredicto.tono}>{veredicto.etiqueta}</Badge><span className="text-[13px] text-piedra">{h.product}, {h.monthly_qty} al mes</span></div>
                  <h3 className="mt-1">{r.titulo}</h3>
                  <p className="text-[13.5px] text-piedra">{r.detalle}</p>
                </div>
                <button type="button" className="btn-texto btn-chico self-start text-piedra" disabled={busy} aria-label={`Quitar comparación de ${h.product}`} onClick={() => void run(async () => { await api(`/buyer/habituals/${h.product_id}/delete`, {}); recargar(); })}><Trash2 size={15} /></button>
              </div>
              <div className="mt-3 space-y-1.5 text-[13px]">
                {[{ n: `${h.supplier_name} (hoy)`, v: r.habitualMensual, c: 'bg-piedra/50' }, ...(r.mallkiMensual !== null && r.mejor ? [{ n: `${r.mejor.supplier} en Mallki`, v: r.mallkiMensual, c: 'bg-[#12804A]' }] : [])].map((b) => <div key={b.n} className="grid grid-cols-[minmax(0,1fr)_2fr_auto] items-center gap-2">
                  <span className="truncate text-piedra">{b.n}</span>
                  <span className="h-2.5 rounded-full bg-papel"><span className={cx('block h-full rounded-full', b.c)} style={{ width: `${(b.v / max) * 100}%` }} /></span>
                  <span className="cifra w-24 text-right font-semibold">{soles(b.v)}</span>
                </div>)}
              </div>
              {r.mejor && <Link to={`/catalogo/${h.product_id}`} className="btn-texto btn-chico mt-2">Ver las ofertas de {h.product}</Link>}
            </li>;
          })}
        </ul>
      </div>
    </div>

    <div className="grid gap-4 lg:grid-cols-2">
      <Invitar invites={data.data.invites} onCambio={recargar} />
      <FueraDeMallki />
    </div>
  </div>;
}

function Invitar({ invites, onCambio }: { invites: Invite[]; onCambio: () => void }) {
  const [f, setF] = useState({ kind: 'casero', name: '', contact: '', note: '' });
  const { busy, run } = useAction();
  return <Seccion titulo="Trae a tu casero o a un vecino" nota="Si tu proveedor es bueno, que también esté en Mallki. Lo contactamos y pasa por la misma curaduría.">
    <Card>
      <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('/buyer/invites', f); setF({ kind: f.kind, name: '', contact: '', note: '' }); onCambio(); }, 'Gracias. Lo contactaremos.'); }} className="grid gap-3 sm:grid-cols-2">
        <Field label="¿A quién?"><select className="control" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="casero">Mi proveedor (casero)</option><option value="vecino">Otro negocio vecino</option></select></Field>
        <Field label="Nombre"><input className="control" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Celular o correo"><input className="control" required minLength={6} value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
        <Field label="Nota (opcional)"><input className="control" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Vende arroz en el mercado" /></Field>
        <button className="btn-secundario sm:col-span-2" disabled={busy}><UserPlus size={16} aria-hidden />Invitar</button>
      </form>
      {invites.length > 0 && <ul className="mt-3 divide-y divide-linea border-t border-linea">
        {invites.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
          <span><span className="font-semibold">{i.name}</span> <span className="text-piedra">({i.kind}, {fecha(i.created_at)})</span></span>
          <Badge tono={i.status === 'registrada' ? 'verde' : 'gris'}>{INVITE_ESTADO[i.status] ?? i.status}</Badge>
        </li>)}
      </ul>}
    </Card>
  </Seccion>;
}

function FueraDeMallki() {
  const { busy, run } = useAction();
  const [enviado, setEnviado] = useState(false);
  return <Seccion titulo="Una pregunta de la semana" nota="Sirve para saber si Mallki te está resolviendo lo que necesitas.">
    <Card className="text-center">
      <Handshake className="mx-auto text-mallki-500" size={30} aria-hidden />
      <p className="mt-2 font-semibold">¿Esta semana compraste algo fuera de Mallki que podías comprar aquí?</p>
      {enviado ? <p className="mt-2 text-piedra">Gracias por contarnos.</p> : <div className="mt-3 flex justify-center gap-2">
        {([[true, 'Sí'], [false, 'No']] as const).map(([v, t]) => <button key={t} type="button" className="btn-secundario min-w-[96px]" disabled={busy} onClick={() => void run(async () => { await api('/buyer/offplatform', { outside: v }); setEnviado(true); }, 'Respuesta registrada.')}>{t}</button>)}
      </div>}
    </Card>
  </Seccion>;
}
