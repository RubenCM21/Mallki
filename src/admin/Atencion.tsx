// Unidad 1 (F1 y F4): nadie se queda solo. Conversaciones pedidas a una persona, cupo de acompañamiento y cocinas.
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, MessageCircle, Phone, Send } from 'lucide-react';
import { api } from '../api';
import type { Atencion as Datos, CompradorAdmin, SolicitudAyuda } from './types';
import { useAction, useTitulo } from '../ui/hooks';
import { Badge, Card, Cargando, Chips, Meter, Nota, Tabs, Vacio, cx } from '../ui/kit';
import { fecha, fechaHora, hace, plural } from '../ui/format';
import { HORAS_PRIMERA_RESPUESTA } from '../shared/reglas.ts';
import { Cabecera, useGestion } from './comun';

const TEMAS: Record<string, string> = { registro: 'Registro', primer_pedido: 'Primer pedido', reclamo: 'Reclamo', otro: 'Otra consulta' };
const CANALES: Record<string, [string, typeof Phone]> = { chat: ['Chat', MessageCircle], whatsapp: ['WhatsApp', MessageCircle], llamada: ['Llamada', Phone] };

export default function PantallaAtencion() {
  useTitulo('Atención');
  const datos = useGestion<Datos>('/admin/assistance');
  const cocinas = useGestion<CompradorAdmin[]>('/admin/buyers');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'cocinas' ? 'cocinas' : 'conversaciones';
  const [filtro, setFiltro] = useState<'abiertas' | 'cerradas'>('abiertas');
  if (!datos.data) return <Cargando error={datos.error} />;
  const d = datos.data;
  const now = Math.floor(Date.now() / 1000);
  const abiertas = d.rows.filter((r) => !r.closed_at);
  const sinRespuesta = abiertas.filter((r) => !r.first_reply_at && r.status !== 'en_espera');
  const vencidas = sinRespuesta.filter((r) => r.created_at + HORAS_PRIMERA_RESPUESTA * 3600 < now);
  const lista = d.rows.filter((r) => (filtro === 'abiertas' ? !r.closed_at : !!r.closed_at));

  return <div>
    <Cabecera sistema="S1" titulo="Atención a las cocinas" fundadores={[1, 4]} bajada={`El asistente responde al instante. Cuando alguien pide una persona, la primera respuesta es antes de ${HORAS_PRIMERA_RESPUESTA} horas.`} />

    <div className="grid gap-3 sm:grid-cols-3">
      <Card><p className="text-[13px] font-medium text-piedra">Esperan respuesta</p><p className={cx('precio text-[24px]', vencidas.length > 0 && 'text-rojo')}>{sinRespuesta.length}</p><p className="text-[12.5px] text-piedra">{vencidas.length ? plural(vencidas.length, 'pasó', 'pasaron') + ' las 4 horas' : 'Todas dentro de plazo'}</p></Card>
      <Card><p className="text-[13px] font-medium text-piedra">Cupo de acompañamiento de la semana</p><p className="precio text-[24px]">{d.used} de {d.capacity}</p><Meter label="Cupo usado" value={d.used} max={d.capacity} tono={d.used >= d.capacity ? 'rojo' : d.used >= d.capacity * 0.8 ? 'ambar' : 'verde'} /><p className="mt-1 text-[12.5px] text-piedra">Altas y primeros pedidos. Lo que sobra queda en espera.</p></Card>
      <Card><p className="text-[13px] font-medium text-piedra">Cocinas que compran por fuera</p><p className="precio text-[24px]">{d.outside.answers ? `${d.outside.outside} de ${d.outside.answers}` : '—'}</p><p className="text-[12.5px] text-piedra">Respuestas de las últimas 8 semanas. Sirve para medir la fuga.</p></Card>
    </div>

    <Tabs className="mt-6" value={tab} onChange={(v) => setParams(v === 'cocinas' ? { tab: v } : {})} items={[{ id: 'conversaciones', label: 'Conversaciones', count: abiertas.length }, { id: 'cocinas', label: 'Cocinas registradas' }]} />

    {tab === 'conversaciones' && <>
      <Chips label="Estado" value={filtro} onChange={setFiltro} items={[{ id: 'abiertas', label: 'Abiertas' }, { id: 'cerradas', label: 'Cerradas' }]} />
      {!lista.length ? <div className="mt-3"><Vacio icono={<Bot size={20} />} titulo={filtro === 'abiertas' ? 'Nadie está esperando a una persona' : 'Sin conversaciones cerradas'}>El asistente sigue respondiendo las dudas comunes.</Vacio></div>
        : <ul className="mt-3 grid gap-3 lg:grid-cols-2">{lista.map((r) => <Conversacion key={r.id} r={r} now={now} hecho={datos.hecho} />)}</ul>}
    </>}

    {tab === 'cocinas' && (!cocinas.data ? <Cargando error={cocinas.error} /> : <>
      <Nota tono="azul" className="mb-3">Mallki no vende ni comparte los datos de una cocina en particular. Esta lista solo la ve el equipo para acompañar.</Nota>
      <div className="tarjeta overflow-x-auto"><table className="tabla min-w-[700px]">
        <thead><tr><th>Cocina</th><th>Contacto</th><th>Desde</th><th className="!text-right">Compras</th><th>Última</th><th>Estado</th></tr></thead>
        <tbody>{cocinas.data.map((c) => { const inactiva = !c.last_purchase || c.last_purchase < now - 30 * 86400; return <tr key={c.id}>
          <td className="font-semibold">{c.business}<span className="block text-[12px] font-normal text-piedra">{[c.business_category, c.district].filter(Boolean).join(', ')}</span></td>
          <td>{c.name}<span className="block text-[12px] text-piedra">{c.phone ?? c.email}</span></td>
          <td className="whitespace-nowrap">{fecha(c.created_at)}</td>
          <td className="cifra text-right">{c.purchases}</td>
          <td className="whitespace-nowrap">{c.last_purchase ? hace(c.last_purchase, now) : 'Aún no compra'}</td>
          <td className="space-y-1">{c.open_claims > 0 && <Badge tono="rojo">Reclamo abierto</Badge>} {inactiva ? <Badge tono="ambar">{c.purchases ? 'Sin comprar hace 30 días' : 'Por activar'}</Badge> : <Badge tono="verde">Activa</Badge>}{!!c.assistance && <> <Badge>Pidió ayuda para empezar</Badge></>}</td>
        </tr>; })}</tbody>
      </table></div>
    </>)}
  </div>;
}

