// Pantallas del equipo: una sala de mando y una vista por cada trabajo de los fundadores.
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Cargando } from '../ui/kit';

// El panel se descarga solo cuando entra alguien del equipo: las cocinas y proveedores cargan menos.
function pantalla(cargar: () => Promise<{ default: ComponentType }>) {
  const Perezosa = lazy(cargar);
  return function Pantalla() {
    return <Suspense fallback={<Cargando />}><Perezosa /></Suspense>;
  };
}

const SalaDeMando = pantalla(() => import('./Mando'));
const MiRol = pantalla(() => import('./MiRol'));
const Indicadores = pantalla(() => import('./Indicadores'));
const Recursos = pantalla(() => import('./Recursos'));
const Finanzas = pantalla(() => import('./Finanzas'));
const Proveedores = pantalla(() => import('./Proveedores'));
const Catalogo = pantalla(() => import('./Catalogo'));
const Pedidos = pantalla(() => import('./Pedidos'));
const Reclamos = pantalla(() => import('./Reclamos'));
const Atencion = pantalla(() => import('./Atencion'));
const Campanas = pantalla(() => import('./Campanas'));
const Manchas = pantalla(() => import('./Manchas'));
const Coordinacion = pantalla(() => import('./Coordinacion'));
const Sondeos = pantalla(() => import('./Sondeos'));
const Entorno = pantalla(() => import('./Entorno'));
const Identidad = pantalla(() => import('./Identidad'));
const Algedonico = pantalla(() => import('./Algedonico'));
const Avisos = pantalla(() => import('./Avisos'));

export const RUTAS_ADMIN: { path: string; element: ReactNode }[] = [
  { path: '/gestion', element: <SalaDeMando /> },
  { path: '/gestion/mi-rol', element: <MiRol /> },
  { path: '/gestion/proveedores', element: <Proveedores /> },
  { path: '/gestion/catalogo', element: <Catalogo /> },
  { path: '/gestion/pedidos', element: <Pedidos /> },
  { path: '/gestion/reclamos', element: <Reclamos /> },
  { path: '/gestion/atencion', element: <Atencion /> },
  { path: '/gestion/campanas', element: <Campanas /> },
  { path: '/gestion/manchas', element: <Manchas /> },
  { path: '/gestion/coordinacion', element: <Coordinacion /> },
  { path: '/gestion/indicadores', element: <Indicadores /> },
  { path: '/gestion/recursos', element: <Recursos /> },
  { path: '/gestion/finanzas', element: <Finanzas /> },
  { path: '/gestion/sondeos', element: <Sondeos /> },
  { path: '/gestion/entorno', element: <Entorno /> },
  { path: '/gestion/identidad', element: <Identidad /> },
  { path: '/gestion/algedonico', element: <Algedonico /> },
  { path: '/gestion/avisos', element: <Avisos /> },
];
