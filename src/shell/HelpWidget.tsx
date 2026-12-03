// Acompañamiento: asistente de reglas claras o una persona. El usuario elige y nunca queda solo.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bot, MessageCircle, Phone, Send, UserRound, X } from 'lucide-react';
import { api } from '../api';
import type { HelpData, HelpRequest } from '../types';
import { responder, SUGERENCIAS, type Respuesta, type RolAyuda } from '../shared/ayuda.ts';
import { useAction, useLoad, usePulso, useSesion } from '../ui/hooks';
import { Badge, Field, cx } from '../ui/kit';
import { fechaHora } from '../ui/format';

export const TEMAS: Record<string, string> = { registro: 'Registro', primer_pedido: 'Mi primer pedido', reclamo: 'Un reclamo', otro: 'Otra consulta' };
export const CANALES: Record<string, string> = { chat: 'Chat en la plataforma', whatsapp: 'WhatsApp', llamada: 'Llamada telefónica' };
export const ESTADO_AYUDA: Record<string, { texto: string; tono: 'ambar' | 'verde' | 'gris' }> = {
  pendiente: { texto: 'Esperando respuesta', tono: 'ambar' }, atendida: { texto: 'Respondida', tono: 'verde' }, en_espera: { texto: 'En lista de espera', tono: 'gris' },
};

export const enlaceWhatsApp = (numero: string, texto: string) => `https://wa.me/${numero.length === 9 ? `51${numero}` : numero}?text=${encodeURIComponent(texto)}`;

interface Turno { de: 'yo' | 'bot'; texto: string; r?: Respuesta }

export function PedirPersona({ whatsapp, inicial = '', onEnviado, topicInicial = 'otro' }: { whatsapp: string | null; inicial?: string; onEnviado: () => void; topicInicial?: string }) {
  const { busy, run } = useAction();
  const [canal, setCanal] = useState<'chat' | 'whatsapp' | 'llamada'>('chat');
  const [tema, setTema] = useState(topicInicial);
  const [mensaje, setMensaje] = useState(inicial);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/account/help/request', { topic: tema, channel: canal, message: mensaje });
      onEnviado();
    }, 'Listo. Una persona del equipo te responderá en menos de 4 horas hábiles.');
  };
  return <form onSubmit={enviar} className="space-y-3">
    <div>
      <p className="mb-1 text-[13px] font-semibold">¿Cómo prefieres que te atendamos?</p>
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Canal de atención">
        {([['chat', 'Chat', MessageCircle], ['whatsapp', 'WhatsApp', Send], ['llamada', 'Llamada', Phone]] as const).map(([id, nombre, Icono]) =>
          <button key={id} type="button" role="radio" aria-checked={canal === id} onClick={() => setCanal(id)}
            className={cx('flex flex-col items-center gap-1 rounded-control border px-2 py-2.5 text-[12.5px] font-semibold', canal === id ? 'border-mallki-600 bg-mallki-50 text-mallki-700' : 'border-linea bg-blanco text-piedra')}>
            <Icono size={18} aria-hidden />{nombre}
          </button>)}
      </div>
      {canal === 'llamada' && <p className="mt-1 text-[12px] text-piedra">Llamamos al teléfono de tu cuenta.</p>}
    </div>
    <Field label="Motivo">
      <select className="control" value={tema} onChange={(e) => setTema(e.target.value)}>{Object.entries(TEMAS).map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>
    </Field>
    <Field label="Cuéntanos qué necesitas">
      <textarea className="control" rows={3} maxLength={500} value={mensaje} onChange={(e) => setMensaje(e.target.value)} required minLength={3} />
    </Field>
    <button className="btn-primario w-full" disabled={busy}>Pedir atención</button>
    {canal === 'whatsapp' && whatsapp && <a className="btn-secundario w-full" href={enlaceWhatsApp(whatsapp, mensaje || 'Hola, necesito ayuda con Mallki.')} target="_blank" rel="noreferrer">Abrir WhatsApp ahora</a>}
    {canal === 'whatsapp' && !whatsapp && <p className="text-[12px] text-piedra">El número de WhatsApp de Mallki se activa al desplegar el piloto. Tu solicitud igual queda registrada.</p>}
  </form>;
}

