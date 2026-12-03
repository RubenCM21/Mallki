// Recorrido guiado: lleva de pantalla en pantalla explicando qué se hace en cada una.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import type { Role } from '../api';

export interface Paso { ruta: string; titulo: string; texto: string }

export const RECORRIDOS: Record<Role, Paso[]> = {
  buyer: [
    { ruta: '/inicio', titulo: 'Tu punto de partida', texto: 'Aquí ves lo urgente: entregas por verificar, pedidos en camino, precios que cambian y lo que te conviene comprar.' },
    { ruta: '/catalogo', titulo: 'Compara en un solo lugar', texto: 'Cada producto tiene su código SKU y sus ofertas ordenadas por costo total puesto en tu local. Entra a uno para ver la ficha de despacho.' },
    { ruta: '/catalogo/1', titulo: '¿Por qué aparece primero?', texto: 'Abre «¿Por qué aparece aquí?»: verás todas las razones a favor y en contra de cada oferta, sin letra chica.' },
    { ruta: '/carrito', titulo: 'Un carrito completo', texto: 'Se agrupa por proveedor con flete, pedido mínimo, fecha prevista y forma de pago antes de confirmar.' },
    { ruta: '/pedidos', titulo: 'Sigue y verifica', texto: 'Cuando llegue, cuenta los bultos y lee el vencimiento. Pagas solo lo que aceptaste, directo al proveedor.' },
    { ruta: '/conviene', titulo: '¿Te conviene cambiar?', texto: 'Escribe lo que pagas hoy. Si conviene quedarte con tu casero, te lo diremos.' },
    { ruta: '/mancha', titulo: 'Compra en mancha', texto: 'Junta tu compra con otras cocinas: los proveedores ofertan en sobre cerrado y nadie paga sobre su tope.' },
    { ruta: '/predictivo', titulo: 'Anticípate', texto: 'El Plan Predictivo cruza tus compras con señales del mercado nacional y mundial.' },
    { ruta: '/ayuda', titulo: 'Nunca solo', texto: 'Asistente o persona, por chat, WhatsApp o llamada. También quejas y sugerencias.' },
  ],
  supplier: [
    { ruta: '/proveedor', titulo: 'Tu tablero', texto: 'Lo que debes hacer hoy: pedidos por aceptar, precios por vencer, saldo y reclamos.' },
    { ruta: '/proveedor/publicar', titulo: 'Publica como tú lo llamas', texto: 'Escribe tus productos a tu manera: el sistema los reconoce y los une al SKU estándar. Luego agregas stock, lote, vencimiento y foto.' },
    { ruta: '/proveedor/ofertas', titulo: 'Mantén tus precios vigentes', texto: 'Si un precio no se confirma, sale del comparador. Puedes confirmar todos a la vez.' },
    { ruta: '/proveedor/pedidos', titulo: 'Atiende cada pedido', texto: 'Acepta, registra lote y vencimiento, despacha y responde reclamos.' },
    { ruta: '/proveedor/saldo', titulo: 'Comisión clara', texto: 'Siempre 2.5 % sobre lo entregado conforme, sin flete. Recargas el saldo y ves cada cargo.' },
    { ruta: '/proveedor/manchas', titulo: 'Compra en mancha', texto: 'Oferta en sobre cerrado para pedidos grandes juntos.' },
    { ruta: '/proveedor/predictivo', titulo: 'Plan Predictivo', texto: 'Demanda, posición de tus precios, huecos del mercado y riesgos que vienen.' },
    { ruta: '/proveedor/condiciones', titulo: 'Tus condiciones', texto: 'Flete, pedido mínimo, días de reparto y devoluciones. Todo se muestra al comprador.' },
  ],
  admin: [
    { ruta: '/gestion', titulo: 'Sala de mando', texto: 'El Modelo del Sistema Viable en vivo: qué hace cada sistema y cada fundador esta semana.' },
    { ruta: '/gestion/mi-rol', titulo: 'Tu rol', texto: 'Tus tareas, indicadores, sondeos y sensores, con botón directo a cada una.' },
    { ruta: '/gestion/proveedores', titulo: 'S1 · Curaduría', texto: 'Aprobar con cinco verificaciones, suspender o reactivar con motivo escrito.' },
    { ruta: '/gestion/coordinacion', titulo: 'S2 · Sin oscilaciones', texto: 'Los ocho mecanismos, las oscilaciones registradas y la reunión semanal.' },
    { ruta: '/gestion/indicadores', titulo: 'S3 · Indicadores', texto: 'Meta, alerta, acción o amenaza; intervenciones y recursos por unidad.' },
    { ruta: '/gestion/sondeos', titulo: 'S3* · Auditoría', texto: 'Nadie audita lo que opera: cada fundador ejecuta solo sus sondeos.' },
    { ruta: '/gestion/entorno', titulo: 'S4 · El futuro', texto: 'Señales por dimensión, propuestas, protocolos y fuentes de mercado.' },
    { ruta: '/gestion/identidad', titulo: 'S5 · Identidad', texto: 'Propósito, políticas, votaciones y señales que llegan directo a los fundadores.' },
  ],
};

