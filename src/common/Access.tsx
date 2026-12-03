// Ingreso y registro de cocinas y proveedores.
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, ClipboardCheck, PackagePlus, Scale, Store, Truck } from 'lucide-react';
import { api, type Account } from '../api';
import { useAction, useSesion, useTitulo } from '../ui/hooks';
import { Field, cx } from '../ui/kit';
import { Marca } from '../ui/Marca';
import { INICIO } from '../shell/nav';
import { PROPOSITO } from '../shared/gobierno.ts';

function Marco({ titulo, bajada, children, lado }: { titulo: string; bajada: string; children: ReactNode; lado: ReactNode }) {
  return <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[20px] bg-blanco shadow-alzada lg:grid-cols-[1fr_1.05fr]">
    <aside className="relative hidden bg-mallki-900 p-8 text-blanco lg:block">{lado}</aside>
    <div className="p-6 sm:p-9">
      <h1>{titulo}</h1>
      <p className="mt-1 text-piedra">{bajada}</p>
      <div className="mt-5">{children}</div>
    </div>
  </div>;
}

function Argumentos({ items }: { items: { icono: ReactNode; titulo: string; texto: string }[] }) {
  return <div className="flex h-full flex-col">
    <div className="mb-6 w-fit rounded-tarjeta bg-blanco px-3 py-2"><Marca /></div>
    <p className="font-titulo text-[24px] font-semibold leading-tight">{PROPOSITO}</p>
    <ul className="mt-7 space-y-5">
      {items.map((i) => <li key={i.titulo} className="flex gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blanco/10 text-maiz-300">{i.icono}</span>
        <span><span className="block font-semibold">{i.titulo}</span><span className="block text-[13px] text-mallki-100">{i.texto}</span></span>
      </li>)}
    </ul>
    <p className="mt-auto pt-8 text-[12px] text-mallki-300">Prototipo académico de la Universidad Nacional de Ingeniería. Datos de demostración.</p>
  </div>;
}

function useEntrar() {
  const { setAccount } = useSesion();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const entrar = (ruta: string, cuerpo: Record<string, unknown>) => void run(async () => {
    const r = await api<{ account: Account }>(ruta, cuerpo);
    setAccount(r.account);
    navigate(INICIO[r.account.role], { replace: true });
  });
  return { busy, entrar };
}

const datos = (e: FormEvent) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget as HTMLFormElement)) as Record<string, string>; };

const LADO_COMPRADOR = <Argumentos items={[
  { icono: <Scale size={17} />, titulo: 'Compara el costo puesto en tu local', texto: 'Precio, flete, mínimo y fecha de llegada antes de pedir.' },
  { icono: <BadgeCheck size={17} />, titulo: 'Proveedores verificados', texto: 'RUC, registro sanitario, referencias y condiciones revisados.' },
  { icono: <ClipboardCheck size={17} />, titulo: 'Verificas antes de pagar', texto: 'Cantidad, estado, lote y vencimiento. Pagas directo al proveedor.' },
]} />;

export function Login() {
  useTitulo('Ingresar');
  const { busy, entrar } = useEntrar();
  return <Marco titulo="Ingresa a Mallki" bajada="Cocinas, proveedores y equipo usan el mismo acceso." lado={LADO_COMPRADOR}>
    <form className="space-y-3" onSubmit={(e) => { const d = datos(e); entrar('/login', d); }}>
      <Field label="Correo"><input className="control" type="email" name="email" required maxLength={180} autoComplete="username" /></Field>
      <Field label="Contraseña"><input className="control" type="password" name="password" required minLength={8} maxLength={128} autoComplete="current-password" /></Field>
      <button className="btn-primario btn-grande w-full" disabled={busy}>Ingresar</button>
    </form>
    <div className="mt-6 grid gap-2 sm:grid-cols-2">
      <Link to="/registro" className="tarjeta flex items-center gap-3 p-3 ring-1 ring-linea hover:ring-mallki-300"><Store size={20} className="text-mallki-600" aria-hidden /><span><span className="block font-semibold">Soy una cocina</span><span className="block text-[12.5px] text-piedra">Crear cuenta gratis</span></span></Link>
      <Link to="/registro-proveedor" className="tarjeta flex items-center gap-3 p-3 ring-1 ring-linea hover:ring-mallki-300"><Truck size={20} className="text-mallki-600" aria-hidden /><span><span className="block font-semibold">Soy proveedor</span><span className="block text-[12.5px] text-piedra">Pedir mi alta</span></span></Link>
    </div>
    <p className="mt-4 text-center text-[13px]"><Link to="/catalogo" className="enlace">Ver el catálogo sin cuenta</Link></p>
  </Marco>;
}

const RUBROS = [['restaurante', 'Restaurante'], ['polleria', 'Pollería'], ['panaderia', 'Panadería'], ['pasteleria', 'Pastelería'], ['cafeteria', 'Cafetería'], ['otro', 'Otro']] as const;

