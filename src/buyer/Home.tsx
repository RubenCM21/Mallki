import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Boxes, ChevronRight, GraduationCap, PackageCheck, ShoppingCart, Sparkles, Truck, UsersRound } from 'lucide-react';
import type { Alerts, BuyerPredictive, Catalog, HelpData, Mancha, Order } from '../types';
import { useEvento, useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Anillo, Badge, Card, Cargando, Linea, Nota, Seccion, Stat, Vacio } from '../ui/kit';
import { DIA, faltan, fechaDia, fechaLarga, numero, plural, soles } from '../ui/format';
import { ProductArt } from '../ui/ProductArt';
import { EtapaBadge } from '../ui/delivery';
import { Alerta } from '../shell/AlertItem';
import { iniciarRecorrido } from '../shell/Tour';
import { hitosDespacho } from './Orders';
import { useAgregar } from '../ui/cart';
import { ordenar } from '../shared/ranking.ts';

export default function BuyerHome() {
  useTitulo('Inicio');
  const { account } = useSesion();
  const ev = useEvento('alertas');
  const orders = useLoad<Order[]>('/buyer/orders');
  const alerts = useLoad<Alerts>('/account/alerts', ev);
  const pred = useLoad<BuyerPredictive>('/buyer/predictive');
  const cat = useLoad<Catalog>('/catalog');
  const manchas = useLoad<Mancha[]>('/buyer/manchas');
  const ayuda = useLoad<HelpData>('/account/help');
  const { agregar, busy } = useAgregar();
  if (!orders.data || !alerts.data) return <Cargando error={orders.error || alerts.error} />;
  const now = alerts.data.now;
  const despachos = orders.data.flatMap((o) => o.groups.map((g) => ({ o, g })));
  const enCurso = despachos.filter(({ g }) => ['por_aceptar', 'preparando', 'listo', 'en_camino'].includes(g.stage));
  const porVerificar = despachos.filter(({ g }) => g.stage === 'por_verificar');
  const porPagar = despachos.filter(({ g }) => g.stage === 'por_pagar');
  const urgentes = alerts.data.alerts.filter((a) => !a.read && (a.level === 'critica' || a.level === 'alta')).slice(0, 4);
  const hoy = new Date(now * 1000);
  const hora = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hour12: false, timeZone: 'America/Lima' }).format(hoy));
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const pronto = (pred.data?.business.products ?? [])
    .filter((p) => p.next_purchase && p.next_purchase - now < 7 * DIA)
    .sort((a, b) => (a.next_purchase ?? 0) - (b.next_purchase ?? 0)).slice(0, 4);
  const cambios = (cat.data?.changes ?? []).slice(0, 6).map((c) => ({ c, o: cat.data!.offers.find((o) => o.id === c.offer_id) })).filter((x) => x.o);
  const mancha = manchas.data?.find((m) => ['demanda', 'confirmacion'].includes(m.stage));

  return <div className="animate-entra">
    <section className="overflow-hidden rounded-[18px] bg-mallki-900 text-blanco">
      <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-[13px] text-mallki-200">{fechaLarga(now)}</p>
          <h1 className="mt-1 text-blanco">{saludo}, {account?.name.split(' ')[0]}</h1>
          <p className="mt-2 max-w-md text-mallki-100">
            {porVerificar.length ? `Tienes ${plural(porVerificar.length, 'entrega')} por verificar. Revisa lote y vencimiento antes de pagar.`
              : enCurso.length ? `Tienes ${plural(enCurso.length, 'despacho')} en marcha. Te avisamos si algo se atrasa.`
                : 'Todo al día. Compara precios antes de tu próxima compra.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/catalogo" className="btn-maiz"><Boxes size={17} aria-hidden />Comparar precios</Link>
            {porVerificar.length > 0 && <Link to={`/pedidos/${porVerificar[0].o.id}`} className="btn bg-blanco/10 text-blanco hover:bg-blanco/20"><PackageCheck size={17} aria-hidden />Verificar entrega</Link>}
            <button type="button" className="btn bg-blanco/10 text-blanco hover:bg-blanco/20" onClick={() => iniciarRecorrido('buyer')}><GraduationCap size={17} aria-hidden />Recorrido guiado</button>
          </div>
        </div>
        {pred.data && <Link to="/predictivo" className="flex items-center gap-4 rounded-tarjeta bg-blanco p-4 text-tinta transition-transform hover:-translate-y-0.5">
          <Anillo value={pred.data.health} size={96} label="Salud de tu abastecimiento" />
          <div className="min-w-0">
            <p className="font-titulo text-[15px] font-semibold">Salud de tu abastecimiento</p>
            <p className="mt-0.5 line-clamp-3 text-[13px] text-piedra">{pred.data.recommendations[0]?.title}</p>
            <p className="mt-1 text-[13px] font-semibold text-mallki-600">Ver mi plan <ChevronRight size={14} className="inline" aria-hidden /></p>
          </div>
        </Link>}
      </div>
    </section>

    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="En camino o preparando" valor={enCurso.length} icono={<Truck size={18} />} to="/pedidos" />
      <Stat label="Por verificar" valor={porVerificar.length} tono={porVerificar.length ? 'ambar' : undefined} icono={<PackageCheck size={18} />} to="/pedidos" />
      <Stat label="Por pagar a proveedores" valor={soles(porPagar.reduce((s, x) => s + x.g.payable, 0))} nota={plural(porPagar.length, 'despacho')} icono={<ShoppingCart size={18} />} to="/pedidos" />
      <Stat label="Compras de 30 días" valor={soles(pred.data?.business.spend30 ?? 0)} nota={pred.data?.business.spend_prev30 ? `Antes: ${soles(pred.data.business.spend_prev30)}` : undefined} icono={<Sparkles size={18} />} to="/predictivo" />
    </div>

    {ayuda.data?.announcements.map((a) => <Nota key={a.id} tono="maiz" titulo={a.title} className="mt-4">{a.body}</Nota>)}

    {urgentes.length > 0 && <Seccion titulo="Atiende ahora" accion={<Link className="enlace text-[13px]" to="/alertas">Todas las alertas ({alerts.data.alerts.length})</Link>}>
      <ul className="grid gap-2 lg:grid-cols-2">{urgentes.map((a) => <Alerta key={a.key} a={a} now={now} tipo={alerts.data!.types[a.type]} compacta />)}</ul>
    </Seccion>}

    <Seccion titulo="Pedidos en marcha" accion={<Link className="enlace text-[13px]" to="/pedidos">Ver todos</Link>}>
      {!enCurso.length && !porVerificar.length ? <Vacio icono={<Truck size={22} />} titulo="No hay pedidos en camino" accion={<Link className="btn-primario" to="/catalogo">Ir al catálogo</Link>}>Cuando pidas, aquí verás cada etapa y la fecha prometida.</Vacio>
        : <div className="grid gap-3 lg:grid-cols-2">
          {[...porVerificar, ...enCurso].slice(0, 4).map(({ o, g }) => <Link key={`${o.id}-${g.id}`} to={`/pedidos/${o.id}`} className="tarjeta block p-4 transition-shadow hover:shadow-alzada">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{g.name}<span className="ml-2 text-[12.5px] font-normal text-piedra">Pedido {numero(o.id)}</span></p>
              <EtapaBadge stage={g.stage} />
            </div>
            <p className="mt-0.5 truncate text-[13px] text-piedra">{g.items.map((i) => `${i.quantity} × ${i.product}`).join(', ')}</p>
            <div className="mt-3"><Linea horizontal hitos={hitosDespacho(g, o)} /></div>
            <p className="mt-2 text-[13px]">{g.stage === 'por_verificar' ? <span className="font-semibold text-ambar">Verifica antes de {faltan((g.delivered_at ?? now) + 48 * 3600, now)}</span>
              : <>Llega <strong>{fechaDia(g.promised_at)}</strong>{g.promised_at && g.promised_at < now && !g.delivered_at ? <Badge tono="rojo" className="ml-2">Atrasado</Badge> : null}</>}</p>
          </Link>)}
        </div>}
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo="Pronto tocará reponer" nota="Según cada cuánto lo compras.">
        <Card>
          {!pronto.length ? <p className="text-piedra">Cuando tengas más compras te diremos qué reponer y cuándo.</p> : <ul className="divide-y divide-linea">
            {pronto.map((p) => {
              const ofertas = cat.data?.offers.filter((o) => o.product_id === p.id) ?? [];
              const mejor = ofertas.length ? ordenar(ofertas, 1)[0] : null;
              return <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <ProductArt product={p.id} size={46} />
                <div className="min-w-0 flex-1">
                  <Link to={`/catalogo/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
                  <p className="text-[12.5px] text-piedra">{p.next_purchase! < now ? 'Ya deberías reponer' : `En ${faltan(p.next_purchase, now)}`}{mejor ? `, desde ${soles(mejor.price)}` : ', sin oferta vigente'}</p>
                </div>
                {mejor && <button type="button" className="btn-suave btn-chico" disabled={busy} onClick={() => agregar(mejor, 1)}>Agregar</button>}
              </li>;
            })}
          </ul>}
        </Card>
      </Seccion>
      <Seccion titulo="Precios que cambiaron" nota="Últimos cambios publicados por proveedores.">
        <Card>
          {!cambios.length ? <p className="text-piedra">Sin cambios de precio esta semana.</p> : <ul className="divide-y divide-linea">
            {cambios.map(({ c, o }) => <li key={`${c.offer_id}-${c.changed_at}`} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <span className={c.new_price > c.old_price ? 'text-rojo' : 'text-verde'}>{c.new_price > c.old_price ? <ArrowUp size={17} aria-label="Subió" /> : <ArrowDown size={17} aria-label="Bajó" />}</span>
              <Link to={`/catalogo/${o!.product_id}`} className="min-w-0 flex-1 hover:underline"><span className="block truncate font-medium">{o!.product}</span><span className="block truncate text-[12.5px] text-piedra">{o!.supplier}</span></Link>
              <span className="cifra text-right text-[13px]"><span className="text-piedra line-through">{soles(c.old_price)}</span><span className="ml-2 font-semibold">{soles(c.new_price)}</span></span>
            </li>)}
          </ul>}
        </Card>
      </Seccion>
    </div>

    {mancha && <Link to="/mancha" className="mt-6 flex items-center gap-4 rounded-tarjeta bg-maiz-50 p-4 ring-1 ring-maiz-100 transition-shadow hover:shadow-alzada">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-maiz-300 text-mallki-950"><UsersRound size={21} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-titulo text-[15px] font-semibold">Compra en mancha: {mancha.product}</span>
        <span className="block text-[13px] text-piedra">{plural(mancha.kitchens, 'cocina')} ya suman {mancha.units} unidades. {mancha.stage === 'demanda' ? `Puedes unirte hasta en ${faltan(mancha.demand_closes, now)}.` : `Confirma tu tope en ${faltan(mancha.confirm_closes, now)}.`}</span>
      </span>
      <ChevronRight className="text-piedra" aria-hidden />
    </Link>}
  </div>;
}
