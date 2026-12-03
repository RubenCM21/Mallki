import type { Condiciones } from './shared/entrega.ts';

export type Categoria = 'abarrotes' | 'envases';
export interface Product {
  id: number; name: string; pack: string; category: Categoria; eco: number; active: number;
  sku: string; subcategory: string; content: number; unit: string; package: string; weight_kg: number;
  storage: string; quality: string; uses: string; min_shelf_days: number;
}
export interface Stats { received: number; conform_pct: number | null; on_time_pct: number | null; claims90: number; open_claims: number; ratings: number; average: number | null }
export interface Offer extends Condiciones {
  id: string; product_id: number; price: number; delivery_hours: number; confirmed_at: number | null; enabled: number;
  brand: string | null; origin: string | null; description: string | null; stock: number | null; min_qty: number;
  lot_code: string | null; lot_expiry: number | null; raw_name: string | null; has_photo: number;
  supplier: string; supplier_id: string; rating: number; supplier_status: string; ruc: string | null; weekly_capacity: number | null;
  product: string; pack: string; eco: number; category: Categoria; sku: string; package: string; weight_kg: number; min_shelf_days: number; content?: number; unit?: string;
  window_text: string; delivery_mode: string; zones: string; district: string; address: string; payment_methods: string;
  returns_policy: string; sanitary_registry: string | null; packing_note: string | null; response_hours: number;
  weekly_orders: number; promised_at: number | null; stats: Stats;
}
export interface Change { offer_id: string; old_price: number; new_price: number; changed_at: number }
export interface Catalog { products: Product[]; offers: Offer[]; changes: Change[]; now: number; vigencia: number; nino: boolean }
export interface PuntoPrecio { week: number; price: number; source: string }
export interface ProductDetail {
  product: Product | null; offers: Offer[]; history: PuntoPrecio[];
  changes: { old_price: number; new_price: number; changed_at: number; supplier: string }[];
  similar: { id: number; name: string; pack: string; eco: number }[]; now: number; vigencia: number;
}
export interface Terms extends Condiciones {
  window_text: string; delivery_mode: string; zones: string; district: string; address: string; payment_methods: string;
  returns_policy: string; sanitary_registry: string | null; packing_note: string | null; response_hours: number;
  references_text: string | null; description: string | null;
}
export type PublicSupplierData = PublicSupplierFicha | { supplier: null; offers: []; ratings?: undefined; checks?: undefined; stats?: undefined; now?: undefined };
export interface PublicSupplierFicha {
  supplier: Terms & { id: string; name: string; category: Categoria; rating: number; status: string; ruc: string | null; applied_at: number | null; reviewed_at: number | null; weekly_capacity: number | null; description: string | null };
  offers: { id: number; name: string; pack: string; sku: string; offer_id: string; price: number; delivery_hours: number; brand: string | null; confirmed_at: number; has_photo: number }[];
  ratings: { score: number; comment: string | null; created_at: number }[];
  checks: { item: string; ok: number; at: number }[];
  stats: Stats; now: number;
}

export interface CartItem extends Offer { quantity: number; seen_price: number; seen_delivery: number; available: number; changed: boolean; short: boolean; no_stock: boolean }
export interface CartGroup {
  supplier_id: string; supplier: string; terms: Terms; items: CartItem[]; subtotal: number; freight: number; total: number;
  free_gap: number | null; min_gap: number; delivery_hours: number; promised_at: number | null; packages: number; weight_kg: number;
}
export interface Cart { version: number; items: CartItem[]; groups: CartGroup[]; totals: { subtotal: number; freight: number; total: number }; now: number }

