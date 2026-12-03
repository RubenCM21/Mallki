// El trabajo de cada fundador en cada sistema del MSV, con sus tareas, indicadores y sondeos de hoy.
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CircleCheck } from 'lucide-react';
import type { Mando, Marcador } from './types';
import { useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Seccion, cx } from '../ui/kit';
import { hace } from '../ui/format';
import { DIMENSIONES, FUNDADORES, SONDEOS } from '../shared/gobierno.ts';
import { Avatar, Sistema, SISTEMAS, ZonaBadge, useFundador, useGestion } from './comun';

interface Trabajo { texto: string; ir: [string, string][] }

/** Qué hace cada fundador en cada sistema. Coincide con los permisos reales de la plataforma. */
export const TRABAJO: Record<number, Record<string, Trabajo>> = {
  1: {
    S1: { texto: 'Opera la Unidad 1: incorpora y acompaña a las cocinas, conduce cada reclamo (48 h), responde quejas y dirige campañas de compradores.', ir: [['/gestion/reclamos', 'Reclamos'], ['/gestion/atencion', 'Atención'], ['/gestion/campanas', 'Campañas']] },
    S2: { texto: 'Asiste a la reunión semanal de unidades, la registra y resuelve en el S2 los choques con U2 y U3.', ir: [['/gestion/coordinacion', 'Oscilaciones y reunión']] },
    S3: { texto: 'Rinde cuentas de activación, recompra, pérdida de cocinas y reclamos; negocia recursos con compromisos medibles (C4).', ir: [['/gestion/indicadores', 'Mis indicadores'], ['/gestion/recursos', 'Recursos']] },
    'S3*': { texto: 'Ejecuta el sondeo 1: compra como un comprador y compara precio mostrado, cobrado, vigencia y plazo.', ir: [['/gestion/sondeos', 'Sondeo 1']] },
    S4: { texto: 'Sensor D4: adopción, gremios y asociaciones. Avisa cuando un gremio quiere entrar en bloque.', ir: [['/gestion/entorno', 'Matriz del S4']] },
    S5: { texto: 'Vota propuestas y protocolos; cuida que el comprador no pague y que siempre haya una vía asistida (PI4).', ir: [['/gestion/identidad', 'Identidad']] },
  },
  2: {
    S1: { texto: 'Opera la Unidad 2: cura proveedores con cinco verificaciones, aprueba o suspende, sigue entregas y dirige la compra en mancha.', ir: [['/gestion/proveedores', 'Proveedores'], ['/gestion/manchas', 'Compra en mancha'], ['/gestion/pedidos', 'Pedidos']] },
    S2: { texto: 'Asiste a la reunión semanal y cuida los amortiguadores de oferta: semáforo, curaduría, vigencia y capacidad.', ir: [['/gestion/coordinacion', 'Oscilaciones y reunión']] },
    S3: { texto: 'Rinde cuentas de proveedores activos, cobertura, entregas a tiempo y productos rechazados.', ir: [['/gestion/indicadores', 'Mis indicadores']] },
    'S3*': { texto: 'Ejecuta el sondeo 2: recalcula el orden del comparador por fuera. No audita lo que él opera.', ir: [['/gestion/sondeos', 'Sondeo 2']] },
    S4: { texto: 'Sensor D2: concentración de proveedores y entrada o salida de oferta.', ir: [['/gestion/entorno', 'Matriz del S4']] },
    S5: { texto: 'Vota propuestas y protocolos; defiende que no se venda posición ni trato preferente.', ir: [['/gestion/identidad', 'Identidad']] },
  },
  3: {
    S1: { texto: 'Opera la Unidad 3: catálogo estándar, homologación, comparador con criterios públicos, pronósticos y Plan Predictivo.', ir: [['/gestion/catalogo', 'Catálogo y homologación'], ['/gestion/entorno', 'Mercado y pronósticos']] },
    S2: { texto: 'Asiste a la reunión semanal; anuncia con 72 horas cualquier cambio del orden (M4).', ir: [['/gestion/coordinacion', 'Oscilaciones y reunión'], ['/gestion/catalogo?tab=criterios', 'Anunciar un cambio']] },
    S3: { texto: 'Rinde cuentas de frescura de precios, utilidad de alertas, discrepancias y acierto del pronóstico.', ir: [['/gestion/indicadores', 'Mis indicadores']] },
    'S3*': { texto: 'Ejecuta el sondeo 5: revisa que lo recibido tenga lote y vencimiento válidos y coincida con lo declarado.', ir: [['/gestion/sondeos', 'Sondeo 5']] },
    S4: { texto: 'Titular del S4: publica señales del mercado, registra la matriz (D3, D5, D6), aporta evidencia a las propuestas y declara el fin de los protocolos.', ir: [['/gestion/entorno', 'Entorno y propuestas']] },
    S5: { texto: 'Vota, y se recusa en P3 y P5 porque tratan de su propia unidad.', ir: [['/gestion/identidad', 'Identidad']] },
  },
  4: {
    S1: { texto: 'Servicios compartidos para las tres unidades: comisión 2.5 %, saldos, suscripciones, plataforma y cumplimiento.', ir: [['/gestion/finanzas', 'Finanzas'], ['/gestion/pedidos', 'Pedidos']] },
    S2: { texto: 'Sostiene la fuente única de precios (M5) y la retención de pago en reclamos (M8).', ir: [['/gestion/coordinacion', 'Mecanismos']] },
    S3: { texto: 'Entrega los datos de ingresos y recibe los recursos de plataforma que se acuerden.', ir: [['/gestion/finanzas', 'Finanzas'], ['/gestion/recursos', 'Recursos']] },
    'S3*': { texto: 'Ejecuta el sondeo 3 (incorporación asistida) y el 7 (primera respuesta en 4 horas).', ir: [['/gestion/sondeos', 'Sondeos 3 y 7']] },
    S4: { texto: 'Sensor D5 y D6: tecnología y regulación, incluida la protección de datos.', ir: [['/gestion/entorno', 'Matriz del S4'], ['/gestion/algedonico', 'Reportar fuga de datos']] },
    S5: { texto: 'Vota y custodia la confidencialidad de los datos (PI3).', ir: [['/gestion/identidad', 'Identidad']] },
  },
  5: {
    S1: { texto: 'No opera ninguna unidad: así puede mirarlas a todas sin ser juez y parte.', ir: [['/gestion', 'Sala de mando']] },
    S2: { texto: 'Cierra las oscilaciones que las unidades no pudieron resolver entre ellas.', ir: [['/gestion/coordinacion', 'Oscilaciones']] },
    S3: { texto: 'Titular del S3: vigila los 15 indicadores, reparte los recursos RA1 a RA4, e interviene solo por excepción (C3).', ir: [['/gestion/indicadores', 'Indicadores'], ['/gestion/recursos', 'Recursos e intervenciones']] },
    'S3*': { texto: 'Ejecuta el sondeo 4 (conciliación de pagos) y el 6 (mancha sellada).', ir: [['/gestion/sondeos', 'Sondeos 4 y 6']] },
    S4: { texto: 'Equilibra lo urgente de hoy con lo que el S4 propone para mañana (homeostato).', ir: [['/gestion/entorno', 'Propuestas']] },
    S5: { texto: 'Vota y atiende las excepciones, como un reclamo mayor a S/ 550.', ir: [['/gestion/identidad', 'Identidad'], ['/gestion/algedonico', 'Señales algedónicas']] },
  },
};