export function Conversacion({ request, onCambio }: { request: HelpRequest; onCambio: () => void }) {
  const { busy, run } = useAction();
  const [texto, setTexto] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  // Muestra el último mensaje moviendo solo la conversación, nunca la página.
  useEffect(() => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight; }, [request.messages.length]);
  return <div>
    <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px] text-piedra">
      <Badge tono={request.closed_at ? 'gris' : ESTADO_AYUDA[request.status].tono}>{request.closed_at ? 'Cerrada' : ESTADO_AYUDA[request.status].texto}</Badge>
      <span>{TEMAS[request.topic]}, por {CANALES[request.channel]}</span>
      <span>{fechaHora(request.created_at)}</span>
    </div>
    <div ref={lista} className="max-h-56 space-y-2 overflow-y-auto pr-1">
      {!request.messages.length && request.message && <Burbuja mio texto={request.message} />}
      {request.messages.map((m) => <Burbuja key={m.id} mio={m.author === 'usuario'} texto={m.body} autor={m.author === 'equipo' ? m.author_name || 'Equipo Mallki' : undefined} hora={fechaHora(m.at)} />)}
    </div>
    {!request.closed_at && <form className="mt-2 flex gap-2" onSubmit={(e) => {
      e.preventDefault();
      void run(async () => { await api(`/account/help/${request.id}/message`, { body: texto }); setTexto(''); onCambio(); });
    }}>
      <input className="control" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu respuesta" maxLength={500} required aria-label="Escribe tu respuesta" />
      <button className="btn-primario" disabled={busy} aria-label="Enviar"><Send size={16} /></button>
    </form>}
  </div>;
}

function Burbuja({ mio, texto, autor, hora }: { mio: boolean; texto: string; autor?: string; hora?: string }) {
  return <div className={cx('flex', mio ? 'justify-end' : 'justify-start')}>
    <div className={cx('max-w-[85%] rounded-2xl px-3 py-2 text-[13.5px]', mio ? 'rounded-br-md bg-mallki-600 text-blanco' : 'rounded-bl-md bg-blanco shadow-tarjeta')}>
      {autor && <p className="text-[11.5px] font-semibold text-mallki-600">{autor}</p>}
      <p className="whitespace-pre-line">{texto}</p>
      {hora && <p className={cx('mt-0.5 text-[10.5px]', mio ? 'text-blanco/70' : 'text-piedra')}>{hora}</p>}
    </div>
  </div>;
}