export interface Claim {
  id: string; order_id: number; supplier_id: string; description: string; opened_at: number; closed_at: number | null;
  response: string | null; responded_at: number | null; amount: number | null; escalated_at: number | null; compensation: number | null;
  reason: string | null; resolution: string | null; resolution_note: string | null; automatic: number; has_photo: number;
  proposal?: string | null; supplier_deadline?: number; buyer_deadline?: number;
}
export type Stage = 'por_aceptar' | 'preparando' | 'listo' | 'en_camino' | 'por_verificar' | 'por_pagar' | 'pagado' | 'rechazado' | 'cancelado';
export interface OrderItem {
  id: string; product_id: number; product: string; pack: string; sku: string; brand: string | null; price: number; quantity: number; eco: number;
  lot_code: string | null; expiry: number | null; accepted_qty: number | null; seen_expiry: number | null; issue: string | null; min_shelf_days: number;
}
export interface Group {
  id: string; name: string; delivery_hours: number; status: number; freight: number; promised_at: number | null; accepted_at: number | null;
  ready_at: number | null; dispatched_at: number | null; delivered_at: number | null; received_at: number | null; reception: string | null;
  reception_note: string | null; auto_conform: number; lot_mismatch: number; paid_at: number | null; paid_method: string | null; paid_ref: string | null;
  charged: number | null; cancelled_at: number | null; cancel_reason: string | null; payment_methods: string; delivery_mode: string; supplier_phone: string | null;
  items: OrderItem[]; subtotal: number; accepted: number; payout_held: number; claim: Claim | null; rating: { score: number; comment: string | null } | null;
  stage: Stage; payable: number; commission: number; net: number;
}
export interface Order {
  id: number; created_at: number; reference: string | null; paid_at: number | null; buyer: string; buyer_id: string; address: string | null;
  receiver: string | null; phone: string | null; window_text: string | null; payment_method: string | null; notes: string | null; mancha_id: string | null;
  groups: Group[]; total: number; freight: number; grand_total: number; commission: number;
}

export interface ManchaMine { quantity: number; ceiling: number | null; confirmed_at: number | null; order_id: number | null; outcome: string | null }
export interface Mancha {
  id: string; product_id: number; product: string; pack: string; category: Categoria; sku: string; zone: string;
  stage: 'demanda' | 'ofertas' | 'confirmacion' | 'adjudicada' | 'sin_oferta'; demand_closes: number; bids_close: number; confirm_closes: number;
  delivery_at: number; reference_price: number | null; final_price: number | null; final_units: number | null; note: string | null;
  kitchens: number; units: number; confirmed_units: number; confirmed_kitchens: number; bid_count: number; best: { min: number; price: number }[] | null;
  mine?: ManchaMine | null; winner?: string | null;
}

export interface AlertItem {
  key: string; level: 'critica' | 'alta' | 'media' | 'info'; type: string; title: string; detail: string; link: string | null;
  at: number; read: boolean; useful: boolean | null; founder?: number;
}
export interface Alerts { alerts: AlertItem[]; now: number; types: Record<string, string>; unread: number; urgent: number }

export interface HelpMessage { id: string; author: 'usuario' | 'equipo'; author_name: string | null; body: string; at: number }
export interface HelpRequest {
  id: string; topic: string; status: 'pendiente' | 'atendida' | 'en_espera'; channel: 'chat' | 'whatsapp' | 'llamada'; message: string | null;
  created_at: number; first_reply_at: number | null; closed_at: number | null; messages: HelpMessage[];
}
export interface Complaint { id: string; kind: 'queja' | 'sugerencia'; subject: string; detail: string; unit: string; created_at: number; status: string; response: string | null; responded_at: number | null; responded_by: string | null }
export interface Announcement { id: string; audience: string; title: string; body: string; created_at: number; expires_at: number | null }
export interface HelpData {
  requests: HelpRequest[]; complaints: Complaint[]; announcements: Announcement[];
  context: import('./shared/ayuda.ts').ContextoAyuda; whatsapp: string | null; hours: string; now: number;
}

export interface Habitual {
  product_id: number; supplier_name: string; price: number; freight: number; delivery_hours: number; monthly_qty: number; fails: number;
  product: string; pack: string;
  result: { ahorroMensual: number; habitualMensual: number; mallkiMensual: number; mejor: { id: string; supplier: string; price: number; delivery_hours: number } | null; veredicto: 'ahorra' | 'quedate' | 'respaldo' | 'sin_oferta'; titulo: string; detalle: string };
}
export interface Invite { id: string; kind: string; name: string; contact: string; category: string | null; note: string | null; created_at: number; status: string; business?: string }
export interface Profile {
  district: string | null; address: string | null; phone: string | null; receiver: string | null; window_text: string | null;
  daily_orders: number | null; delivery_share: number | null; specialty: string | null; wants: string | null; goal: string | null;
}