export function Register() {
  useTitulo('Crear cuenta');
  const { busy, entrar } = useEntrar();
  const [rubro, setRubro] = useState('restaurante');
  const [asistido, setAsistido] = useState(true);
  return <Marco titulo="Crea la cuenta de tu cocina" bajada="Menos de 10 minutos. Para compradores es gratis." lado={LADO_COMPRADOR}>
    <form className="space-y-3" onSubmit={(e) => { const d = datos(e); entrar('/register', { ...d, business_category: rubro, assistance: asistido }); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tu nombre"><input className="control" name="name" required minLength={2} maxLength={80} autoComplete="name" /></Field>
        <Field label="Nombre del negocio"><input className="control" name="business" required minLength={2} maxLength={100} autoComplete="organization" /></Field>
      </div>
      <div>
        <p className="mb-1 text-[13px] font-semibold">Rubro</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rubro">
          {RUBROS.map(([id, t]) => <button key={id} type="button" role="radio" aria-checked={rubro === id} onClick={() => setRubro(id)}
            className={cx('min-h-[36px] rounded-full border px-3.5 text-[13px] font-semibold', rubro === id ? 'border-mallki-600 bg-mallki-600 text-blanco' : 'border-linea text-piedra hover:text-tinta')}>{t}</button>)}
        </div>
      </div>
      <Field label="Correo"><input className="control" type="email" name="email" required maxLength={180} autoComplete="username" /></Field>
      <Field label="Contraseña" hint="Al menos 8 caracteres"><input className="control" type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></Field>
      <label className="flex cursor-pointer items-start gap-3 rounded-tarjeta bg-mallki-50 p-3">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-mallki-600" checked={asistido} onChange={(e) => setAsistido(e.target.checked)} />
        <span><span className="block font-semibold">Quiero que me acompañen en mi primer pedido</span><span className="block text-[12.5px] text-piedra">Una persona te contacta por chat, WhatsApp o llamada. Puedes cambiarlo cuando quieras.</span></span>
      </label>
      <button className="btn-primario btn-grande w-full" disabled={busy}>Crear cuenta</button>
      <p className="text-center text-[12px] text-piedra">Es un prototipo: usa datos ficticios.</p>
    </form>
    <p className="mt-3 text-center text-[13px]"><Link to="/acceso" className="enlace">Ya tengo cuenta</Link></p>
  </Marco>;
}

export function RegisterSupplier() {
  useTitulo('Vender en Mallki');
  const { busy, entrar } = useEntrar();
  const [categoria, setCategoria] = useState('abarrotes');
  return <Marco titulo="Vende en Mallki" bajada="Envías tu solicitud, publicas tu catálogo y Éxito del Proveedor verifica cinco puntos antes de abrir tus ventas."
    lado={<Argumentos items={[
      { icono: <PackagePlus size={17} />, titulo: 'Publicas con tus palabras', texto: 'El sistema reconoce tus productos y los une al código estándar.' },
      { icono: <Scale size={17} />, titulo: 'Compites por precio y servicio', texto: 'Nadie paga por aparecer primero.' },
      { icono: <ClipboardCheck size={17} />, titulo: 'Comisión de 2.5 %, siempre', texto: 'Solo sobre lo entregado conforme, sin flete. El comprador te paga directo.' },
    ]} />}>
    <form className="space-y-3" onSubmit={(e) => { const d = datos(e); entrar('/register-supplier', { ...d, category: categoria }); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tu nombre"><input className="control" name="name" required minLength={2} maxLength={80} autoComplete="name" /></Field>
        <Field label="Empresa"><input className="control" name="business" required minLength={2} maxLength={100} autoComplete="organization" /></Field>
        <Field label="RUC" hint="11 dígitos"><input className="control" name="ruc" inputMode="numeric" pattern="[0-9]{11}" required maxLength={11} /></Field>
        <Field label="Teléfono"><input className="control" name="phone" type="tel" required minLength={7} maxLength={24} autoComplete="tel" /></Field>
      </div>
      <div>
        <p className="mb-1 text-[13px] font-semibold">Categoría que vendes</p>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Categoría">
          {([['abarrotes', 'Abarrotes secos'], ['envases', 'Envases y empaques']] as const).map(([id, t]) => <button key={id} type="button" role="radio" aria-checked={categoria === id} onClick={() => setCategoria(id)}
            className={cx('min-h-[44px] rounded-control border text-[13.5px] font-semibold', categoria === id ? 'border-mallki-600 bg-mallki-50 text-mallki-700' : 'border-linea text-piedra')}>{t}</button>)}
        </div>
      </div>
      <Field label="Correo"><input className="control" type="email" name="email" required maxLength={180} autoComplete="username" /></Field>
      <Field label="Contraseña" hint="Al menos 8 caracteres"><input className="control" type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></Field>
      <button className="btn-primario btn-grande w-full" disabled={busy}>Enviar solicitud</button>
    </form>
    <p className="mt-3 text-center text-[13px]"><Link to="/acceso" className="enlace">Ya tengo cuenta</Link></p>
  </Marco>;
}
