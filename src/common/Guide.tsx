// Guía paso a paso: de dónde a dónde ir, qué se hace en cada pantalla y cuánto llevas avanzado.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, GraduationCap, PlayCircle } from 'lucide-react';
import type { Role } from '../api';
import type { Balance, BuyerPredictive, Cart, Order, SupplierCatalogData } from '../types';
import { useLoad, useSesion, useTitulo } from '../ui/hooks';
import { Card, Chips, Meter, PageHeader, Seccion, cx } from '../ui/kit';
import { iniciarRecorrido } from '../shell/Tour';
import { PerfilNegocio } from '../buyer/Predictive';
import { FUNDADORES } from '../shared/gobierno.ts';

interface Paso { titulo: string; texto: string; ir: string; boton: string; hecho?: boolean; consejos: string[]; accion?: () => void }

export default function GuidePage() {
  useTitulo('Guía paso a paso');
  const { account } = useSesion();
  const [rol, setRol] = useState<Role>(account?.role ?? 'buyer');
  return <div>
    <PageHeader titulo="Guía paso a paso" bajada="De dónde a dónde ir y qué se hace en cada pantalla. Los pasos se marcan solos cuando los completas."
      acciones={account && <button type="button" className="btn-primario" onClick={() => iniciarRecorrido(account.role)}><PlayCircle size={17} aria-hidden />Iniciar recorrido guiado</button>}>
      {(!account || account.role === 'admin') && <div className="mt-3"><Chips label="Ver guía de" value={rol} onChange={setRol} items={[{ id: 'buyer', label: 'Cocina' }, { id: 'supplier', label: 'Proveedor' }, { id: 'admin', label: 'Equipo fundador' }]} /></div>}
    </PageHeader>
    {rol === 'buyer' && (account?.role === 'buyer' ? <GuiaCocinaViva /> : <Pasos pasos={pasosCocina({})} />)}
    {rol === 'supplier' && (account?.role === 'supplier' ? <GuiaProveedorViva /> : <Pasos pasos={pasosProveedor({})} />)}
    {rol === 'admin' && <GuiaEquipo />}
    {!account && <p className="mt-6 text-center"><Link className="btn-primario" to={rol === 'supplier' ? '/registro-proveedor' : '/registro'}>Empezar ahora</Link></p>}
  </div>;
}