export function HelpWidget() {
  const { account } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<'bot' | 'persona'>('bot');
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState('');
  const pulso = usePulso(25);
  const ayuda = useLoad<HelpData>(account && account.role !== 'admin' && abierto ? '/account/help' : null, pulso);
  const publico = useLoad<{ whatsapp: string | null }>(!account && abierto ? '/assistance/config' : null);
  const location = useLocation();
  const navigate = useNavigate();
  const fin = useRef<HTMLDivElement>(null);
  const rol: RolAyuda = account?.role ?? 'buyer';
  useEffect(() => { const f = () => { setAbierto(true); setModo('persona'); }; window.addEventListener('mallki:persona', f); return () => window.removeEventListener('mallki:persona', f); }, []);
  useEffect(() => { setAbierto(false); }, [location.pathname]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }); }, [turnos.length, modo]);
  if (account?.role === 'admin' || location.pathname === '/ayuda') return null;
  const preguntar = (q: string) => {
    if (!q.trim()) return;
    const contexto = ayuda.data?.context ?? { rol };
    const r = responder(q, contexto);
    setTurnos((t) => [...t, { de: 'yo', texto: q }, { de: 'bot', texto: r.texto, r }]);
    setTexto('');
  };
  const abierta = ayuda.data?.requests.find((r) => !r.closed_at);
  const whatsapp = ayuda.data?.whatsapp ?? publico.data?.whatsapp ?? null;
  return <>
    {!abierto && <button type="button" onClick={() => setAbierto(true)}
      className="no-imprimir fixed bottom-[76px] right-3 z-40 flex h-12 items-center gap-2 rounded-full bg-mallki-600 pl-3.5 pr-4 text-[13.5px] font-semibold text-blanco shadow-flotante transition-transform hover:scale-[1.04] lg:bottom-5 lg:right-5">
      <MessageCircle size={19} aria-hidden />Ayuda
    </button>}
    {abierto && <div role="dialog" aria-label="Ayuda de Mallki" className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[86vh] animate-sube flex-col overflow-hidden rounded-t-[20px] bg-papel shadow-flotante sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[376px] sm:animate-entra sm:rounded-[18px]">
      <div className="bg-mallki-900 px-4 pb-3 pt-3.5 text-blanco">
        <div className="flex items-center justify-between">
          <p className="font-titulo text-[16px] font-semibold">Estamos contigo</p>
          <button type="button" onClick={() => setAbierto(false)} className="rounded p-1 text-blanco/80 hover:bg-blanco/10" aria-label="Cerrar ayuda"><X size={19} /></button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1 rounded-control bg-blanco/10 p-1" role="tablist">
          {([['bot', 'Asistente', Bot], ['persona', 'Una persona', UserRound]] as const).map(([id, nombre, Icono]) =>
            <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => setModo(id)}
              className={cx('flex items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-[13px] font-semibold', modo === id ? 'bg-blanco text-mallki-800' : 'text-blanco/85')}>
              <Icono size={15} aria-hidden />{nombre}
            </button>)}
        </div>
      </div>
      {modo === 'bot' ? <>
        <div className="min-h-[220px] flex-1 space-y-2 overflow-y-auto p-3">
          <Burbuja mio={false} texto="Hola. Respondo sobre pedidos, entregas, pagos, reclamos y precios. Si prefieres, te atiende una persona." />
          {turnos.map((t, i) => <div key={i}>
            <Burbuja mio={t.de === 'yo'} texto={t.texto} />
            {t.r && (t.r.enlaces.length > 0 || t.r.persona) && <div className="mt-1.5 flex flex-wrap gap-1.5">
              {t.r.enlaces.map((e) => <button key={e.texto} type="button" className="btn-secundario btn-chico" onClick={() => { setAbierto(false); navigate(e.ir); }}>{e.texto}</button>)}
              {t.r.persona && <button type="button" className="btn-primario btn-chico" onClick={() => setModo('persona')}>Hablar con una persona</button>}
            </div>}
          </div>)}
          <div ref={fin} />
        </div>
        <div className="border-t border-linea bg-blanco p-3">
          <div className="sin-barra mb-2 flex gap-1.5 overflow-x-auto">
            {SUGERENCIAS[rol].map((s) => <button key={s} type="button" onClick={() => preguntar(s)} className="shrink-0 rounded-full bg-mallki-50 px-3 py-1.5 text-[12.5px] font-semibold text-mallki-700 hover:bg-mallki-100">{s}</button>)}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); preguntar(texto); }}>
            <input className="control" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Escribe tu pregunta" />
            <button className="btn-primario" aria-label="Preguntar"><Send size={16} /></button>
          </form>
        </div>
      </> : <div className="overflow-y-auto p-4">
        {!account ? <div className="space-y-3">
          <p>Para que una persona te acompañe necesitamos saber quién eres. Crea tu cuenta: toma menos de 10 minutos y es gratis para compradores.</p>
          <Link className="btn-primario w-full" to="/registro">Crear cuenta</Link>
          <Link className="btn-secundario w-full" to="/acceso">Ya tengo cuenta</Link>
          {whatsapp && <a className="btn-suave w-full" href={enlaceWhatsApp(whatsapp, 'Hola, quiero saber más de Mallki.')} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
        </div> : abierta ? <>
          <p className="mb-2 text-[13.5px]">Tienes una conversación abierta.</p>
          <Conversacion request={abierta} onCambio={ayuda.recargar} />
        </> : <PedirPersona whatsapp={whatsapp} inicial={turnos.filter((t) => t.de === 'yo').at(-1)?.texto ?? ''} onEnviado={ayuda.recargar} />}
        {account && <p className="mt-3 text-center text-[12.5px]"><Link className="enlace" to="/ayuda">Ver todas mis consultas, quejas y sugerencias</Link></p>}
      </div>}
    </div>}
  </>;
}
