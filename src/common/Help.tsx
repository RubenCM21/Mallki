// Acompañamiento: asistente, persona, conversaciones, quejas, sugerencias, avisos y preguntas frecuentes.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, ChevronDown, GraduationCap, Megaphone, MessageSquareWarning, Send, UserRound } from 'lucide-react';
import { api } from '../api';
import type { HelpData } from '../types';
import { responder, SUGERENCIAS, type Respuesta, type RolAyuda } from '../shared/ayuda.ts';
import { Conversacion, PedirPersona } from '../shell/HelpWidget';
import { useAction, useLoad, usePulso, useSesion, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Field, Nota, PageHeader, Seccion, Tabs, Vacio, cx } from '../ui/kit';
import { fechaHora, fecha } from '../ui/format';

const FAQ: Record<RolAyuda, [string, string][]> = {
  buyer: [
    ['¿Mallki me cobra algo?', 'No. Para cocinas no tiene costo. El proveedor paga una comisión de 2.5 % sobre lo que entrega conforme.'],
    ['¿A quién le pago?', 'Directo al proveedor, después de verificar la entrega, con el medio que indique su ficha. Mallki no guarda tu dinero.'],
    ['¿Cómo sé que no llegará vencido?', 'Cada producto tiene una vida útil mínima. El proveedor registra lote y vencimiento al despachar y tú lo confirmas al recibir; lo que no cumple no se paga.'],
    ['¿Quién hace el reparto y cuánto cuesta?', 'El proveedor, o recoges en su local. El flete, el monto desde el que es gratis y los días de reparto se muestran antes de confirmar.'],
    ['¿Qué pasa si no verifico la entrega?', 'A las 48 horas queda como conforme. Aun así puedes reclamar si descubres un problema dentro del plazo.'],
    ['¿Por qué un proveedor aparece primero?', 'Por menor costo total puesto en tu local; si empatan, menor plazo y confirmación más reciente. Nadie paga por subir.'],
  ],
  supplier: [
    ['¿Cuánto cobra Mallki?', 'Siempre 2.5 % sobre los productos entregados conformes, sin contar el flete. Se descuenta de tu saldo prepagado.'],
    ['¿Quién me paga?', 'La cocina te paga directo después de verificar la entrega.'],
    ['¿Por qué mi oferta salió del comparador?', 'Porque el precio no se confirmó a tiempo, se agotó el stock, el lote ya no cumple la vida útil mínima o tu cuenta está en revisión.'],
    ['¿Pagar el Plan Predictivo me sube de puesto?', 'No. El orden depende solo del costo, el plazo y la confirmación.'],
    ['¿Qué verifican para aprobarme?', 'RUC, registro sanitario, referencias, condiciones de entrega y catálogo.'],
  ],
  admin: [],
};

