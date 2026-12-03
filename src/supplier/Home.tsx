// Tablero del proveedor: lo que hay que hacer hoy, cómo va el negocio y el estado de la cuenta.
import { Link } from 'react-router-dom';
import { BadgeDollarSign, CalendarClock, ChevronRight, ClipboardList, GraduationCap, MessageSquareWarning, PackagePlus, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import type { Alerts, Balance, HelpData, Order, PublicSupplierData, SupplierCatalogData, SupplierManchaData, SupplierPlan } from '../types';
import { useEvento, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Nota, Seccion, Stat, cx } from '../ui/kit';
import { DIA, fechaLarga, plural, soles } from '../ui/format';
import { Alerta } from '../shell/AlertItem';
import { iniciarRecorrido } from '../shell/Tour';
import { diasVigencia } from '../ui/delivery';
import { CHEQUEOS } from '../common/PublicSupplier';
import { POR_VENCER_DIAS, RECARGA_MINIMA } from '../shared/reglas.ts';

const ESTADO: Record<string, { titulo: string; texto: string; tono: 'ambar' | 'verde' | 'rojo' | 'azul' }> = {
  pendiente: { titulo: 'Tu alta está en revisión', texto: 'Publica tu catálogo y completa tus condiciones. Éxito del Proveedor verificará cinco puntos antes de abrir tus ventas.', tono: 'azul' },
  en_revision: { titulo: 'Tu cuenta está en revisión', texto: 'Tus ofertas no se muestran hasta que se resuelva.', tono: 'ambar' },
  suspendido: { titulo: 'Tu cuenta está suspendida', texto: 'No puedes vender. Escríbenos desde Ayuda para saber cómo volver.', tono: 'rojo' },
  rechazado: { titulo: 'Tu solicitud no fue aprobada', texto: 'Revisa el motivo y escríbenos desde Ayuda.', tono: 'rojo' },
};

export default function SupplierHome() {
  useTitulo('Inicio');
  const ev = useEvento('alertas');
  const catalog = useLoad<SupplierCatalogData>('/supplier/catalog');
  const orders = useLoad<Order[]>('/supplier/orders');
  const saldo = useLoad<Balance>('/supplier/balance');
  const plan = useLoad<SupplierPlan>('/supplier/plan');
  const alerts = useLoad<Alerts>('/account/alerts', ev);
  const manchas = useLoad<SupplierManchaData>('/supplier/manchas');
  const ayuda = useLoad<HelpData>('/account/help');
  const publico = useLoad<PublicSupplierData>(catalog.data ? `/suppliers/${encodeURIComponent(catalog.data.supplier.id)}` : null);
  if (!catalog.data || !orders.data) return <Cargando error={catalog.error || orders.error} />;
  const { supplier, offers, now, vigencia, terms } = catalog.data;
  const grupos = orders.data.flatMap((o) => o.groups.map((g) => ({ o, g })));
  const porAceptar = grupos.filter((x) => x.g.stage === 'por_aceptar').length;
  const porDespachar = grupos.filter((x) => ['preparando', 'listo'].includes(x.g.stage)).length;
  const reclamos = grupos.filter((x) => x.g.claim && !x.g.claim.closed_at).length;
  const porVencer = offers.filter((o) => o.enabled && diasVigencia(o.confirmed_at, vigencia, now) > 0 && diasVigencia(o.confirmed_at, vigencia, now) <= POR_VENCER_DIAS).length;
  const vencidas = offers.filter((o) => o.enabled && diasVigencia(o.confirmed_at, vigencia, now) <= 0).length;
  const sinStock = offers.filter((o) => o.stock === 0).length;
  const loteCorto = offers.filter((o) => o.lot_expiry && o.min_shelf_days && o.lot_expiry < now + o.min_shelf_days * DIA).length;
  const rondas = manchas.data?.rounds.filter((r) => ['demanda', 'ofertas'].includes(r.stage) && r.bids_close > now && !r.mine).length ?? 0;
  const recientes = grupos.filter((x) => x.g.received_at && x.g.received_at > now - 30 * DIA);
  const ventas = recientes.reduce((s, x) => s + x.g.accepted, 0);
  const comision = recientes.reduce((s, x) => s + x.g.commission, 0);
  const bajoSaldo = saldo.data ? saldo.data.balance < RECARGA_MINIMA : false;
  const estado = ESTADO[supplier.status];

  const tareas = [
    { n: porAceptar, texto: plural(porAceptar, 'pedido por aceptar', 'pedidos por aceptar'), ir: '/proveedor/pedidos', icono: ClipboardList, urgente: true },
    { n: porDespachar, texto: plural(porDespachar, 'despacho por preparar o enviar', 'despachos por preparar o enviar'), ir: '/proveedor/pedidos', icono: ClipboardList, urgente: false },
    { n: reclamos, texto: plural(reclamos, 'reclamo por responder (24 h)', 'reclamos por responder (24 h)'), ir: '/proveedor/pedidos', icono: MessageSquareWarning, urgente: true },
    { n: vencidas, texto: plural(vencidas, 'precio vencido: no se muestra', 'precios vencidos: no se muestran'), ir: '/proveedor/ofertas', icono: CalendarClock, urgente: true },
    { n: porVencer, texto: plural(porVencer, 'precio por vencer', 'precios por vencer'), ir: '/proveedor/ofertas', icono: CalendarClock, urgente: false },
    { n: sinStock, texto: plural(sinStock, 'oferta sin stock', 'ofertas sin stock'), ir: '/proveedor/ofertas', icono: PackagePlus, urgente: false },
    { n: loteCorto, texto: plural(loteCorto, 'lote con poca vida útil', 'lotes con poca vida útil'), ir: '/proveedor/ofertas', icono: CalendarClock, urgente: true },
    { n: bajoSaldo ? 1 : 0, texto: 'Saldo de comisión bajo', ir: '/proveedor/saldo', icono: BadgeDollarSign, urgente: true },
    { n: rondas, texto: plural(rondas, 'compra en mancha sin tu oferta', 'compras en mancha sin tu oferta'), ir: '/proveedor/manchas', icono: UsersRound, urgente: false },
    { n: terms?.delivery_days && terms.zones ? 0 : 1, texto: 'Faltan tus condiciones de entrega', ir: '/proveedor/condiciones', icono: ShieldCheck, urgente: true },
    { n: offers.length ? 0 : 1, texto: 'Todavía no publicaste productos', ir: '/proveedor/publicar', icono: PackagePlus, urgente: true },
  ].filter((t) => t.n > 0).sort((a, b) => Number(b.urgente) - Number(a.urgente));

  const urgentes = alerts.data?.alerts.filter((a) => !a.read && (a.level === 'critica' || a.level === 'alta')).slice(0, 4) ?? [];
  const st = publico.data?.stats;

  return <div className="animate-entra">
    <section className="grid gap-5 rounded-[18px] bg-mallki-900 p-5 text-blanco sm:p-7 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <p className="text-[13px] text-mallki-200">{fechaLarga(now)}</p>
        <h1 className="mt-1 text-blanco">{supplier.name}</h1>
        <p className="mt-2 max-w-md text-mallki-100">{tareas.length ? `Tienes ${plural(tareas.length, 'asunto')} que atender hoy.` : 'Todo al día.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/proveedor/publicar" className="btn-maiz"><PackagePlus size={17} aria-hidden />Publicar productos</Link>
          <button type="button" className="btn bg-blanco/10 text-blanco hover:bg-blanco/20" onClick={() => iniciarRecorrido('supplier')}><GraduationCap size={17} aria-hidden />Recorrido guiado</button>
          {supplier.status === 'activo' && <Link to={`/proveedores/${supplier.id}`} className="btn bg-blanco/10 text-blanco hover:bg-blanco/20">Ver mi ficha pública</Link>}
        </div>
      </div>
      <div className="rounded-tarjeta bg-blanco p-4 text-tinta">
        <p className="font-titulo font-semibold">Para hoy</p>
        {!tareas.length ? <p className="mt-2 text-[13.5px] text-piedra">Nada pendiente. Revisa tu Plan Predictivo para anticiparte.</p> : <ul className="mt-2 space-y-1">
          {tareas.slice(0, 5).map((t) => <li key={t.texto}><Link to={t.ir} className="flex items-center gap-2.5 rounded-control px-2 py-1.5 hover:bg-papel">
            <span className={cx('grid h-7 w-7 place-items-center rounded-full', t.urgente ? 'bg-ambar-suave text-ambar' : 'bg-papel text-piedra')}><t.icono size={15} aria-hidden /></span>
            <span className="min-w-0 flex-1 text-[13.5px] font-medium">{t.texto}</span><ChevronRight size={16} className="text-piedra" aria-hidden />
          </Link></li>)}
          {tareas.length > 5 && <li className="px-2 text-[12.5px] text-piedra">y {tareas.length - 5} más en las alertas.</li>}
        </ul>}
      </div>
    </section>

    {estado && <Nota tono={estado.tono} titulo={estado.titulo} className="mt-4">
      <p>{estado.texto}</p>
      {supplier.review_note && <p className="mt-1"><strong>Nota de Mallki:</strong> {supplier.review_note}</p>}
      {supplier.status === 'pendiente' && <ul className="mt-2 flex flex-wrap gap-1.5">{Object.entries(CHEQUEOS).map(([k, v]) => {
        const c = catalog.data!.checks.find((x) => x.item === k);
        return <li key={k}><Badge tono={c?.ok ? 'verde' : c ? 'rojo' : 'gris'}>{v}: {c?.ok ? 'verificado' : c ? 'observado' : 'pendiente'}</Badge></li>;
      })}</ul>}
    </Nota>}

    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Ventas conformes, 30 días" valor={soles(ventas)} nota={plural(recientes.length, 'entrega')} to="/proveedor/pedidos" />
      <Stat label="Comisión de 30 días (2.5 %)" valor={soles(comision)} nota="Solo sobre lo conforme, sin flete" to="/proveedor/saldo" />
      <Stat label="Saldo de comisión" valor={soles(saldo.data?.balance ?? 0)} tono={bajoSaldo ? 'ambar' : undefined} to="/proveedor/saldo" />
      <Stat label="Ofertas publicadas" valor={offers.length} nota={vencidas ? `${vencidas} fuera del comparador` : 'Todas vigentes'} tono={vencidas ? 'rojo' : undefined} to="/proveedor/ofertas" />
      <Stat label="Entregas conformes" valor={st?.conform_pct === null || st?.conform_pct === undefined ? '—' : `${st.conform_pct} %`} nota="6 meses" tono={st?.conform_pct !== null && st?.conform_pct !== undefined && st.conform_pct < 90 ? 'ambar' : 'verde'} to="/proveedor/desempeno" />
      <Stat label="A tiempo" valor={st?.on_time_pct === null || st?.on_time_pct === undefined ? '—' : `${st.on_time_pct} %`} nota="Frente a la fecha prometida" to="/proveedor/desempeno" />
      <Stat label="Calificación" valor={st?.average === null || st?.average === undefined ? '—' : st.average.toFixed(1)} nota={plural(st?.ratings ?? 0, 'opinión', 'opiniones')} to="/proveedor/desempeno" />
      <Stat label="Mi plan" valor={plan.data?.name ?? '—'} nota={plan.data?.id === 'analitico' ? 'Con estudio de mercado' : 'Activa el Predictivo'} icono={<Sparkles size={18} />} to={plan.data?.id === 'analitico' ? '/proveedor/predictivo' : '/planes'} />
    </div>

    {ayuda.data?.announcements.map((a) => <Nota key={a.id} tono="maiz" titulo={a.title} className="mt-4">{a.body}</Nota>)}

    {urgentes.length > 0 && <Seccion titulo="Atiende ahora" accion={<Link className="enlace text-[13px]" to="/alertas">Todas las alertas ({alerts.data!.alerts.length})</Link>}>
      <ul className="grid gap-2 lg:grid-cols-2">{urgentes.map((a) => <Alerta key={a.key} a={a} now={alerts.data!.now} tipo={alerts.data!.types[a.type]} compacta />)}</ul>
    </Seccion>}

    <Seccion titulo="Cómo se calcula tu lugar en el comparador">
      <Card><p className="max-w-2xl text-piedra">Primero las ofertas con stock; luego el menor costo total puesto en el local del comprador (precio por cantidad más flete), el menor plazo y la confirmación más reciente. Ni el plan ni la comisión cambian tu posición.</p>
        <Link to="/proveedor/desempeno" className="btn-secundario btn-chico mt-3">Ver mi posición por producto</Link></Card>
    </Seccion>
  </div>;
}
