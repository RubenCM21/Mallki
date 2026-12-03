// Ficha pública del proveedor: verificaciones, desempeño real, condiciones, ofertas y calificaciones.
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, CircleDashed, MapPin, MessageSquare, ShieldAlert, Store } from 'lucide-react';
import { api } from '../api';
import type { PublicSupplierData } from '../types';
import { useAction, useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Dato, Estrellas, Field, Nota, PageHeader, Seccion, Stat, Vacio } from '../ui/kit';
import { CATEGORIAS, fecha, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';
import { textoFlete } from '../ui/delivery';
import { diasDeReparto, MODOS_ENTREGA } from '../shared/entrega.ts';

export const CHEQUEOS: Record<string, string> = { ruc: 'RUC activo', sanitario: 'Registro sanitario', referencias: 'Referencias comerciales', entrega: 'Condiciones de entrega', catalogo: 'Catálogo con precios' };

export default function PublicSupplierPage() {
  const { id } = useParams();
  const { account } = useSesion();
  const { data, error } = useLoad<PublicSupplierData>(id ? `/suppliers/${encodeURIComponent(id)}` : null);
  const nombre = data?.supplier?.name;
  useTitulo(nombre ?? 'Proveedor');
  useEffect(() => {
    if (account?.role === 'buyer' && id && nombre) void api(`/buyer/suppliers/${encodeURIComponent(id)}/visit`, {}).catch(() => undefined);
  }, [account?.role, id, nombre]);
  if (!data) return <Cargando error={error} />;
  if (!data.supplier) return <Vacio icono={<Store size={26} />} titulo="Este proveedor no aparece en Mallki" accion={<Link className="btn-primario" to="/catalogo">Ir al catálogo</Link>}>Puede que todavía esté en verificación o que ya no venda en la plataforma.</Vacio>;
  const s = data.supplier;
  const st = data.stats;
  const t = s;

  return <div>
    <PageHeader titulo={s.name} bajada={<>{CATEGORIAS[s.category]}{t.district ? ` en ${t.district}` : ''}{s.ruc ? `. RUC ${s.ruc}` : ''}</>}
      acciones={s.rating ? <span className="flex items-center gap-2"><Estrellas value={s.rating / 10} size={18} /><span className="precio text-[18px]">{(s.rating / 10).toFixed(1)}</span></span> : <Badge>Sin calificaciones</Badge>} />
    {s.status !== 'activo' && <Nota tono="ambar" className="mb-4" titulo="Este proveedor no está vendiendo ahora">Sus ofertas no aparecen en el comparador mientras se revisa su estado.</Nota>}
    {s.description && <p className="mb-4 max-w-2xl">{s.description}</p>}

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Entregas recibidas" valor={st.received} nota="En los últimos 6 meses" />
      <Stat label="Conformes" valor={st.conform_pct === null ? '—' : `${st.conform_pct} %`} tono={st.conform_pct !== null && st.conform_pct < 90 ? 'ambar' : 'verde'} />
      <Stat label="A tiempo" valor={st.on_time_pct === null ? '—' : `${st.on_time_pct} %`} tono={st.on_time_pct !== null && st.on_time_pct < 90 ? 'ambar' : 'verde'} />
      <Stat label="Reclamos en 90 días" valor={st.claims90} nota={st.open_claims ? plural(st.open_claims, 'abierto') : 'Ninguno abierto'} />
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="mb-2">Verificaciones de curaduría</h2>
        <ul className="space-y-2">{Object.entries(CHEQUEOS).map(([item, nombreChequeo]) => {
          const c = data.checks.find((x) => x.item === item);
          return <li key={item} className="flex items-center gap-2.5">
            {c?.ok ? <BadgeCheck size={18} className="text-verde" aria-label="Verificado" /> : c ? <ShieldAlert size={18} className="text-rojo" aria-label="Observado" /> : <CircleDashed size={18} className="text-piedra" aria-label="Pendiente" />}
            <span className="flex-1">{nombreChequeo}</span>
            <span className="text-[12.5px] text-piedra">{c ? fecha(c.at) : 'Pendiente'}</span>
          </li>;
        })}</ul>
        {t.sanitary_registry && <p className="mt-3 text-[12.5px] text-piedra">Registro sanitario declarado: {t.sanitary_registry}</p>}
      </Card>
      <Card>
        <h2 className="mb-1">Cómo entrega</h2>
        <dl>
          <Dato k="Forma">{MODOS_ENTREGA[t.delivery_mode as keyof typeof MODOS_ENTREGA] ?? t.delivery_mode}</Dato>
          <Dato k="Días de reparto">{diasDeReparto(t.delivery_days)}</Dato>
          <Dato k="Horario">{t.window_text}</Dato>
          <Dato k="Pedidos hasta">{t.cutoff_hour ? `${t.cutoff_hour}:00 para entrar en la ruta` : '—'}</Dato>
          <Dato k="Flete">{textoFlete(t)}</Dato>
          <Dato k="Pedido mínimo">{t.min_order ? soles(t.min_order) : 'Sin mínimo'}</Dato>
          <Dato k="Zonas">{t.zones}</Dato>
          <Dato k="Medios de pago">{t.payment_methods?.split(',').join(', ')}</Dato>
          <Dato k="Devoluciones">{t.returns_policy}</Dato>
          {t.packing_note && <Dato k="Embalaje">{t.packing_note}</Dato>}
        </dl>
        {t.address && <p className="mt-2 flex items-center gap-1.5 text-[13px] text-piedra"><MapPin size={14} aria-hidden />{t.address}</p>}
      </Card>
    </div>

    <Seccion titulo={`Ofertas vigentes (${data.offers.length})`}>
      {!data.offers.length ? <p className="text-piedra">No tiene precios vigentes ahora.</p> : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.offers.map((o) => <li key={o.offer_id}><Link to={`/catalogo/${o.id}`} className="tarjeta flex items-center gap-3 p-3 transition-shadow hover:shadow-alzada">
          <ProductImage product={o.id} offerId={o.offer_id} hasPhoto={o.has_photo} size={60} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{o.name}</span>
            <span className="block text-[12.5px] text-piedra">{o.pack}{o.brand ? `, ${o.brand}` : ''}</span>
            <span className="block text-[12.5px] text-piedra">Confirmado {fecha(o.confirmed_at)}</span>
          </span>
          <span className="precio text-[17px]">{soles(o.price)}</span>
        </Link></li>)}
      </ul>}
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo="Lo que dicen las cocinas">
        <Card>{!data.ratings.length ? <p className="text-piedra">Todavía no hay comentarios.</p> : <ul className="divide-y divide-linea">{data.ratings.map((r, i) => <li key={i} className="py-2.5 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-2"><Estrellas value={r.score} /><span className="text-[12px] text-piedra">{fecha(r.created_at)}</span></div>
          {r.comment && <p className="mt-1 text-[13.5px]">{r.comment}</p>}
        </li>)}</ul>}</Card>
      </Seccion>
      {account?.role === 'buyer' && <Seccion titulo="Pregunta al proveedor"><Consulta id={s.id} /></Seccion>}
    </div>
  </div>;
}

function Consulta({ id }: { id: string }) {
  const [enviada, setEnviada] = useState(false);
  const { busy, run } = useAction();
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const message = String(new FormData(e.currentTarget).get('message'));
    void run(async () => { await api(`/buyer/suppliers/${encodeURIComponent(id)}/contact`, { message }); setEnviada(true); }, 'Consulta enviada.');
  };
  return <Card>
    {enviada ? <Nota tono="verde" titulo="Consulta enviada">El proveedor la ve en su panel de desempeño.</Nota> : <form className="space-y-3" onSubmit={enviar}>
      <Field label="Tu pregunta" hint="Por ejemplo: marca disponible, entregas en tu zona, factura."><textarea className="control" name="message" rows={3} required minLength={5} maxLength={500} /></Field>
      <button className="btn-primario" disabled={busy}><MessageSquare size={16} aria-hidden />Enviar consulta</button>
    </form>}
  </Card>;
}