function Pasos({ pasos }: { pasos: Paso[] }) {
  const hechos = pasos.filter((p) => p.hecho).length;
  const marcable = pasos.some((p) => p.hecho !== undefined);
  const siguiente = pasos.findIndex((p) => !p.hecho);
  return <div>
    {marcable && <Card className="mb-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-semibold">{hechos === pasos.length ? 'Completaste todos los pasos' : `Llevas ${hechos} de ${pasos.length} pasos`}</p>
        {siguiente >= 0 && <Link className="btn-maiz btn-chico" to={pasos[siguiente].ir}>Siguiente: {pasos[siguiente].titulo}</Link>}
      </div>
      <Meter value={hechos} max={pasos.length} label="Avance de la guía" tono={hechos === pasos.length ? 'verde' : 'mallki'} />
    </Card>}
    <ol className="relative space-y-3">
      {pasos.map((p, i) => <li key={p.titulo} className="relative grid gap-3 sm:grid-cols-[44px_minmax(0,1fr)]">
        <div className="hidden justify-center sm:flex">
          {i < pasos.length - 1 && <span className={cx('absolute left-[21px] top-10 h-[calc(100%-16px)] w-[2px]', p.hecho ? 'bg-mallki-400' : 'bg-linea')} aria-hidden />}
          <span className={cx('relative z-10 mt-3 grid h-9 w-9 place-items-center rounded-full font-titulo text-[15px] font-bold',
            p.hecho ? 'bg-mallki-600 text-blanco' : i === siguiente && marcable ? 'bg-maiz-300 text-mallki-950' : 'bg-blanco text-mallki-700 ring-2 ring-linea')}>
            {p.hecho ? <Check size={18} aria-label="Completado" /> : i + 1}
          </span>
        </div>
        <Card className={cx(i === siguiente && marcable && 'ring-2 ring-maiz-300')}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 max-w-xl">
              <h2 className="text-[17px]"><span className="sm:hidden">{i + 1}. </span>{p.titulo}</h2>
              <p className="mt-0.5 text-piedra">{p.texto}</p>
            </div>
            {p.accion ? <button type="button" className="btn-secundario btn-chico" onClick={p.accion}>{p.boton}</button> : <Link className="btn-secundario btn-chico" to={p.ir}>{p.boton}</Link>}
          </div>
          <ul className="mt-2 grid gap-1 text-[13px] sm:grid-cols-2">{p.consejos.map((c) => <li key={c} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-mallki-400" aria-hidden />{c}</li>)}</ul>
        </Card>
      </li>)}
    </ol>
  </div>;
}

function pasosCocina(h: { perfil?: boolean; carrito?: boolean; pedido?: boolean; verificado?: boolean; pagado?: boolean; calificado?: boolean; editarPerfil?: () => void }): Paso[] {
  return [
    { titulo: 'Completa tu perfil', texto: 'Dirección, horario de recepción y qué piden tus clientes.', ir: '/predictivo', boton: 'Completar perfil', hecho: h.perfil, accion: h.editarPerfil,
      consejos: ['Con esto la fecha de entrega y las recomendaciones salen precisas.', 'Puedes cambiarlo cuando quieras.'] },
    { titulo: 'Compara en el catálogo', texto: 'Busca por nombre o SKU y mira el costo total puesto en tu local.', ir: '/catalogo', boton: 'Ir al catálogo', hecho: h.carrito,
      consejos: ['«¿Por qué aparece aquí?» muestra razones a favor y en contra.', 'La ficha de despacho dice cómo llega: saco, caja o balde, peso, flete y fecha.'] },
    { titulo: 'Confirma tu pedido', texto: 'En el carrito ves proveedores por separado, mínimo, flete y fecha prevista.', ir: '/carrito', boton: 'Ver carrito', hecho: h.pedido,
      consejos: ['Si un precio cambió, te lo avisamos antes de confirmar.', 'Eliges el medio de pago; se paga al recibir.'] },
    { titulo: 'Verifica al recibir', texto: 'Cuenta los bultos, lee el vencimiento del empaque y revisa el estado.', ir: '/pedidos', boton: 'Mis pedidos', hecho: h.verificado,
      consejos: ['Lo vencido o incompleto no se paga.', 'Si no respondes en 48 h, queda como conforme.'] },
    { titulo: 'Paga y califica', texto: 'Pagas directo al proveedor lo que aceptaste y calificas.', ir: '/pedidos', boton: 'Mis pedidos', hecho: h.pagado && h.calificado,
      consejos: ['Mallki no te cobra ni guarda tu dinero.', 'Tu calificación pesa en la curaduría del proveedor.'] },
    { titulo: 'Anticípate y ahorra', texto: 'Mira tu Plan Predictivo y súmate a compras en mancha.', ir: '/predictivo', boton: 'Ver plan',
      consejos: ['Te avisa qué reponer y qué puede subir.', '«¿Te conviene?» compara lo que pagas hoy.'] },
  ];
}

function GuiaCocinaViva() {
  const orders = useLoad<Order[]>('/buyer/orders');
  const cart = useLoad<Cart>('/buyer/cart');
  const pred = useLoad<BuyerPredictive>('/buyer/predictive');
  const [editar, setEditar] = useState(false);
  const grupos = orders.data?.flatMap((o) => o.groups) ?? [];
  const perfil = pred.data?.business.profile;
  return <>
    <Pasos pasos={pasosCocina({
      perfil: Boolean(perfil?.district && perfil?.address),
      carrito: Boolean(cart.data?.items.length || orders.data?.length),
      pedido: Boolean(orders.data?.length),
      verificado: grupos.some((g) => g.received_at),
      pagado: grupos.some((g) => g.paid_at),
      calificado: grupos.some((g) => g.rating),
      editarPerfil: () => setEditar(true),
    })} />
    {editar && <PerfilNegocio perfil={perfil ?? null} onCerrar={() => setEditar(false)} onGuardado={() => { setEditar(false); pred.recargar(); }} />}
  </>;
}

function pasosProveedor(h: { condiciones?: boolean; publicado?: boolean; aprobado?: boolean; saldo?: boolean; vigente?: boolean; pedido?: boolean }): Paso[] {
  return [
    { titulo: 'Define tus condiciones', texto: 'Días de reparto, hora de corte, zonas, flete, mínimo y devoluciones.', ir: '/proveedor/condiciones', boton: 'Condiciones', hecho: h.condiciones,
      consejos: ['La cocina las ve antes de pedir.', 'La fecha prometida se calcula con ellas.'] },
    { titulo: 'Publica tus productos', texto: 'Escríbelos como los llamas: el sistema los reconoce y los une al SKU estándar.', ir: '/proveedor/publicar', boton: 'Publicar', hecho: h.publicado,
      consejos: ['Agrega marca, stock, lote, vencimiento y foto.', 'Lo que no reconoce pasa a revisión humana.'] },
    { titulo: 'Pasa la curaduría', texto: 'Mallki verifica RUC, registro sanitario, referencias, entrega y catálogo.', ir: '/proveedor', boton: 'Ver estado', hecho: h.aprobado,
      consejos: ['Cada verificación queda escrita.', 'Si falta algo, te lo explicamos.'] },
    { titulo: 'Recarga tu saldo de comisión', texto: 'Mínimo S/ 50. De ahí sale el 2.5 % de lo entregado conforme.', ir: '/proveedor/saldo', boton: 'Mi saldo', hecho: h.saldo,
      consejos: ['La comisión es siempre 2.5 %, sin flete.', 'Ves cada cargo con su pedido.'] },
    { titulo: 'Mantén precios vigentes', texto: 'Confirma precio y stock cada semana o saldrás del comparador.', ir: '/proveedor/ofertas', boton: 'Mis ofertas', hecho: h.vigente,
      consejos: ['Un botón confirma todo.', 'Con alerta de El Niño la vigencia puede bajar a 3 días.'] },
    { titulo: 'Atiende tus pedidos', texto: 'Acepta, registra lote y vencimiento, despacha y responde reclamos en 24 h.', ir: '/proveedor/pedidos', boton: 'Pedidos', hecho: h.pedido,
      consejos: ['Cumplir fecha y calidad sube tu calificación.', 'El comprador te paga directo.'] },
  ];
}

function GuiaProveedorViva() {
  const cat = useLoad<SupplierCatalogData>('/supplier/catalog');
  const saldo = useLoad<Balance>('/supplier/balance');
  const orders = useLoad<Order[]>('/supplier/orders');
  const d = cat.data;
  return <Pasos pasos={pasosProveedor({
    condiciones: Boolean(d?.terms?.delivery_days && d.terms.zones),
    publicado: Boolean(d?.offers.length),
    aprobado: d?.supplier.status === 'activo',
    saldo: Boolean(saldo.data && saldo.data.balance > 0),
    vigente: Boolean(d?.offers.some((o) => o.confirmed_at && o.confirmed_at > d.now - d.vigencia * 86400)),
    pedido: Boolean(orders.data?.some((o) => o.groups.some((g) => g.accepted_at))),
  })} />;
}

function GuiaEquipo() {
  return <div>
    <Card>
      <h2>La semana de la plataforma</h2>
      <ol className="mt-3 grid gap-3 md:grid-cols-5">
        {[['Lunes', 'Sala de mando: indicadores y alertas. Reunión semanal de las tres unidades.', '/gestion'],
          ['Martes', 'Curaduría de proveedores, homologaciones y reclamos abiertos.', '/gestion/proveedores'],
          ['Miércoles', 'Campañas, manchas y acompañamiento de nuevas cocinas.', '/gestion/campanas'],
          ['Jueves', 'Sondeos de auditoría y correcciones.', '/gestion/sondeos'],
          ['Viernes', 'Entorno: señales, propuestas y fuentes. Reparto de recursos.', '/gestion/entorno']].map(([d, t, ir]) =>
          <li key={d}><Link to={ir} className="block h-full rounded-tarjeta bg-papel p-3 hover:bg-mallki-50"><span className="font-titulo font-semibold">{d}</span><span className="mt-1 block text-[13px] text-piedra">{t}</span></Link></li>)}
      </ol>
    </Card>
    <Seccion titulo="Quién hace qué" nota="Cada fundador entra con su cuenta y ve sus propias tareas en «Mi rol».">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {FUNDADORES.map((f) => <Card key={f.n}>
          <p className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-mallki-600 font-titulo font-bold text-blanco">{f.n}</span><span className="font-semibold">{f.rol}</span></p>
          <p className="mt-2 text-[13.5px] text-piedra">{f.mision}</p>
          <ul className="mt-2 space-y-1 text-[13px]">{f.sistemas.map((s) => <li key={s} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-maiz-500" aria-hidden />{s}</li>)}</ul>
        </Card>)}
        <Card className="flex flex-col justify-center bg-mallki-900 text-blanco">
          <GraduationCap size={26} className="text-maiz-300" aria-hidden />
          <p className="mt-2 font-titulo text-[17px] font-semibold">Regla de auditoría</p>
          <p className="mt-1 text-[13.5px] text-mallki-100">Nadie audita lo que opera: cada sondeo tiene un responsable distinto de quien ejecuta la tarea.</p>
        </Card>
      </div>
    </Seccion>
  </div>;
}
