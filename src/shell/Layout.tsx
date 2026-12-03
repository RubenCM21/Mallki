import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, GraduationCap, LogOut, Menu, Search, ShoppingCart } from 'lucide-react';
import { api } from '../api';
import type { Alerts, Cart } from '../types';
import { useAction, useEvento, useLoad, usePulso, useSesion } from '../ui/hooks';
import { cx, Drawer } from '../ui/kit';
import { FUNDADORES } from '../shared/gobierno.ts';
import { BARRA_MOVIL, INICIO, MENU, type Grupo } from './nav';
import { Alerta } from './AlertItem';
import { HelpWidget } from './HelpWidget';
import { Tour } from './Tour';
import { Resguardo } from './Resguardo';
import { Marca } from '../ui/Marca';

function Menus({ grupos, onClick, badges, compacto }: { grupos: Grupo[]; onClick?: () => void; badges: Record<string, number>; compacto?: boolean }) {
  return <>
    {grupos.map((g, gi) => <div key={g.titulo ?? gi} className={compacto ? 'mb-1.5' : 'mb-3'}>
      {g.titulo && <p className="px-3 pb-1 pt-1 text-[12px] font-semibold text-mallki-300">{g.titulo}</p>}
      <ul>
        {g.enlaces.map((e) => <li key={e.to}>
          <NavLink to={e.to} end={e.fin} onClick={onClick}
            className={({ isActive }) => cx('group flex items-center gap-3 rounded-control px-3 text-[13.5px] font-medium transition-colors', compacto ? 'min-h-[31px]' : 'min-h-[38px]',
              isActive ? 'bg-blanco text-mallki-900' : 'text-mallki-100 hover:bg-blanco/10 hover:text-blanco')}>
            <e.icono size={17} className="shrink-0 opacity-80" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{e.label}</span>
            {!!badges[e.to] && <span className="rounded-full bg-maiz-300 px-1.5 text-[11.5px] font-bold leading-[18px] text-mallki-950">{badges[e.to]}</span>}
          </NavLink>
        </li>)}
      </ul>
    </div>)}
  </>;
}