export default function HelpPage() {
  useTitulo('Ayuda');
  const { account } = useSesion();
  const rol: RolAyuda = account?.role ?? 'buyer';
  const pulso = usePulso(20);
  const { data, error, recargar } = useLoad<HelpData>('/account/help', pulso);
  const [tab, setTab] = useState<'atencion' | 'quejas' | 'preguntas'>('atencion');
  if (!data) return <Cargando error={error} />;
  const abiertas = data.requests.filter((r) => !r.closed_at);
  return <div>
    <PageHeader titulo="Nunca te dejamos solo" bajada={`Pregunta al asistente o pide una persona: respondemos en menos de ${data.hours} horas hábiles, por chat, WhatsApp o llamada.`}
      acciones={<Link to="/guia" className="btn-secundario"><GraduationCap size={16} aria-hidden />Guía paso a paso</Link>} />
    {data.announcements.map((a) => <Nota key={a.id} tono="maiz" titulo={a.title} className="mb-3"><p>{a.body}</p><p className="text-[12px] text-piedra">Publicado {fecha(a.created_at)}</p></Nota>)}
    <Tabs value={tab} onChange={setTab} items={[
      { id: 'atencion', label: 'Atención', count: abiertas.length },
      { id: 'quejas', label: 'Quejas y sugerencias' },
      { id: 'preguntas', label: 'Preguntas frecuentes' },
    ]} />

    {tab === 'atencion' && <div className="grid gap-4 lg:grid-cols-2">
      <Asistente data={data} rol={rol} onPersona={() => document.getElementById('persona')?.scrollIntoView({ behavior: 'smooth' })} />
      <div className="space-y-4">
        <Card id="persona">
          <h2 className="mb-3 flex items-center gap-2"><UserRound size={19} className="text-mallki-600" aria-hidden />Hablar con una persona</h2>
          <PedirPersona whatsapp={data.whatsapp} onEnviado={recargar} />
        </Card>
        {data.requests.length > 0 && <Card>
          <h2 className="mb-3">Tus conversaciones</h2>
          <ul className="space-y-4">{data.requests.slice(0, 6).map((r) => <li key={r.id} className="rounded-tarjeta bg-papel p-3"><Conversacion request={r} onCambio={recargar} /></li>)}</ul>
        </Card>}
      </div>
    </div>}

    {tab === 'quejas' && <Quejas data={data} onCambio={recargar} />}

    {tab === 'preguntas' && <Card className="!p-0">
      <ul className="divide-y divide-linea">{FAQ[rol].map(([p, r]) => <li key={p}>
        <details className="group px-5 py-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">{p}<ChevronDown size={18} className="shrink-0 text-piedra transition-transform group-open:rotate-180" aria-hidden /></summary>
          <p className="mt-2 max-w-2xl text-piedra">{r}</p>
        </details>
      </li>)}
      {!FAQ[rol].length && <li className="px-5 py-4 text-piedra">El equipo responde desde «Atención» en la sala de mando.</li>}
      </ul>
    </Card>}
  </div>;
}

interface Turno { yo: boolean; texto: string; r?: Respuesta }

function Asistente({ data, rol, onPersona }: { data: HelpData; rol: RolAyuda; onPersona: () => void }) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState('');
  const navigate = useNavigate();
  const preguntar = (q: string) => {
    if (!q.trim()) return;
    const r = responder(q, data.context ?? { rol });
    setTurnos((t) => [...t, { yo: true, texto: q }, { yo: false, texto: r.texto, r }]);
    setTexto('');
  };
  return <Card className="flex flex-col">
    <h2 className="mb-1 flex items-center gap-2"><Bot size={19} className="text-mallki-600" aria-hidden />Asistente de Mallki</h2>
    <p className="mb-3 text-[13px] text-piedra">Responde con las reglas reales de la plataforma y el estado de tus pedidos.</p>
    <div className="min-h-[220px] flex-1 space-y-2 rounded-tarjeta bg-papel p-3" aria-live="polite">
      {!turnos.length && <p className="text-[13px] text-piedra">Elige una pregunta o escribe la tuya.</p>}
      {turnos.map((t, i) => <div key={i}>
        <div className={cx('flex', t.yo ? 'justify-end' : 'justify-start')}>
          <p className={cx('max-w-[85%] rounded-2xl px-3 py-2 text-[13.5px]', t.yo ? 'rounded-br-md bg-mallki-600 text-blanco' : 'animate-entra rounded-bl-md bg-blanco shadow-tarjeta')}>{t.texto}</p>
        </div>
        {t.r && (t.r.enlaces.length > 0 || t.r.persona) && <div className="mt-1.5 flex flex-wrap gap-1.5">
          {t.r.enlaces.map((e) => <button key={e.texto} type="button" className="btn-secundario btn-chico" onClick={() => navigate(e.ir)}>{e.texto}</button>)}
          {t.r.persona && <button type="button" className="btn-primario btn-chico" onClick={onPersona}>Hablar con una persona</button>}
        </div>}
      </div>)}
    </div>
    <div className="sin-barra my-2 flex gap-1.5 overflow-x-auto">{SUGERENCIAS[rol].map((s) => <button key={s} type="button" onClick={() => preguntar(s)} className="shrink-0 rounded-full bg-mallki-50 px-3 py-1.5 text-[12.5px] font-semibold text-mallki-700 hover:bg-mallki-100">{s}</button>)}</div>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); preguntar(texto); }}>
      <input className="control" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Escribe tu pregunta" />
      <button className="btn-primario" aria-label="Preguntar"><Send size={16} /></button>
    </form>
  </Card>;
}

