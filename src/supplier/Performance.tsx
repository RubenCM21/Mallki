// Desempeño: calidad y puntualidad, opiniones, interés de las cocinas, capacidad y Mi mercado (Predictivo).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Lock, MessageSquare } from 'lucide-react';
import { api } from '../api';
import type { Insights, PublicSupplierData, SupplierCatalogData, Visibility } from '../types';
import { useAction, useLoad, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Estrellas, Field, Meter, PageHeader, Seccion, Stat } from '../ui/kit';
import { BarList } from '../ui/charts';
import { fecha, faltan, fechaHora, soles } from '../ui/format';

export default function PerformancePage() {
  useTitulo('Desempeño');
  const catalog = useLoad<SupplierCatalogData>('/supplier/catalog');
  const publico = useLoad<PublicSupplierData>(catalog.data ? `/suppliers/${encodeURIComponent(catalog.data.supplier.id)}` : null);
  const visibility = useLoad<Visibility>('/supplier/visibility');
  const insights = useLoad<Insights>('/supplier/insights');
  const [capacidad, setCapacidad] = useState<string | null>(null);
  const { busy, run } = useAction();
  if (!catalog.data) return <Cargando error={catalog.error} />;
  const st = publico.data?.stats;
  const cap = capacidad ?? String(catalog.data.supplier.weekly_capacity ?? '');
  const guardar = () => void run(async () => {
    await api('/supplier/capacity', { capacity: cap === '' ? null : Number(cap) });
    catalog.recargar();
  }, 'Capacidad guardada.');

  return <div>
    <PageHeader titulo="Desempeño" bajada="Lo que ven las cocinas antes de elegirte y lo que Mallki revisa para la curaduría." />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Entregas en 6 meses" valor={st?.received ?? '—'} />
      <Stat label="Conformes" valor={st?.conform_pct === null || !st ? '—' : `${st.conform_pct} %`} tono={st && st.conform_pct !== null && st.conform_pct < 90 ? 'ambar' : 'verde'} nota="Meta: 95 %" />
      <Stat label="A tiempo" valor={st?.on_time_pct === null || !st ? '—' : `${st.on_time_pct} %`} tono={st && st.on_time_pct !== null && st.on_time_pct < 90 ? 'ambar' : 'verde'} nota="Meta: 95 %" />
      <Stat label="Reclamos en 90 días" valor={st?.claims90 ?? '—'} nota={st?.open_claims ? `${st.open_claims} abiertos` : 'Ninguno abierto'} tono={st?.open_claims ? 'rojo' : undefined} />
    </div>

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card>
        <div className="flex items-center justify-between gap-2"><h2>Calificación</h2>{st?.average !== null && st?.average !== undefined && <span className="flex items-center gap-2"><Estrellas value={st.average} size={17} /><span className="precio text-[20px]">{st.average.toFixed(1)}</span></span>}</div>
        <p className="mt-1 text-[13px] text-piedra">Con menos de 3.5 en 30 días tu cuenta pasa a revisión; tres fallas graves suspenden.</p>
        <ul className="mt-3 divide-y divide-linea">{(publico.data?.ratings ?? []).slice(0, 5).map((r, i) => <li key={i} className="py-2">
          <div className="flex justify-between gap-2"><Estrellas value={r.score} /><span className="text-[12px] text-piedra">{fecha(r.created_at)}</span></div>
          {r.comment && <p className="mt-1 text-[13.5px]">{r.comment}</p>}
        </li>)}{publico.data && !publico.data.ratings?.length && <li className="py-2 text-piedra">Aún no hay opiniones.</li>}</ul>
      </Card>

      <Card>
        <h2 className="flex items-center gap-2"><Eye size={18} className="text-mallki-600" aria-hidden />Interés de las cocinas</h2>
        <p className="text-[13px] text-piedra">Últimos 30 días.</p>
        <p className="mt-2"><span className="precio text-[30px]">{visibility.data?.visits ?? '—'}</span> <span className="text-piedra">visitas a tu ficha</span></p>
        <h3 className="mt-3 flex items-center gap-2"><MessageSquare size={16} aria-hidden />Consultas recibidas</h3>
        <ul className="mt-1 divide-y divide-linea">{visibility.data?.contacts.map((c) => <li key={c.id} className="py-2">
          <p className="text-[13.5px]">{c.message}</p><p className="text-[12px] text-piedra">{c.business}, {fechaHora(c.created_at)}</p>
        </li>)}{visibility.data && !visibility.data.contacts.length && <li className="py-2 text-piedra">Sin consultas todavía.</li>}</ul>
      </Card>
    </div>

    <Seccion titulo="Capacidad semanal" nota="Las alertas de demanda reparten sugerencias según lo que cada proveedor puede atender (mecanismo M6).">
      <Card className="flex flex-wrap items-end gap-3">
        <Field label="Pedidos que puedes atender por semana" className="w-64"><input className="control" inputMode="numeric" value={cap} onChange={(e) => setCapacidad(e.target.value.replace(/\D/g, ''))} /></Field>
        <button type="button" className="btn-primario" disabled={busy} onClick={guardar}>Guardar</button>
      </Card>
    </Seccion>

    <Seccion titulo="Mi mercado" nota="Parte del Plan Predictivo.">
      {insights.data ? <MiMercado data={insights.data} /> : <Card className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-maiz-100 text-maiz-800"><Lock size={20} aria-hidden /></span>
        <p className="min-w-0 flex-1">{insights.error ?? 'Cargando…'}</p>
        <Link to="/planes" className="btn-maiz">Ver planes</Link>
      </Card>}
    </Seccion>
  </div>;
}

function MiMercado({ data }: { data: Insights }) {
  return <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
    <Card className="!p-0 overflow-x-auto">
      <table className="tabla min-w-[480px]">
        <thead><tr><th>Producto</th><th className="text-right">Tu precio</th><th className="text-right">Menor</th><th className="text-right">Promedio</th><th>Puesto</th><th>Vence</th></tr></thead>
        <tbody>{data.positions.map((p) => <tr key={p.id}>
          <td className="font-medium">{p.product}</td>
          <td className="cifra text-right font-semibold">{soles(p.price)}</td>
          <td className="cifra text-right">{soles(p.lowest)}</td>
          <td className="cifra text-right">{soles(p.average)}</td>
          <td>{p.rank ? <Badge tono={p.rank === 1 ? 'verde' : 'gris'}>{p.rank}°</Badge> : <Badge tono="rojo">Fuera</Badge>}</td>
          <td className="text-[13px] text-piedra">{p.expires > data.now ? `En ${faltan(p.expires, data.now)}` : 'Vencido'}</td>
        </tr>)}</tbody>
      </table>
    </Card>
    <Card>
      <h3 className="mb-2">Demanda de tu categoría (30 días)</h3>
      <BarList formato={(v) => soles(v)} filas={data.demand.slice(0, 8).map((d) => ({ id: String(d.id), nombre: d.name, valor: d.sales, nota: `${d.units} un.` }))} />
      <div className="mt-3"><p className="flex justify-between text-[13px]"><span>Cocinas que te volvieron a comprar</span><span className="cifra font-semibold">{data.repeat}</span></p><Meter value={data.repeat} max={Math.max(10, data.repeat)} label="Cocinas recurrentes" /></div>
    </Card>
  </div>;
}