export default function MiRol() {
  useTitulo('Mi rol');
  const yo = useFundador();
  const [params, setParams] = useSearchParams();
  const n = Number(params.get('f')) || yo || 1;
  const mando = useGestion<Mando>('/admin/command');
  const marcador = useGestion<Marcador>('/admin/scorecard');
  if (!mando.data) return <Cargando error={mando.error} />;
  const base = FUNDADORES[n - 1] ?? FUNDADORES[0];
  const card = mando.data.founders.find((f) => f.n === base.n)!;
  const mios = [...(marcador.data?.indicators ?? []), ...(marcador.data?.operational ?? [])].filter((i) => i.founder === base.n);
  const sondeos = mando.data.s3x.probes.filter((p) => p.founder === base.n);
  const sensores = DIMENSIONES.filter((d) => d.founder === base.n);

  return <div>
    <Chips label="Elegir fundador" value={String(base.n)} onChange={(v) => setParams({ f: v })}
      items={FUNDADORES.map((f) => ({ id: String(f.n), label: `F${f.n} ${f.corto.split(' · ')[1] ?? f.corto}${f.n === yo ? ' (tú)' : ''}` }))} />
    <header className="mt-4 flex flex-wrap items-center gap-4">
      <Avatar n={base.n} size={56} />
      <div className="min-w-0 flex-1">
        <h1>{base.rol}</h1>
        <p className="text-piedra">{card.name}. {base.mision}</p>
      </div>
    </header>

    <Seccion titulo={yo === base.n ? 'Tus pendientes de hoy' : 'Sus pendientes de hoy'}>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {[...card.tasks].sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || Number(b.urgent) - Number(a.urgent)).map((t) => <li key={t.label}>
          <Link to={t.link} className={cx('tarjeta flex items-center gap-3 p-3 transition-shadow hover:shadow-alzada', !t.count && 'opacity-60')}>
            {t.count ? <span className={cx('cifra grid h-9 w-9 shrink-0 place-items-center rounded-full font-titulo font-bold', t.urgent ? 'bg-rojo text-blanco' : 'bg-maiz-100 text-maiz-800')}>{t.count}</span>
              : <CircleCheck size={36} className="shrink-0 text-verde" strokeWidth={1.5} aria-label="Al día" />}
            <span className="min-w-0 flex-1 text-[13.5px] font-medium">{t.label}</span>
            <ArrowRight size={15} className="text-piedra" aria-hidden />
          </Link>
        </li>)}
      </ul>
    </Seccion>

    <Seccion titulo="Su trabajo en cada sistema" nota="Cinco fundadores sostienen los cinco sistemas; nadie queda fuera del S5.">
      <ul className="grid gap-3 lg:grid-cols-2">{Object.entries(TRABAJO[base.n]).map(([s, t]) => <li key={s} className="tarjeta p-4">
        <div className="flex items-center gap-2"><Sistema s={s} /><h3 className="text-[15px]">{SISTEMAS[s].nombre}</h3></div>
        <p className="mt-2 text-[13.5px]">{t.texto}</p>
        <div className="mt-3 flex flex-wrap gap-2">{t.ir.map(([to, label]) => <Link key={to + label} to={to} className="btn-suave btn-chico">{label}</Link>)}</div>
      </li>)}</ul>
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo="Indicadores a su cargo">
        <Card>{!mios.length ? <p className="text-piedra">{marcador.data ? 'No tiene indicadores directos.' : 'Cargando…'}</p> : <ul className="divide-y divide-linea">
          {mios.map((i) => <li key={i.id ?? i.n} className="py-2.5">
            <div className="flex items-center gap-2"><span className="min-w-0 flex-1 font-medium">{i.name}</span><strong className="cifra">{i.display}</strong><ZonaBadge zona={i.zone} /></div>
            <p className="text-[12.5px] text-piedra">Meta {i.target}.{i.zone && i.zone !== 'meta' ? ` ${i.todo}` : ''}</p>
          </li>)}
        </ul>}</Card>
      </Seccion>
      <div>
        <Seccion titulo="Sus sondeos de auditoría">
          <Card><ul className="divide-y divide-linea">{sondeos.map((s) => <li key={s.probe} className="py-2.5">
            <div className="flex items-center gap-2"><span className="min-w-0 flex-1 font-medium">{s.probe}. {s.title}</span>
              {s.last ? <Badge tono={s.last.result === 'ok' ? 'verde' : s.last.corrected_at ? 'ambar' : 'rojo'}>{s.last.result === 'ok' ? 'Sin hallazgos' : s.last.corrected_at ? 'Corregido' : 'Hallazgo'}</Badge> : <Badge>Sin ejecutar</Badge>}
            </div>
            <p className="text-[12.5px] text-piedra">{SONDEOS[s.probe - 1].about} {s.last ? `Último: ${hace(s.last.created_at, mando.data!.now)}.` : ''}</p>
          </li>)}{!sondeos.length && <li className="py-2 text-piedra">No tiene sondeos asignados.</li>}</ul>
            <Link to="/gestion/sondeos" className="btn-secundario btn-chico mt-3">Ir a los sondeos</Link>
          </Card>
        </Seccion>
        {sensores.length > 0 && <Seccion titulo="Qué observa del entorno">
          <Card><ul className="space-y-1.5">{sensores.map((d) => <li key={d.id}><strong>{d.id}</strong> {d.nombre}</li>)}</ul></Card>
        </Seccion>}
      </div>
    </div>
  </div>;
}