const UNIDADES: Record<string, string> = { U1: 'Éxito del Comprador', U2: 'Éxito del Proveedor', U3: 'Analítica de Mercado', SC: 'Servicios compartidos', S3: 'Gestión y recursos' };

function Quejas({ data, onCambio }: { data: HelpData; onCambio: () => void }) {
  const { busy, run } = useAction();
  const [kind, setKind] = useState<'queja' | 'sugerencia'>('queja');
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    void run(async () => {
      const r = await api<{ unit: string }>('/account/complaint', { kind, subject: d.subject, detail: d.detail });
      form.reset();
      onCambio();
      return r;
    }, kind === 'queja' ? 'Queja registrada. Tiene un responsable asignado.' : 'Sugerencia registrada. Gracias.');
  };
  return <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
    <Card>
      <h2 className="mb-1 flex items-center gap-2"><MessageSquareWarning size={19} className="text-mallki-600" aria-hidden />Escríbenos</h2>
      <p className="mb-3 text-[13px] text-piedra">Para problemas de un pedido concreto usa «Reclamar» dentro del pedido: así se retiene la parte afectada.</p>
      <form className="space-y-3" onSubmit={enviar}>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tipo">
          {(['queja', 'sugerencia'] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={cx('min-h-[40px] rounded-control border text-[13.5px] font-semibold', kind === k ? 'border-mallki-600 bg-mallki-50 text-mallki-700' : 'border-linea text-piedra')}>{k === 'queja' ? 'Queja' : 'Sugerencia'}</button>)}
        </div>
        <Field label="Asunto"><input className="control" name="subject" required minLength={3} maxLength={100} /></Field>
        <Field label="Detalle"><textarea className="control" name="detail" rows={4} required minLength={10} maxLength={600} /></Field>
        <button className="btn-primario" disabled={busy}>Enviar</button>
      </form>
    </Card>
    <div>
      {!data.complaints.length ? <Vacio icono={<Megaphone size={22} />} titulo="Aún no has enviado quejas ni sugerencias">Cada una llega a la unidad responsable y recibes la respuesta aquí.</Vacio>
        : <ul className="space-y-3">{data.complaints.map((c) => <li key={c.id} className="tarjeta p-4">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <Badge tono={c.kind === 'queja' ? 'ambar' : 'azul'}>{c.kind === 'queja' ? 'Queja' : 'Sugerencia'}</Badge>
            <Badge tono={c.response ? 'verde' : 'gris'}>{c.response ? 'Respondida' : 'En revisión'}</Badge>
            <span className="text-piedra">Responsable: {UNIDADES[c.unit] ?? c.unit}. {fechaHora(c.created_at)}</span>
          </div>
          <h3 className="mt-2">{c.subject}</h3>
          <p className="text-[13.5px] text-piedra">{c.detail}</p>
          {c.response && <p className="mt-2 rounded-control bg-mallki-50 p-3 text-[13.5px]"><strong>{c.responded_by}: </strong>{c.response}</p>}
        </li>)}</ul>}
      <Seccion titulo="Qué pasa con tu mensaje">
        <p className="text-[13.5px] text-piedra">Se asigna a la unidad dueña del tema, queda con fecha y estado, y si se repite se convierte en una intervención del equipo.</p>
      </Seccion>
    </div>
  </div>;
}
