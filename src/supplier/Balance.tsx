// Saldo de comisión: recargas, cargos por pedido y la regla única de 2.5 %.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { api } from '../api';
import type { Balance } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Modal, Nota, PageHeader, Seccion, cx } from '../ui/kit';
import { aCentimos, fechaHora, numero, soles } from '../ui/format';
import { COMISION_PB } from '../shared/reglas.ts';
import { aplicarPuntosBasicos } from '../shared/dinero.ts';

const TIPOS: Record<string, { texto: string; tono: 'verde' | 'ambar' | 'azul' | 'gris' }> = {
  recarga: { texto: 'Recarga', tono: 'verde' }, cargo: { texto: 'Comisión', tono: 'gris' }, devolucion: { texto: 'Devolución', tono: 'azul' }, ajuste: { texto: 'Ajuste', tono: 'ambar' },
};

export default function BalancePage() {
  useTitulo('Saldo y comisión');
  const { data, error, recargar } = useLoad<Balance>('/supplier/balance');
  const [abrir, setAbrir] = useState(false);
  const [monto, setMonto] = useState('100');
  const [medio, setMedio] = useState('Yape');
  const [venta, setVenta] = useState('1000');
  const { busy, run } = useAction();
  if (!data) return <Cargando error={error} />;
  const centimos = aCentimos(monto);
  const cargos30 = data.rows.filter((r) => r.kind === 'cargo' && r.at > Date.now() / 1000 - 30 * 86400).reduce((s, r) => s - r.amount, 0);
  const ejemplo = aCentimos(venta) ?? 0;
  const recargarSaldo = () => centimos && void run(async () => {
    await api('/supplier/balance/recharge', { amount: centimos, method: medio });
    setAbrir(false); recargar();
  }, 'Recarga registrada (simulada).');

  return <div>
    <PageHeader titulo="Saldo y comisión" bajada="Mallki cobra una comisión única de 2.5 % sobre los productos que entregas conformes. El flete no paga comisión." />
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <section className="rounded-[18px] bg-mallki-900 p-6 text-blanco">
        <p className="flex items-center gap-2 text-mallki-200"><Wallet size={18} aria-hidden />Saldo disponible</p>
        <p className="precio mt-1 text-[40px] leading-tight">{soles(data.balance)}</p>
        <p className="text-[13px] text-mallki-100">Comisiones de los últimos 30 días: {soles(cargos30)}</p>
        <button type="button" className="btn-maiz mt-4" onClick={() => setAbrir(true)}>Recargar saldo</button>
      </section>
      <Card>
        <h2 className="mb-2">Calcula tu comisión</h2>
        <Field label="Productos entregados conformes (S/)"><input className="control" inputMode="decimal" value={venta} onChange={(e) => setVenta(e.target.value)} /></Field>
        <p className="mt-3">Comisión: <strong className="precio text-[22px]">{soles(aplicarPuntosBasicos(ejemplo, COMISION_PB))}</strong></p>
        <p className="mt-1 text-[13px] text-piedra">Se descuenta cuando la cocina verifica la entrega (o a las 48 horas). Si reclama y se devuelve el dinero, la comisión de esa parte vuelve a tu saldo.</p>
      </Card>
    </div>
    {data.balance < data.minimum && <Nota tono="ambar" className="mt-4" titulo="Saldo bajo">Sin saldo positivo no puedes participar en compras en mancha nuevas.</Nota>}

    <Seccion titulo="Movimientos">
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[560px]">
          <thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th className="text-right">Monto</th></tr></thead>
          <tbody>
            {!data.rows.length && <tr><td colSpan={4} className="text-piedra">Todavía no hay movimientos.</td></tr>}
            {data.rows.map((r) => <tr key={r.id}>
              <td className="whitespace-nowrap text-[13px]">{fechaHora(r.at)}</td>
              <td><Badge tono={TIPOS[r.kind]?.tono ?? 'gris'}>{TIPOS[r.kind]?.texto ?? r.kind}</Badge></td>
              <td className="text-[13px]">{r.note}{r.order_id ? <> <Link to="/proveedor/pedidos" className="enlace">Pedido {numero(r.order_id)}</Link></> : null}</td>
              <td className={cx('cifra text-right font-semibold', r.amount > 0 ? 'text-verde' : '')}>{r.amount > 0 ? '+' : '−'}{soles(Math.abs(r.amount))}</td>
            </tr>)}
          </tbody>
        </table>
      </Card>
    </Seccion>

    <Modal open={abrir} onClose={() => setAbrir(false)} titulo="Recargar saldo de comisión"
      pie={<><button type="button" className="btn-texto" onClick={() => setAbrir(false)}>Cancelar</button><button type="button" className="btn-primario" disabled={busy || !centimos || centimos < data.minimum} onClick={recargarSaldo}>Registrar recarga</button></>}>
      <div className="mb-3 flex flex-wrap gap-1.5">{['50', '100', '200', '500'].map((v) => <button key={v} type="button" aria-pressed={monto === v} onClick={() => setMonto(v)}
        className={cx('min-h-[38px] rounded-full border px-4 font-semibold', monto === v ? 'border-mallki-600 bg-mallki-600 text-blanco' : 'border-linea')}>S/ {v}</button>)}</div>
      <Field label="Monto (S/)" hint={`Mínimo ${soles(data.minimum)}`}><input className="control" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} /></Field>
      <Field label="Medio" className="mt-3"><select className="control" value={medio} onChange={(e) => setMedio(e.target.value)}><option>Yape</option><option>Plin</option><option>Transferencia</option></select></Field>
      <p className="mt-3 text-[12.5px] text-piedra">Prototipo: la recarga es simulada, no se mueve dinero.</p>
    </Modal>
  </div>;
}
