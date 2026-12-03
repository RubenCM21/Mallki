// Cómo trabaja Mallki: propósito, políticas, reglas del comparador, mecanismos y quién responde.
import { Link } from 'react-router-dom';
import { Check, ShieldAlert, X } from 'lucide-react';
import { useTitulo } from '../ui/hooks';
import { Badge, Card, PageHeader, Seccion } from '../ui/kit';
import { ES_NO_ES, FUNDADORES, IDENTIDAD, MECANISMOS, POLITICAS, PROPOSITO, REGLA_ROJA, SENALES_ALGEDONICAS } from '../shared/gobierno.ts';
import { CRITERIOS_RANKING } from '../shared/ranking.ts';

export default function IdentityPage() {
  useTitulo('Cómo trabajamos');
  return <div>
    <section className="rounded-[18px] bg-mallki-900 p-6 text-blanco sm:p-9">
      <p className="max-w-2xl font-titulo text-[28px] font-semibold leading-tight sm:text-[34px]">{PROPOSITO}</p>
      <p className="mt-3 max-w-2xl text-mallki-100">{IDENTIDAD}</p>
    </section>

    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="mb-3">Qué somos y qué no</h2>
        <table className="tabla">
          <thead><tr><th><span className="flex items-center gap-1"><Check size={14} className="text-verde" aria-hidden />Somos</span></th><th><span className="flex items-center gap-1"><X size={14} className="text-rojo" aria-hidden />No somos</span></th></tr></thead>
          <tbody>{ES_NO_ES.map(([si, no]) => <tr key={si}><td className="font-medium">{si}</td><td className="text-piedra">{no}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card>
        <h2 className="mb-1">Cómo se ordena el comparador</h2>
        <p className="mb-3 text-[13px] text-piedra">Público y auditado cada semana.</p>
        <ol className="space-y-2">{CRITERIOS_RANKING.map((c, i) => <li key={c} className="flex gap-3"><span className="precio grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mallki-100 text-[12px]">{i + 1}</span>{c}</li>)}</ol>
        <p className="mt-3 text-[13px] text-piedra">Cualquier cambio de criterio se anuncia con 72 horas.</p>
      </Card>
    </div>

    <Seccion titulo="Políticas que no se negocian">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {POLITICAS.map((p) => <Card key={p.id}>
          <p className="flex items-center gap-2"><Badge tono="mallki">{p.id}</Badge><span className="font-semibold">{p.nombre}</span></p>
          <p className="mt-2">{p.regla}</p>
          <p className="mt-2 text-[12.5px] text-piedra">Se vigila con: {p.vigila}</p>
        </Card>)}
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-tarjeta bg-rojo-suave p-3 text-[13.5px]"><ShieldAlert size={18} className="mt-0.5 shrink-0 text-rojo" aria-hidden />{REGLA_ROJA}</p>
    </Seccion>

    <Seccion titulo="Mecanismos que evitan que algo se descontrole">
      <Card className="!p-0 overflow-x-auto">
        <table className="tabla min-w-[620px]">
          <thead><tr><th>Mecanismo</th><th>Qué evita</th><th>Regla</th><th>Cómo opera</th></tr></thead>
          <tbody>{MECANISMOS.map((m) => <tr key={m.id}>
            <td className="font-semibold">{m.nombre}</td><td>{m.oscilacion}</td><td>{m.regla}</td>
            <td><Badge tono={m.modo === 'automático' ? 'verde' : 'azul'}>{m.modo === 'automático' ? 'Automático' : 'Reunión semanal'}</Badge></td>
          </tr>)}</tbody>
        </table>
      </Card>
    </Seccion>

    <div className="grid gap-4 lg:grid-cols-2">
      <Seccion titulo="Quién responde">
        <Card><ul className="divide-y divide-linea">{FUNDADORES.map((f) => <li key={f.n} className="py-2.5 first:pt-0 last:pb-0"><p className="font-semibold">{f.rol}</p><p className="text-[13px] text-piedra">{f.mision}</p></li>)}</ul></Card>
      </Seccion>
      <Seccion titulo="Alertas que llegan directo a los fundadores" nota="Señales algedónicas.">
        <Card><ul className="divide-y divide-linea">{SENALES_ALGEDONICAS.map((s) => <li key={s.n} className="py-2.5 first:pt-0 last:pb-0"><p className="font-semibold">{s.nombre}</p><p className="text-[13px] text-piedra">{s.umbral}. {s.ruta}</p></li>)}</ul></Card>
      </Seccion>
    </div>
    <p className="mt-8 text-center text-[13px] text-piedra">¿Viste algo que no cumple estas reglas? <Link to="/ayuda" className="enlace">Escríbenos</Link>.</p>
  </div>;
}