export function Layout({ children }: { children: ReactNode }) {
  const { account, setAccount } = useSesion();
  const rol = account?.role ?? 'guest';
  const location = useLocation();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [mas, setMas] = useState(false);
  const [campana, setCampana] = useState(false);
  const [q, setQ] = useState('');
  const pulso = usePulso(30);
  const evAlertas = useEvento('alertas');
  const evCarrito = useEvento('carrito');
  const alertas = useLoad<Alerts>(account ? '/account/alerts' : null, `${pulso}-${evAlertas}-${location.pathname}`);
  const carrito = useLoad<Cart>(rol === 'buyer' ? '/buyer/cart' : null, `${evCarrito}-${location.pathname}`);
  const enCarrito = carrito.data?.items.length ?? 0;
  const sinLeer = alertas.data?.unread ?? 0;
  const badges: Record<string, number> = { '/carrito': enCarrito, '/alertas': sinLeer };
  useEffect(() => { window.scrollTo(0, 0); setMas(false); setCampana(false); }, [location.pathname]);

  const buscar = (e: FormEvent) => { e.preventDefault(); navigate(`/catalogo${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); };
  const salir = () => void run(async () => { await api('/logout', {}); setAccount(null); navigate('/acceso', { replace: true }); });
  const identidad = account?.founder_no ? `Fundador ${account.founder_no}, ${FUNDADORES[account.founder_no - 1]?.corto ?? ''}`
    : account?.business && account.business !== account.name ? account.business : account?.role === 'supplier' ? 'Proveedor' : account?.business;

  return <div className="min-h-screen">
    <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[80] focus:rounded focus:bg-blanco focus:px-3 focus:py-2" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus(); }}>Saltar al contenido</a>
    {account && <aside className="no-imprimir fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-mallki-900 lg:flex">
      <Link to={INICIO[rol]} className="px-5 pb-3 pt-4"><Marca claro /><span className="block text-[12px] text-mallki-300">{rol === 'admin' ? 'Gestión del sistema viable' : rol === 'supplier' ? 'Portal del proveedor' : 'Abastecimiento gastronómico'}</span></Link>
      <nav aria-label="Navegación principal" className="barra-fina flex-1 overflow-y-auto px-2 pb-3"><Menus grupos={MENU[rol]} badges={badges} compacto={rol === 'admin'} /></nav>
      <div className="border-t border-blanco/10 p-3">
        <p className="truncate px-2 text-[13px] font-semibold text-blanco">{account.name}</p>
        <p className="truncate px-2 text-[12px] text-mallki-300">{identidad}</p>
        <button type="button" disabled={busy} onClick={salir} className="mt-2 flex w-full items-center gap-2 rounded-control px-2 py-2 text-[13px] font-medium text-mallki-100 hover:bg-blanco/10"><LogOut size={15} aria-hidden />Cerrar sesión</button>
      </div>
    </aside>}

    <div className={cx(account && 'lg:pl-[248px]')}>
      <header className="no-imprimir sticky top-0 z-20 border-b border-linea bg-blanco/90 backdrop-blur">
        <div className={cx('mx-auto flex h-[58px] max-w-[1200px] items-center gap-2 px-3 sm:px-5')}>
          <Link to={INICIO[rol]} className={cx('mr-1', account && 'lg:hidden')}><Marca /></Link>
          {!account && <nav aria-label="Navegación principal" className="ml-4 hidden items-center gap-1 md:flex">
            {MENU.guest[0].enlaces.map((e) => <NavLink key={e.to} to={e.to} className={({ isActive }) => cx('rounded-control px-3 py-2 text-[13.5px] font-semibold', isActive ? 'bg-mallki-50 text-mallki-700' : 'text-piedra hover:text-tinta')}>{e.label}</NavLink>)}
          </nav>}
          <form onSubmit={buscar} role="search" className={cx('relative ml-auto hidden max-w-md flex-1 sm:block', account && 'lg:ml-0')}>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-piedra" aria-hidden />
            <input className="control pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca aceite, arroz, táper o un SKU" aria-label="Buscar en el catálogo" />
          </form>
          <div className="ml-auto flex items-center gap-1">
            <Link to="/catalogo" className="rounded-control p-2.5 text-piedra hover:bg-papel sm:hidden" aria-label="Buscar en el catálogo"><Search size={20} /></Link>
            {account ? <>
              <Link to="/guia" className="hidden rounded-control p-2.5 text-piedra hover:bg-papel sm:block" aria-label="Guía paso a paso" title="Guía paso a paso"><GraduationCap size={20} /></Link>
              <button type="button" onClick={() => setCampana(true)} className="relative rounded-control p-2.5 text-piedra hover:bg-papel" aria-label={`Alertas: ${sinLeer} sin leer`}>
                <Bell size={20} />
                {sinLeer > 0 && <span className={cx('absolute right-1 top-1 min-w-[17px] rounded-full px-1 text-center text-[10.5px] font-bold leading-[17px] text-blanco', alertas.data?.urgent ? 'animate-pulso bg-rojo' : 'bg-mallki-600')}>{sinLeer > 99 ? '99+' : sinLeer}</span>}
              </button>
              {rol === 'buyer' && <Link to="/carrito" className="relative rounded-control p-2.5 text-piedra hover:bg-papel" aria-label={`Carrito: ${enCarrito} productos`}>
                <ShoppingCart size={20} />
                {enCarrito > 0 && <span key={enCarrito} className="absolute right-1 top-1 min-w-[17px] animate-brinco rounded-full bg-maiz-500 px-1 text-center text-[10.5px] font-bold leading-[17px] text-mallki-950">{enCarrito}</span>}
              </Link>}
              <button type="button" onClick={() => setMas(true)} className="rounded-control p-2.5 text-piedra hover:bg-papel lg:hidden" aria-label="Abrir menú"><Menu size={21} /></button>
            </> : <>
              <Link to="/acceso" className="btn-texto">Ingresar</Link>
              <Link to="/registro" className="btn-primario hidden sm:inline-flex">Crear cuenta</Link>
            </>}
          </div>
        </div>
        {!account && <nav aria-label="Navegación principal" className="sin-barra flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
          {MENU.guest[0].enlaces.map((e) => <NavLink key={e.to} to={e.to} className={({ isActive }) => cx('shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold', isActive ? 'bg-mallki-600 text-blanco' : 'bg-papel text-piedra')}>{e.label}</NavLink>)}
        </nav>}
      </header>

      <main id="contenido" tabIndex={-1} className={cx('mx-auto max-w-[1200px] px-3 pt-5 outline-none sm:px-5 sm:pt-7', account ? 'pb-36 lg:pb-24' : 'pb-24')}><Resguardo key={location.pathname}>{children}</Resguardo></main>

      <footer className="mx-auto max-w-[1200px] px-5 pb-24 text-[12px] text-piedra lg:pb-6">
        Prototipo de Mallki con datos de demostración. FIIS, Universidad Nacional de Ingeniería. <Link to="/identidad" className="enlace">Cómo trabajamos</Link>
      </footer>
    </div>

    {account && <nav aria-label="Accesos rápidos" className="no-imprimir fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-linea bg-blanco pb-[env(safe-area-inset-bottom)] lg:hidden">
      {BARRA_MOVIL[account.role].map((e) => <NavLink key={e.to} to={e.to} end={e.fin} className={({ isActive }) => cx('relative flex h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', isActive ? 'text-mallki-700' : 'text-piedra')}>
        <e.icono size={20} aria-hidden />{e.label}
        {!!badges[e.to] && <span className="absolute right-3 top-1.5 min-w-[16px] rounded-full bg-maiz-500 px-1 text-center text-[10px] font-bold leading-4 text-mallki-950">{badges[e.to]}</span>}
      </NavLink>)}
      <button type="button" onClick={() => setMas(true)} className="flex h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-piedra"><Menu size={20} aria-hidden />Más</button>
    </nav>}

    {account && <Drawer open={mas} onClose={() => setMas(false)} titulo="Menú" ancho="max-w-[300px]">
      <div className="-m-4 min-h-full bg-mallki-900 p-3">
        <p className="px-3 pt-1 text-[13.5px] font-semibold text-blanco">{account.name}</p>
        <p className="mb-3 px-3 text-[12px] text-mallki-300">{identidad}</p>
        <Menus grupos={MENU[rol]} badges={badges} onClick={() => setMas(false)} />
        <button type="button" disabled={busy} onClick={salir} className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-[13.5px] font-medium text-mallki-100 hover:bg-blanco/10"><LogOut size={17} aria-hidden />Cerrar sesión</button>
      </div>
    </Drawer>}

    {account && <Drawer open={campana} onClose={() => setCampana(false)} titulo="Alertas" pie={<Link className="btn-primario w-full" to="/alertas">Ver todas las alertas</Link>}>
      {!alertas.data?.alerts.length ? <p className="py-8 text-center text-piedra">No tienes alertas. Te avisaremos apenas haya algo que atender.</p> : <ul className="space-y-2">
        {[...alertas.data.alerts].sort((a, b) => Number(a.read) - Number(b.read)).slice(0, 12).map((a) => <Alerta key={a.key} a={a} now={alertas.data!.now} tipo={alertas.data!.types[a.type]} compacta onNavegar={() => setCampana(false)} />)}
      </ul>}
    </Drawer>}

    <HelpWidget />
    <Tour rol={account?.role ?? null} />
  </div>;
}
