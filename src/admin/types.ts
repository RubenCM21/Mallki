// Formas de las respuestas del panel de los fundadores.
import type { Categoria, Order, Serie, Signal, Source } from '../types';

export type Zona = 'meta' | 'alerta' | 'accion' | 'amenaza' | 'sin_datos';
export type Unidad = 'U1' | 'U2' | 'U3';

export interface Tarea { label: string; count: number; link: string; urgent: boolean }
export interface FundadorCard { n: number; rol: string; corto: string; mision: string; sistemas: string[]; sensor: string; sondeos: number[]; name: string; tasks: Tarea[]; pending: number; urgent: number }
export interface Reparto { resource: string; pct: number; commitment: string }
export interface UnidadCard { id: Unidad; founder: number; name: string; open: [string, number | string][]; indicators: { id: number | string; name: string; display: string; zone: Zona | null; target: string }[]; resources: Reparto[] }
export interface Mecanismo { id: string; nombre: string; oscilacion: string; regla: string; unidades: string; modo: string; value: string; ok: boolean }
export interface Reunion { week: string; held_at: number; attendees: string; agenda: string; agreements: string; minutes: number; created_by: string }
export interface RegistroSondeo { id: string; probe: number; founder_no: number; target: string; result: 'ok' | 'hallazgo'; finding: string | null; created_at: number; corrected_at: number | null }
export interface Sondeo { probe: number; founder: number; title: string; target: string; about: string; last?: RegistroSondeo | null }
export interface Voto { founder_no: number; vote: number; at: number }
export interface Protocolo { id: string; title: string; description: string; required: number; touches_core: number; status: 'inactivo' | 'activo' | 'rechazado'; activated_at: number | null; votes: Voto[] }
export interface Asignacion { id: number; resource: 'RA1' | 'RA2' | 'RA3' | 'RA4'; u1_pct: number; u2_pct: number; u3_pct: number; commitment: string; rule: string; valid_from: number; fulfilled: number | null }
export interface Precision { hit: number | null; error: number | null; tests: number; products: number }

export interface Mando {
  now: number; week: string; me: number | null; founders: FundadorCard[]; units: UnidadCard[];
  shared: { founder: number; commission: number; recharges: number; subscriptions: number; empty: number };
  s2: { mechanisms: Mecanismo[]; open: number; lastMeeting: Reunion | null; meetingDone: boolean };
  s3: { zones: Record<Zona, number>; interventions: number; resources: Asignacion[]; openAlerts: number };
  s3x: { probes: Sondeo[]; findings: number };
  s4: { signals: Signal[]; accuracy: Precision; sources: Source[]; proposals: { id: string; title: string; status: string }[] };
  s5: { algedonic: number; protocols: Protocolo[]; votes: number };
}

export interface Indicador {
  n?: number; id?: string; name: string; gap?: string; target: string; goal: number; alert: number; action?: number; direction: 'up' | 'down';
  source?: 'real' | 'simulado'; value: number | null; unit: string; founder: number; how: string; todo: string; sample: string; display: string;
  zone: Zona | null; threat?: number[]; trend?: number[];
}
export interface Marcador { now: number; previousMonth: string; openAlerts: number; lossOfAutonomy: string[]; lateClaims: number | null; indicators: Indicador[]; operational: Indicador[] }
export interface Intervencion { id: string; channel: 'C3' | 'C4'; unit: string; cause: string; decision: string | null; deadline: number | null; created_at: number; closed_at: number | null; source: string }
export interface Recursos { covered: number; allocations: Asignacion[] }

export interface Verificacion { supplier_id: string; item: string; ok: number; note: string | null; at: number; actor: string }
export interface Evento { id: number; to_status: string; reason: string; actor_name: string | null; at: number }
export interface ProveedorAdmin {
  id: string; name: string; category: Categoria; status: string; rating: number; ruc: string | null; phone: string | null; review_note: string | null;
  offers: number; sales30: number; balance: number; events: Evento[]; checks: Verificacion[]; terms: import('../types').Terms | null;
}
export interface Invitacion { id: string; buyer_id: string; kind: string; name: string; contact: string; category: string | null; note: string | null; created_at: number; status: string; business: string }

export interface OfertaAdmin { id: string; product_id: number; price: number; delivery_hours: number; confirmed_at: number; enabled: number; stock: number | null; lot_expiry: number | null; product: string; sku: string; supplier_id: string; supplier: string; supplier_status: string; fresh: boolean }
export interface ProductoAdmin {
  id: number; name: string; pack: string; category: Categoria; eco: number; active: number; updated_at: number | null; editor: string | null; anchor: number;
  sku: string; subcategory: string; content: number; unit: string; package: string; weight_kg: number; storage: string | null; quality: string | null; uses: string | null; min_shelf_days: number | null;
  offers: number; min_price: number | null;
}
export interface Homologacion { id: string; supplier_id: string; raw: string; product_id: number | null; confidence: number; result: string; detail: string | null; offer: string | null; created_at: number; reviewed_at: number | null; supplier: string; category: Categoria; product: string | null; proposal: string | null }
export interface Homologaciones { rows: Homologacion[]; products: { id: number; name: string; pack: string; sku: string; category: Categoria; subcategory: string }[] }
export interface CambioOrden { id: string; description: string; announced_at: number; effective_at: number }

