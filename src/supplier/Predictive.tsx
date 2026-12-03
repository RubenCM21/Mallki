// Predictivo para proveedores: demanda, posición frente a otros, huecos del mercado y rondas abiertas.
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import type { Plan, SupplierPredictive } from '../types';
import { Predictivo } from '../common/Predictive';
import { Sparkline } from '../ui/charts';
import { Badge, Card, Cargando, PageHeader, Seccion } from '../ui/kit';
import { useLoad, useTitulo } from '../ui/hooks';
import { faltan, plural, soles } from '../ui/format';
import { ProductImage } from '../ui/ProductArt';

export default function SupplierPredictivePage() {
  useTitulo('Plan Predictivo');
  const { data, error } = useLoad<SupplierPredictive>('/supplier/predictive');
  return <div>
    <PageHeader titulo="Plan Predictivo" bajada="Qué te van a pedir, cómo te ven las cocinas, qué viene en el mercado y qué conviene hacer esta semana." />
    {!data ? <Cargando error={error} filas={4} /> : data.locked ? <Bloqueado /> : <Predictivo data={data} etiquetaNegocio="Mi demanda" negocio={<Demanda data={data} />} />}
  </div>;
}

function Bloqueado() {
  const planes = useLoad<Plan[]>('/plans');
  const plan = planes.data?.find((p) => p.id === 'analitico');
  return <Card className="mx-auto max-w-2xl text-center">
    <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-maiz-100 text-maiz-800"><Lock size={24} aria-hidden /></div>
    <h2>Activa el Plan Predictivo</h2>
    <p className="mx-auto mt-1 max-w-md text-piedra">Es un estudio continuo de tu negocio, tus productos y el entorno del Perú y del mundo, con acciones concretas para anticiparte.</p>
    {plan && <>
      <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-[13.5px]">{plan.features.map((f) => <li key={f} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-mallki-500" aria-hidden />{f}</li>)}</ul>
      <p className="precio mt-4 text-[30px]">{soles(plan.monthly_price)} <span className="text-[14px] font-normal text-piedra">al mes</span></p>
    </>}
    <Link to="/planes" className="btn-primario mt-3">Ver planes y activar</Link>
    <p className="mt-3 text-[12px] text-piedra">El plan no cambia tu posición en el comparador: nadie paga por aparecer primero.</p>
  </Card>;
}

function Demanda({ data }: { data: SupplierPredictive }) {
  return <div>
    <Card className="!p-0">
      <div className="px-4 pt-4 sm:px-5"><h2>Demanda de tu categoría</h2><p className="text-[13px] text-piedra">Unidades pedidas por todas las cocinas, sin identificar a ninguna.</p></div>
      <div className="overflow-x-auto">
        <table className="tabla mt-2 min-w-[620px]">
          <thead><tr><th>Producto</th><th>Últimos 3 meses</th><th className="text-right">Próximo mes</th><th>Tendencia</th><th className="text-right">Ventas</th><th className="text-right">Cocinas</th></tr></thead>
          <tbody>{data.demand.map((d) => <tr key={d.id}>
            <td><span className="flex items-center gap-2 font-medium"><ProductImage product={d.id} size={34} />{d.name}{!d.mine && <Badge tono="maiz">No lo vendes</Badge>}</span></td>
            <td><span className="flex items-center gap-2"><Sparkline valores={d.months} ancho={64} label={`Unidades por mes de ${d.name}`} /><span className="cifra text-[12.5px] text-piedra">{d.months.join(', ')}</span></span></td>
            <td className="cifra text-right font-semibold">{d.next_month}</td>
            <td><Badge tono={d.trend === 'sube' ? 'verde' : d.trend === 'baja' ? 'rojo' : 'gris'}>{d.trend === 'sube' ? 'Sube' : d.trend === 'baja' ? 'Baja' : 'Estable'}</Badge></td>
            <td className="cifra text-right">{soles(d.sales)}</td>
            <td className="cifra text-right">{d.buyers}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </Card>

    <Seccion titulo="Cómo se ven tus ofertas" nota="Posición para un pedido de 2 unidades, con flete incluido. El orden depende solo de precio, flete y plazo.">
      <div className="grid gap-3 lg:grid-cols-2">
        {data.positions.map((p) => <Card key={p.id} className="!p-4">
          <div className="flex items-start gap-3">
            <ProductImage product={p.product_id} size={46} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.product}</p>
              <p className="text-[12.5px] text-piedra">Tu precio {soles(p.price)}. Con flete, 2 unidades: {soles(p.total2)}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {!p.visible ? <Badge tono="rojo">Fuera del comparador</Badge> : <Badge tono={p.rank === 1 ? 'verde' : 'gris'}>Puesto {p.rank} de {p.rivals}</Badge>}
                {!!p.gap && p.gap > 0 && <Badge tono="ambar">{soles(p.gap)} sobre el primero</Badge>}
                {p.forecast?.change4w !== null && p.forecast?.change4w !== undefined && Math.abs(p.forecast.change4w) >= 1 && <Badge tono="azul">Mercado: {p.forecast.change4w > 0 ? '+' : ''}{p.forecast.change4w} % en 4 sem.</Badge>}
              </div>
            </div>
            <Link to="/proveedor/ofertas" className="btn-secundario btn-chico">Editar</Link>
          </div>
        </Card>)}
        {!data.positions.length && <p className="text-piedra">Todavía no publicas ofertas.</p>}
      </div>
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo="Huecos del mercado" nota="Productos de tu categoría con poca oferta.">
        <Card>{!data.gaps.length ? <p className="text-piedra">Todos los productos de tu categoría tienen varias ofertas.</p> : <ul className="divide-y divide-linea">
          {data.gaps.map((g) => <li key={g.id} className="flex items-center gap-3 py-2">
            <ProductImage product={g.id} size={36} />
            <span className="min-w-0 flex-1 font-medium">{g.name}</span>
            <Badge tono="maiz">{plural(g.offers, 'oferta')}</Badge>
            <Link to="/proveedor/publicar" className="btn-suave btn-chico">Publicar</Link>
          </li>)}
        </ul>}</Card>
      </Seccion>
      <Seccion titulo="Compras en mancha abiertas">
        <Card>{!data.manchas.length ? <p className="text-piedra">No hay rondas esperando ofertas.</p> : <ul className="divide-y divide-linea">
          {data.manchas.map((m) => <li key={m.id} className="flex items-center gap-3 py-2">
            <ProductImage product={m.product_id} size={36} />
            <span className="min-w-0 flex-1"><span className="block font-medium">{m.name}</span><span className="block text-[12.5px] text-piedra">{plural(m.units, 'unidad', 'unidades')} reunidas. Cierra en {faltan(m.bids_close, data.generated_at)}</span></span>
            <Link to="/proveedor/manchas" className="btn-suave btn-chico">Ofertar</Link>
          </li>)}
        </ul>}</Card>
      </Seccion>
    </div>
  </div>;
}