export interface Recommendation { priority: 'alta' | 'media' | 'baja'; kind: string; title: string; why: string; link: string | null; label: string | null; impact: string | null }
export interface Signal {
  id: string; kind: string; scope: 'nacional' | 'mundial'; title: string; summary: string; source: string; url: string | null;
  published_on: string | null; fetched_at: number; probability: number; impact: number; affects: string; action: string; live: number; active: number;
}
export interface Serie { id: string; name: string; points: { day: string; value: number; source: string; live: number }[] }
export interface Source { id: string; name: string; ok: number; detail: string; at: number; last_ok: number | null }
export interface Risk { id: string; title: string; kind: string; probability: number; impact: number; action: string; score: number }
export interface Forecast {
  id: number; name: string; history: PuntoPrecio[]; forecast: { valor: number; bajo: number; alto: number }[]; last: number;
  change4w: number | null; change8w: number | null; past4w: number | null; past12w: number | null; accuracy: number | null; error: number | null;
  tests: number; pressure: { pct: number; razones: string[] };
}
export interface PredictiveBase {
  role: 'buyer' | 'supplier'; generated_at: number; health: number; factors: { id: string; label: string; value: number; detail: string }[];
  recommendations: Recommendation[]; forecasts: Forecast[]; signals: Signal[]; series: Serie[]; sources: Source[]; risks: Risk[];
  plan: { week: number; focus: string; tasks: string[] }[]; accuracy: { hit: number | null; error: number | null; tests: number; products: number };
}
export interface BuyerPredictive extends PredictiveBase {
  beta: boolean; free: boolean;
  business: {
    spend30: number; spend_prev30: number; spend90: number; orders90: number; suppliers: { name: string; amount: number; share: number }[];
    products: { id: number; name: string; amount: number; units: number; suppliers: string[]; offers: number; paid: number; best_unit: number | null; best_supplier: string | null; difference: number | null; every_days: number | null; next_purchase: number | null; forecast: Forecast | null }[];
    freight90: number; paid_freight: number; profile: Profile | null; categories: { name: string; amount: number }[];
  };
}
export interface SupplierPredictive extends PredictiveBase {
  locked?: boolean;
  demand: { id: number; name: string; months: number[]; sales: number; buyers: number; next_month: number; trend: 'sube' | 'baja' | 'estable'; mine: boolean }[];
  positions: { id: string; product_id: number; product: string; price: number; rank: number; rivals: number; visible: boolean; total2: number; best2: number | null; gap: number | null; forecast: Forecast | null }[];
  gaps: { id: number; name: string; pack?: string; offers: number; units?: number; sales?: number }[];
  manchas: { id: string; product_id: number; name: string; bids_close: number; units: number }[];
}

export interface Plan { id: string; name: string; monthly_price: number; features: string[]; active: number; tagline: string | null }
export interface SupplierPlan { id: string; name: string; monthly_price: number; started_at: number | null }
export interface SupplierCatalogData {
  products: Product[];
  offers: (Omit<Offer, 'supplier' | 'stats'> & { id: string })[];
  now: number; vigencia: number; nino: boolean; terms: Terms | null;
  reviews: { id: string; raw: string; product_id: number | null; confidence: number; result: string; detail: string; created_at: number; offer: string | null; proposal: string | null }[];
  checks: { item: string; ok: number; note: string | null; at: number }[];
  supplier: { id: string; name: string; category: Categoria; status: string; review_note: string | null; weekly_capacity: number | null };
}
export interface Balance {
  balance: number; minimum: number;
  rows: { id: string; kind: 'recarga' | 'cargo' | 'devolucion' | 'ajuste'; amount: number; order_id: number | null; at: number; note: string | null; actor: string | null }[];
}
export interface SupplierMancha extends Mancha { mine: null; }
export interface SupplierManchaData {
  balance: number;
  rounds: (Omit<Mancha, 'mine' | 'winner'> & { mine: { id: string; tiers: string | { min: number; price: number }[]; capacity: number; delivery_hours: number } | null; won: boolean; second: boolean })[];
}
export interface Insights {
  positions: { id: string; product: string; price: number; rank: number; lowest: number; average: number; expires: number }[];
  demand: { id: number; name: string; units: number; sales: number }[]; repeat: number; now: number;
}
export interface Visibility { enabled: boolean; visits: number; contacts: { id: string; message: string; created_at: number; business: string }[] }

export interface Homologacion {
  original: string; normalizado: string; marca: string | null; precio: number | null; n: number | null; confianza: number;
  resultado: 'automatico' | 'revision' | 'no_reconocido' | 'rechazado' | string; observaciones: string[];
  chequeos: { campo: string; esperado: string; encontrado: string; ok: boolean }[];
  product: Product | null; offer: { id: string; product_id: number; price: number; delivery_hours: number } | null;
  review_id: string | null;
}