export interface PedidosAdmin { orders: (Order & { buyer: string; buyer_id: string })[]; now: number }
export interface ReclamoAdmin {
  id: string; order_id: number; supplier_id: string; description: string; opened_at: number; response: string | null; responded_at: number | null; closed_at: number | null;
  amount: number; escalated_at: number | null; compensation: number | null; reason: string | null; resolution: string | null; resolution_note: string | null; automatic: number;
  buyer: string; supplier: string; payout_held: number; paid_at: number | null; has_photo: number;
}
export interface Reclamos { rows: ReclamoAdmin[]; now: number }

export interface Mensaje { id: string; author: 'usuario' | 'equipo' | 'asistente'; author_name: string | null; body: string; at: number }
export interface SolicitudAyuda { id: string; buyer_id: string; topic: string; status: string; created_at: number; attended_at: number | null; channel: string; message: string | null; first_reply_at: number | null; closed_at: number | null; business: string; contact: string; role: string; messages: Mensaje[] }
export interface Queja { id: string; kind: 'queja' | 'sugerencia'; subject: string; detail: string; unit: Unidad; created_at: number; status: string; response: string | null; responded_at: number | null; responded_by: string | null; business: string; role: string }
export interface Atencion { rows: SolicitudAyuda[]; week: string; used: number; capacity: number; complaints: Queja[]; outside: { answers: number; outside: number } }
export interface CompradorAdmin { id: string; business: string; name: string; email: string; business_category: string | null; assistance: number; created_at: number; district: string | null; phone: string | null; purchases: number; last_purchase: number | null; open_claims: number }

export interface TareaCampana { id: string; title: string; founder_no: number; done_at: number | null }
export interface CampanaAdmin { id: string; product_id: number; product: string; name: string; partner: string | null; starts_at: number; target_buyers: number; status: string; reason: string; unit: Unidad; owner_founder: number; budget: number; offers: number; tasks: TareaCampana[] }
export interface Campanas { campaigns: CampanaAdmin[]; products: { id: number; name: string; category: Categoria; active: number; anchor: number; offers: number }[] }

export interface RondaAdmin {
  id: string; product_id: number; product: string; pack: string; sku: string; zone: string; stage: string; demand_closes: number; bids_close: number; confirm_closes: number; delivery_at: number;
  reference_price: number | null; final_price: number | null; final_units: number | null; note: string | null; kitchens: number; units: number; confirmed_units: number; confirmed_kitchens: number; bid_count: number;
  demands: { buyer_id: string; business: string; quantity: number; ceiling: number | null; confirmed_at: number | null; outcome: string | null }[];
  bids: { id: string; supplier: string; rating: number; tiers: { min: number; price: number }[]; capacity: number; delivery_hours: number }[] | null;
  winner: string | null;
}

export interface AlertaAlgedonica { id: string; signal: number; kind: 'dolor' | 'placer'; unit: string; detail: string; detected_at: number; unit_deadline: number | null; s3_deadline: number | null; level: 'unidad' | 'S3' | 'S5'; status: 'abierta' | 'resuelta'; resolution: string | null; resolved_at: number | null }
export interface Aviso { id: string; audience: 'todos' | 'buyer' | 'supplier'; title: string; body: string; created_at: number; expires_at: number | null; created_by: string }

export interface Finanzas {
  suppliers: { id: string; name: string; status: string; balance: number; commission: number; recharges: number; plan_id: string }[];
  ledger: { id: string; supplier_id: string; kind: string; amount: number; order_id: number | null; at: number; note: string | null; actor: string | null; supplier: string }[];
  month: string; totals: { commission: number; recharges: number; gmv: number }; subscriptions: number;
}

export interface Oscilacion { id: string; mechanism: string; units: string; description: string; detected_at: number; resolved_at: number | null; level: 'S2' | 'S3' | null; resolution: string | null }
export interface Coordinacion { mechanisms: Mecanismo[]; oscillations: Oscilacion[]; meetings: Reunion[]; week: string; now: number }

export interface Auditorias { probes: Sondeo[]; records: RegistroSondeo[] }

export interface Propuesta { id: string; title: string; trigger_text: string; status: string; evidence: string | null; touches_core: number; trigger: boolean | null; triggerDetail: string | null; votes: Voto[] }
export interface Estrategia {
  scenarios: [string, string, string][]; signals: { id: string; dimension: string; event: string; source: string; impact: string; created_at: number }[]; now: number;
  accuracy: Precision; sensors: { id: string; name: string; founder: number; detail: string | null; state: 'alerta' | 'observado' | 'sin_datos' }[]; proposals: Propuesta[];
}
export interface MercadoAdmin { signals: Signal[]; series: Serie[]; sources: Source[]; all: Signal[]; dimensions: { id: string; nombre: string; founder: number }[] }

export interface Registro { at: number; actor: string; founder_no: number | null; action: string; target: string | null; detail: string | null; name: string | null }
