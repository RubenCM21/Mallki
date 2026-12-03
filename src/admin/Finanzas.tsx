// Servicios compartidos (F4): comisión única del 2.5 %, saldos prepago, suscripciones y movimientos.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { Finanzas } from './types';
import { useTitulo } from '../ui/hooks';
import { Badge, Cargando, Nota, Seccion, Stat, Mas } from '../ui/kit';
import { aCentimos, fechaHora, soles } from '../ui/format';
import { Cabecera, ModalMotivo, useFundador, useGestion, ESTADOS } from './comun';

const TIPO = { recarga: ['Recarga', 'verde'], cargo: ['Comisión 2.5 %', 'mallki'], devolucion: ['Devolución', 'ambar'], ajuste: ['Ajuste', 'azul'] } as const;

export default function PantallaFinanzas() {
  useTitulo('Finanzas');
  const datos = useGestion<Finanzas>('/admin/finance');
  const yo = useFundador();
  const [ajustar, setAjustar] = useState<Finanzas['suppliers'][number] | null>(null);
  const [limite, setLimite] = useState(15);
  if (!datos.data) return <Cargando error={datos.error} />;
  const d = datos.data;
  const agotados = d.suppliers.filter((s) => s.status === 'activo' && s.balance <= 0);

  return <div>
    <Cabecera sistema="S3" titulo="Finanzas" fundadores={[4]} bajada="Mallki cobra una sola comisión, 2.5 % a cada venta entregada y pagada. El comprador no paga nada." />

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Comisión del mes" valor={soles(d.totals.commission)} nota="Neta de devoluciones" />
      <Stat label="Suscripciones del mes" valor={soles(d.subscriptions)} nota="Plan Predictivo" />
      <Stat label="Compras cerradas del mes" valor={soles(d.totals.gmv)} nota="Entregadas y pagadas" />
      <Stat label="Recargas del mes" valor={soles(d.totals.recharges)} nota="Saldo adelantado" />
    </div>

    {agotados.length > 0 && <Nota tono="ambar" className="mt-3" titulo={`${agotados.length} ${agotados.length === 1 ? 'proveedor sin saldo' : 'proveedores sin saldo'}`}>
      {agotados.map((s) => s.name).join(', ')}. Sus ofertas no entran a rondas nuevas hasta recargar.
    </Nota>}

    <Seccion titulo="Saldos de los proveedores" nota="El saldo es prepago: de ahí se descuenta la comisión. Mallki no guarda el dinero de las ventas.">
      <div className="tarjeta overflow-x-auto"><table className="tabla min-w-[620px]">
        <thead><tr><th>Proveedor</th><th>Plan</th><th className="!text-right">Saldo</th><th className="!text-right">Comisión acumulada</th><th className="!text-right">Recargas</th><th><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>{d.suppliers.map((s) => <tr key={s.id}>
          <td><Link to={`/proveedores/${s.id}`} className="font-semibold text-mallki-700 hover:underline">{s.name}</Link>{s.status !== 'activo' && <Badge className="ml-2" tono="ambar">{ESTADOS[s.status]?.[0] ?? s.status}</Badge>}</td>
          <td>{s.plan_id === 'analitico' ? <Badge tono="maiz">Predictivo</Badge> : <Badge>Gratis</Badge>}</td>
          <td className={`cifra whitespace-nowrap text-right font-semibold ${s.balance <= 0 ? 'text-rojo' : ''}`}>{soles(s.balance)}</td>
          <td className="cifra whitespace-nowrap text-right">{soles(s.commission)}</td>
          <td className="cifra whitespace-nowrap text-right">{soles(s.recharges)}</td>
          <td className="text-right">{yo === 4 && <button type="button" className="btn-suave btn-chico" onClick={() => setAjustar(s)}>Ajustar</button>}</td>
        </tr>)}</tbody>
      </table></div>
      {yo !== 4 && <p className="mt-2 text-[12.5px] text-piedra">Los ajustes de saldo los hace el Fundador 4.</p>}
    </Seccion>

    <Seccion titulo="Últimos movimientos">
      <div className="tarjeta overflow-x-auto"><table className="tabla compacta min-w-[620px]">
        <thead><tr><th>Cuándo</th><th>Proveedor</th><th>Tipo</th><th>Detalle</th><th className="!text-right">Monto</th></tr></thead>
        <tbody>{d.ledger.slice(0, limite).map((l) => <tr key={l.id}>
          <td className="whitespace-nowrap">{fechaHora(l.at)}</td><td className="whitespace-nowrap">{l.supplier}</td>
          <td><Badge tono={TIPO[l.kind as keyof typeof TIPO]?.[1] ?? 'gris'}>{TIPO[l.kind as keyof typeof TIPO]?.[0] ?? l.kind}</Badge></td>
          <td className="min-w-[200px] text-piedra">{l.note}{l.order_id ? ` (pedido ${String(l.order_id).padStart(4, '0')})` : ''}</td>
          <td className={`cifra whitespace-nowrap text-right font-semibold ${l.amount < 0 ? '' : 'text-verde'}`}>{l.amount > 0 ? '+' : ''}{soles(l.amount)}</td>
        </tr>)}</tbody>
      </table></div>
      <Mas quedan={d.ledger.length - limite} onClick={() => setLimite(limite + 30)} />
    </Seccion>

    <ModalMotivo open={!!ajustar} onClose={() => setAjustar(null)} titulo={`Ajustar saldo de ${ajustar?.name ?? ''}`} descripcion={`Saldo actual: ${soles(ajustar?.balance)}. Usa un monto negativo para descontar. Máximo S/ 1 000 por ajuste.`} boton="Aplicar ajuste" ok="Saldo ajustado."
      campos={[{ name: 'monto', label: 'Monto en soles', type: 'number' }]}
      onConfirm={async (note, extra) => {
        const crudo = extra.monto.trim();
        const valor = aCentimos(crudo.replace(/^-/, ''));
        if (valor === null || valor === 0) throw new Error('Escribe un monto válido, por ejemplo 25 o -10.50.');
        await api(`/admin/suppliers/${ajustar!.id}/balance`, { amount: crudo.startsWith('-') ? -valor : valor, note });
        datos.hecho();
      }} />
  </div>;
}