function Conversacion({ r, now, hecho }: { r: SolicitudAyuda; now: number; hecho: () => void }) {
  const [texto, setTexto] = useState('');
  const { busy, run } = useAction();
  const [canal, Icono] = CANALES[r.channel] ?? CANALES.llamada;
  const limite = r.created_at + HORAS_PRIMERA_RESPUESTA * 3600;
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => { await api(`/admin/assistance/${r.id}/reply`, { body: texto }); setTexto(''); hecho(); }, 'Respuesta enviada.');
  };
  return <li className="tarjeta flex flex-col p-4">
    <div className="flex flex-wrap items-center gap-2">
      <Badge tono="mallki" icono={<Icono size={11} aria-hidden />}>{canal}</Badge>
      <Badge>{TEMAS[r.topic] ?? r.topic}</Badge>
      {r.closed_at ? <Badge tono="verde">Cerrada</Badge> : r.status === 'en_espera' ? <Badge tono="ambar">En lista de espera</Badge>
        : r.first_reply_at ? <Badge tono="azul">{r.status === 'pendiente' ? 'Escribió de nuevo' : 'Respondida'}</Badge>
          : <Badge tono={limite < now ? 'rojo' : 'ambar'}>{limite < now ? 'Pasó las 4 horas' : 'Sin responder'}</Badge>}
      <span className="ml-auto text-[12px] text-piedra">{hace(r.created_at, now)}</span>
    </div>
    <p className="mt-2 font-semibold">{r.business} <span className="font-normal text-piedra">({r.contact})</span></p>
    <ul className="my-2 max-h-56 space-y-1.5 overflow-y-auto">
      {r.messages.map((m) => <li key={m.id} className={cx('max-w-[85%] rounded-[14px] px-3 py-2 text-[13px]', m.author === 'usuario' ? 'bg-papel' : 'ml-auto bg-mallki-50')}>
        <p>{m.body}</p><p className="mt-0.5 text-[11px] text-piedra">{m.author === 'usuario' ? 'Cocina' : m.author_name ?? 'Asistente'}, {fechaHora(m.at)}</p>
      </li>)}
      {!r.messages.length && <li className="text-[13px] text-piedra">Pidió que la contacten; no dejó mensaje.</li>}
    </ul>
    {!r.closed_at && <div className="mt-auto space-y-2">
      <form onSubmit={enviar} className="flex gap-2">
        <input className="control" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu respuesta" aria-label={`Responder a ${r.business}`} maxLength={500} />
        <button type="submit" className="btn-primario" disabled={busy || texto.trim().length < 2} aria-label="Enviar"><Send size={16} aria-hidden /></button>
      </form>
      <div className="flex flex-wrap gap-2">
        {r.status === 'pendiente' && !r.attended_at && <button type="button" className="btn-suave btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/assistance/${r.id}/attend`, {}); hecho(); }, 'La tomaste.')}>La tomo yo</button>}
        {r.first_reply_at && <button type="button" className="btn-secundario btn-chico" disabled={busy} onClick={() => void run(async () => { await api(`/admin/assistance/${r.id}/close`, {}); hecho(); }, 'Conversación cerrada.')}>Cerrar conversación</button>}
      </div>
    </div>}
  </li>;
}