const CLAVE = 'mallki-recorrido';
const leer = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE) || 'null') as { rol: Role; i: number } | null; } catch { return null; } };
const guardar = (v: { rol: Role; i: number } | null) => { try { if (v) sessionStorage.setItem(CLAVE, JSON.stringify(v)); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };

export const iniciarRecorrido = (rol: Role) => window.dispatchEvent(new CustomEvent('mallki:recorrido', { detail: rol }));

export function Tour({ rol }: { rol: Role | null }) {
  const [estado, setEstado] = useState(leer);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    const f = (e: Event) => {
      const r = (e as CustomEvent<Role>).detail;
      const v = { rol: r, i: 0 };
      guardar(v);
      setEstado(v);
      navigate(RECORRIDOS[r][0].ruta);
    };
    window.addEventListener('mallki:recorrido', f);
    return () => window.removeEventListener('mallki:recorrido', f);
  }, [navigate]);
  if (!estado || estado.rol !== rol) return null;
  const pasos = RECORRIDOS[estado.rol];
  const paso = pasos[estado.i];
  const ir = (i: number) => { const v = { ...estado, i }; guardar(v); setEstado(v); navigate(pasos[i].ruta); };
  const salir = () => { guardar(null); setEstado(null); };
  const aqui = location.pathname === paso.ruta;
  return <aside aria-label="Recorrido guiado" className="no-imprimir fixed inset-x-3 bottom-[138px] z-[45] mx-auto max-w-md animate-entra rounded-tarjeta bg-mallki-950 p-4 text-blanco shadow-flotante lg:bottom-5 lg:left-[268px] lg:right-auto lg:mx-0">
    <div className="flex items-start justify-between gap-3">
      <p className="text-[12px] text-mallki-200">Paso {estado.i + 1} de {pasos.length}</p>
      <button type="button" onClick={salir} className="-mr-1 -mt-1 rounded p-1 text-blanco/70 hover:text-blanco" aria-label="Salir del recorrido"><X size={17} /></button>
    </div>
    <p className="font-titulo text-[16px] font-semibold">{paso.titulo}</p>
    <p className="mt-1 text-[13px] text-mallki-100">{paso.texto}</p>
    <div className="mt-2 flex h-1 gap-1" aria-hidden>{pasos.map((p, i) => <span key={p.ruta + i} className={i <= estado.i ? 'flex-1 rounded bg-maiz-300' : 'flex-1 rounded bg-blanco/15'} />)}</div>
    <div className="mt-3 flex items-center justify-between gap-2">
      <button type="button" className="btn btn-chico text-blanco/80 hover:bg-blanco/10" disabled={estado.i === 0} onClick={() => ir(estado.i - 1)}>Anterior</button>
      {!aqui && <button type="button" className="btn btn-chico bg-blanco/10 text-blanco" onClick={() => navigate(paso.ruta)}>Volver a este paso</button>}
      {estado.i < pasos.length - 1
        ? <button type="button" className="btn-maiz btn-chico" onClick={() => ir(estado.i + 1)}>Siguiente</button>
        : <button type="button" className="btn-maiz btn-chico" onClick={salir}>Terminar</button>}
    </div>
  </aside>;
}
