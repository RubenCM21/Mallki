import {
  Activity, BadgeDollarSign, Bell, BookOpenCheck, Boxes, Building2, ClipboardCheck, ClipboardList, Compass, FileBarChart, Gauge, Globe2,
  GraduationCap, Handshake, HeartHandshake, Home, LayoutDashboard, LifeBuoy, Megaphone, MessageSquareWarning, PackagePlus, Radio, Scale,
  ShieldCheck, ShoppingCart, SlidersHorizontal, Sparkles, Store, Truck, Users, UsersRound, Waypoints, type LucideIcon,
} from 'lucide-react';
import type { Role } from '../api';

export interface Enlace { to: string; label: string; icono: LucideIcon; fin?: boolean; nota?: string }
export interface Grupo { titulo: string | null; enlaces: Enlace[] }

export const INICIO: Record<Role | 'guest', string> = { buyer: '/inicio', supplier: '/proveedor', admin: '/gestion', guest: '/catalogo' };

export const MENU: Record<Role | 'guest', Grupo[]> = {
  buyer: [
    { titulo: null, enlaces: [{ to: '/inicio', label: 'Inicio', icono: Home }] },
    { titulo: 'Comprar', enlaces: [
      { to: '/catalogo', label: 'Catálogo', icono: Boxes },
      { to: '/carrito', label: 'Carrito', icono: ShoppingCart },
      { to: '/mancha', label: 'Compra en mancha', icono: UsersRound },
    ] },
    { titulo: 'Mis compras', enlaces: [
      { to: '/pedidos', label: 'Pedidos', icono: Truck },
      { to: '/conviene', label: '¿Te conviene?', icono: Scale },
    ] },
    { titulo: 'Crecer', enlaces: [{ to: '/predictivo', label: 'Plan Predictivo', icono: Sparkles }] },
    { titulo: 'Acompañamiento', enlaces: [
      { to: '/alertas', label: 'Alertas', icono: Bell },
      { to: '/ayuda', label: 'Ayuda', icono: LifeBuoy },
      { to: '/guia', label: 'Guía paso a paso', icono: GraduationCap },
    ] },
  ],
  supplier: [
    { titulo: null, enlaces: [{ to: '/proveedor', label: 'Inicio', icono: Home, fin: true }] },
    { titulo: 'Catálogo', enlaces: [
      { to: '/proveedor/publicar', label: 'Publicar productos', icono: PackagePlus },
      { to: '/proveedor/ofertas', label: 'Mis ofertas', icono: Boxes },
    ] },
    { titulo: 'Ventas', enlaces: [
      { to: '/proveedor/pedidos', label: 'Pedidos', icono: ClipboardList },
      { to: '/proveedor/saldo', label: 'Saldo y comisión', icono: BadgeDollarSign },
      { to: '/proveedor/manchas', label: 'Compra en mancha', icono: UsersRound },
    ] },
    { titulo: 'Crecer', enlaces: [
      { to: '/proveedor/predictivo', label: 'Plan Predictivo', icono: Sparkles },
      { to: '/proveedor/desempeno', label: 'Desempeño', icono: FileBarChart },
      { to: '/proveedor/condiciones', label: 'Condiciones de entrega', icono: Truck },
      { to: '/planes', label: 'Mi plan', icono: ShieldCheck },
    ] },
    { titulo: 'Acompañamiento', enlaces: [
      { to: '/alertas', label: 'Alertas', icono: Bell },
      { to: '/ayuda', label: 'Ayuda', icono: LifeBuoy },
      { to: '/guia', label: 'Guía paso a paso', icono: GraduationCap },
    ] },
  ],
  admin: [
    { titulo: null, enlaces: [
      { to: '/gestion', label: 'Sala de mando', icono: LayoutDashboard, fin: true },
      { to: '/gestion/mi-rol', label: 'Mi rol', icono: Users },
    ] },
    { titulo: 'S1, operación', enlaces: [
      { to: '/gestion/proveedores', label: 'Proveedores', icono: Building2 },
      { to: '/gestion/catalogo', label: 'Catálogo y ofertas', icono: Boxes },
      { to: '/gestion/pedidos', label: 'Pedidos', icono: Truck },
      { to: '/gestion/reclamos', label: 'Reclamos y quejas', icono: MessageSquareWarning },
      { to: '/gestion/atencion', label: 'Atención', icono: HeartHandshake },
      { to: '/gestion/campanas', label: 'Campañas', icono: Megaphone },
      { to: '/gestion/manchas', label: 'Compra en mancha', icono: UsersRound },
    ] },
    { titulo: 'S2, coordinación', enlaces: [{ to: '/gestion/coordinacion', label: 'Oscilaciones y reunión', icono: Waypoints }] },
    { titulo: 'S3, control y recursos', enlaces: [
      { to: '/gestion/indicadores', label: 'Indicadores', icono: Gauge },
      { to: '/gestion/recursos', label: 'Recursos', icono: SlidersHorizontal },
      { to: '/gestion/finanzas', label: 'Finanzas', icono: BadgeDollarSign },
    ] },
    { titulo: 'S3*, auditoría', enlaces: [{ to: '/gestion/sondeos', label: 'Sondeos', icono: ClipboardCheck }] },
    { titulo: 'S4, entorno y futuro', enlaces: [{ to: '/gestion/entorno', label: 'Entorno y propuestas', icono: Globe2 }] },
    { titulo: 'S5, identidad', enlaces: [
      { to: '/gestion/identidad', label: 'Identidad y políticas', icono: Compass },
      { to: '/gestion/algedonico', label: 'Señal algedónica', icono: Radio },
      { to: '/gestion/avisos', label: 'Avisos', icono: Megaphone },
    ] },
    { titulo: 'Más', enlaces: [
      { to: '/catalogo', label: 'Ver el marketplace', icono: Store },
      { to: '/alertas', label: 'Alertas', icono: Bell },
      { to: '/guia', label: 'Guía paso a paso', icono: BookOpenCheck },
    ] },
  ],
  guest: [
    { titulo: null, enlaces: [
      { to: '/catalogo', label: 'Catálogo', icono: Boxes },
      { to: '/planes', label: 'Planes', icono: ShieldCheck },
      { to: '/identidad', label: 'Cómo trabajamos', icono: Handshake },
      { to: '/guia', label: 'Guía', icono: GraduationCap },
    ] },
  ],
};

export const BARRA_MOVIL: Record<Role, Enlace[]> = {
  buyer: [
    { to: '/inicio', label: 'Inicio', icono: Home }, { to: '/catalogo', label: 'Catálogo', icono: Boxes },
    { to: '/carrito', label: 'Carrito', icono: ShoppingCart }, { to: '/pedidos', label: 'Pedidos', icono: Truck },
  ],
  supplier: [
    { to: '/proveedor', label: 'Inicio', icono: Home, fin: true }, { to: '/proveedor/pedidos', label: 'Pedidos', icono: ClipboardList },
    { to: '/proveedor/publicar', label: 'Publicar', icono: PackagePlus }, { to: '/proveedor/ofertas', label: 'Ofertas', icono: Boxes },
  ],
  admin: [
    { to: '/gestion', label: 'Mando', icono: LayoutDashboard, fin: true }, { to: '/gestion/mi-rol', label: 'Mi rol', icono: Users },
    { to: '/gestion/indicadores', label: 'Indicadores', icono: Activity }, { to: '/alertas', label: 'Alertas', icono: Bell },
  ],
};
