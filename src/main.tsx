import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource-variable/bricolage-grotesque';
import './styles.css';
import type { Account, Role } from './api';
import { AvisoProvider, SesionContext, useLoad } from './ui/hooks';
import { Cargando } from './ui/kit';
import { Layout } from './shell/Layout';
import { Resguardo } from './shell/Resguardo';
import { INICIO } from './shell/nav';
import { Login, Register, RegisterSupplier } from './common/Access';
import AlertsPage from './common/Alerts';
import HelpPage from './common/Help';
import GuidePage from './common/Guide';
import IdentityPage from './common/Identity';
import PlansPage from './common/Plans';
import PublicSupplierPage from './common/PublicSupplier';
import BuyerHome from './buyer/Home';
import CatalogPage from './buyer/Catalog';
import ProductPage from './buyer/Product';
import CartPage from './buyer/Cart';
import BuyerOrders, { OrderDetail } from './buyer/Orders';
import ConvienePage from './buyer/Conviene';
import BuyerMancha from './buyer/Mancha';
import BuyerPredictivePage from './buyer/Predictive';
import SupplierHome from './supplier/Home';
import PublishPage from './supplier/Publish';
import OffersPage from './supplier/Offers';
import SupplierOrdersPage from './supplier/Orders';
import BalancePage from './supplier/Balance';
import SupplierManchaPage from './supplier/Mancha';
import SupplierPredictivePage from './supplier/Predictive';
import PerformancePage from './supplier/Performance';
import TermsPage from './supplier/Terms';
import { RUTAS_ADMIN } from './admin/routes';

function Solo({ account, roles, children }: { account: Account | null; roles: Role[]; children: ReactNode }) {
  if (!account) return <Navigate to="/acceso" replace />;
  if (!roles.includes(account.role)) return <Navigate to={INICIO[account.role]} replace />;
  return children;
}

function App() {
  const sesion = useLoad<{ account: Account | null }>('/me');
  if (!sesion.data) return <main className="mx-auto max-w-xl p-6"><Cargando error={sesion.error} /></main>;
  return <Rutas inicial={sesion.data.account} />;
}

function Rutas({ inicial }: { inicial: Account | null }) {
  const [account, setAccount] = useState(inicial);
  const casa = INICIO[account?.role ?? 'guest'];
  const comprador = (el: ReactNode) => <Solo account={account} roles={['buyer']}>{el}</Solo>;
  const proveedor = (el: ReactNode) => <Solo account={account} roles={['supplier']}>{el}</Solo>;
  const conSesion = (el: ReactNode) => <Solo account={account} roles={['buyer', 'supplier', 'admin']}>{el}</Solo>;
  const equipo = (el: ReactNode) => <Solo account={account} roles={['admin']}>{el}</Solo>;
  const sinSesion = (el: ReactNode) => (account ? <Navigate to={casa} replace /> : el);

  return <SesionContext.Provider value={{ account, setAccount }}>
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to={casa} replace />} />
        <Route path="/acceso" element={sinSesion(<Login />)} />
        <Route path="/registro" element={sinSesion(<Register />)} />
        <Route path="/registro-proveedor" element={sinSesion(<RegisterSupplier />)} />
        <Route path="/catalogo" element={<CatalogPage />} />
        <Route path="/catalogo/:id" element={<ProductPage />} />
        <Route path="/proveedores/:id" element={<PublicSupplierPage />} />
        <Route path="/planes" element={<PlansPage />} />
        <Route path="/identidad" element={<IdentityPage />} />
        <Route path="/guia" element={<GuidePage />} />
        <Route path="/alertas" element={conSesion(<AlertsPage />)} />
        <Route path="/ayuda" element={<Solo account={account} roles={['buyer', 'supplier']}><HelpPage /></Solo>} />

        <Route path="/inicio" element={comprador(<BuyerHome />)} />
        <Route path="/carrito" element={comprador(<CartPage />)} />
        <Route path="/pedidos" element={comprador(<BuyerOrders />)} />
        <Route path="/pedidos/:id" element={comprador(<OrderDetail />)} />
        <Route path="/conviene" element={comprador(<ConvienePage />)} />
        <Route path="/mancha" element={comprador(<BuyerMancha />)} />
        <Route path="/predictivo" element={comprador(<BuyerPredictivePage />)} />

        <Route path="/proveedor" element={proveedor(<SupplierHome />)} />
        <Route path="/proveedor/publicar" element={proveedor(<PublishPage />)} />
        <Route path="/proveedor/ofertas" element={proveedor(<OffersPage />)} />
        <Route path="/proveedor/pedidos" element={proveedor(<SupplierOrdersPage />)} />
        <Route path="/proveedor/saldo" element={proveedor(<BalancePage />)} />
        <Route path="/proveedor/manchas" element={proveedor(<SupplierManchaPage />)} />
        <Route path="/proveedor/predictivo" element={proveedor(<SupplierPredictivePage />)} />
        <Route path="/proveedor/desempeno" element={proveedor(<PerformancePage />)} />
        <Route path="/proveedor/condiciones" element={proveedor(<TermsPage />)} />

        {RUTAS_ADMIN.map((r) => <Route key={r.path} path={r.path} element={equipo(r.element)} />)}

        <Route path="*" element={<Navigate to={casa} replace />} />
      </Routes>
    </Layout>
  </SesionContext.Provider>;
}

createRoot(document.getElementById('root')!).render(
  <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Resguardo><AvisoProvider><App /></AvisoProvider></Resguardo>
  </HashRouter>,
);
