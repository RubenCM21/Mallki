# Mallki, versión 2

Marketplace B2B para cocinas (MYPE gastronómicas) y proveedores de abarrotes secos y envases de Lima Centro. Proyecto académico de la Facultad de Ingeniería Industrial y de Sistemas de la UNI, curso de Modelo del Sistema Viable.

Propósito: **que ningún negocio gastronómico vuelva a comprar a ciegas.**

Los negocios, personas, precios, pedidos y registros son ficticios. Las señales de mercado citan su fuente y fecha.

> La demo publicada en `mallki-demo.petite-abastecimiento-t2.workers.dev` sigue mostrando la versión anterior hasta que alguien despliegue esta.

## Probarlo en tu computadora

Necesitas Node.js 22.12 o superior. En PowerShell o en cualquier terminal, dentro de esta carpeta:

```powershell
npm ci
npm run demo:nueva
npm run build
npm run dev -- --port 8787
```

Abre `http://127.0.0.1:8787`.

- `npm run demo:nueva` borra la base **local**, la crea de nuevo y la llena con datos de ejemplo. Cierra `npm run dev` antes de ejecutarlo.
- **Ejecútalo el mismo día de la exposición.** Los datos se fechan desde ese momento: las ofertas vencen a los 7 días y una entrega sin verificar queda conforme a las 48 horas.
- La primera vez se crean `.dev.vars` y `.demo-credentials-local.json`. No los compartas ni los subas a Git.

## Cuentas de prueba

Las contraseñas están en `.demo-credentials-local.json` (o `.demo-credentials-remoto.json` en la nube). Todos los correos terminan en `@mallki.example`.

| Cuenta | Quién es | Sirve para mostrar |
| --- | --- | --- |
| `sumaq` | Cocina (Pollería Sumaq) | Catálogo, carrito, pedidos, recepción, reclamos, Predictivo Beta |
| `qhapaq` | Proveedor con Plan Predictivo | Pedidos, lotes, saldo y el Predictivo completo |
| `inti` | Proveedor en plan Gratis | Publicar productos con homologación automática |
| `wayna`, `killa`, `pacha` | Proveedores en plan Gratis | Ofertas del comparador |
| `ayni` | Proveedor en revisión | Curaduría |
| `inkari` | Proveedor pendiente de alta | Las cinco verificaciones antes de aprobar |
| `f1` a `f5` | Fundadores | Las acciones del equipo: cada uno decide en su sistema |
| `gestion` | Equipo sin número de fundador | Mira el panel, pero no toma decisiones |

| Fundador | Rol | Sondeos que ejecuta (S3*) |
| --- | --- | --- |
| F1 | Éxito del Comprador (U1) | 1 |
| F2 | Éxito del Proveedor (U2) | 2 |
| F3 | Analítica y Riesgo de Mercado (U3) | 5 |
| F4 | Servicios compartidos | 3 y 7 |
| F5 | Sistema 3, gestión y recursos | 4 y 6 |

Se permiten 30 ingresos o registros cada 10 minutos desde una misma red.

## Recorrido corto

1. **Cocina (`sumaq`).** Catálogo, abre un producto, «¿Por qué aparece aquí?», «Ficha de despacho», agrega al carrito y confirma.
2. **Proveedor (el que recibió el pedido).** Acepta, registra lote y vencimiento, marca listo, sale a reparto, entregado.
3. **Cocina.** «Verificar recepción», anota un bulto dañado, registra el pago de lo aceptado. El reclamo se abre solo.
4. **Fundador 1.** «Reclamos y quejas», resuelve el caso.
5. **Proveedor.** «Saldo y comisión»: el cargo es 2.5 % de lo aceptado, sin flete.
6. **Fundadores.** Sala de mando, Indicadores, Sondeos, Entorno y Señal algedónica.

Cada cuenta tiene «Guía paso a paso» en el menú y un recorrido guiado en pantalla.

## Reglas principales

- Comisión única de **2.5 %** al proveedor sobre lo entregado conforme, sin flete. No hay periodos sin comisión.
- La cocina paga directo al proveedor. Mallki no guarda dinero.
- Dos planes: **Gratis** y **Predictivo** (S/ 129 al mes para proveedores; Beta sin costo para cocinas).
- Nadie paga por aparecer primero. El orden se explica con razones a favor y en contra.
- Un precio sirve 7 días. Si no se confirma, sale del comparador.
- Producto fuera del catálogo: el proveedor lo propone en «Publicar productos»; el equipo crea la ficha en Gestión, Catálogo («Crear ficha nueva») o la une a una existente, y recién entonces se publica el precio. No cuenta en la meta de cobertura de los 24 productos ancla.
- Plan B: si un insumo que la cocina usa sube 15 % o más en 13 semanas, recibe un aviso para buscar respaldo.
- Los valores de las reglas están en `src/shared/reglas.ts` y `src/shared/gobierno.ts`.

## Rutas

Todas empiezan con `/#`.

| Quién | Rutas |
| --- | --- |
| Visitante | `/catalogo`, `/catalogo/:id`, `/proveedores/:id`, `/planes`, `/identidad`, `/guia`, `/acceso`, `/registro`, `/registro-proveedor` |
| Cocina | `/inicio`, `/carrito`, `/pedidos`, `/conviene`, `/mancha`, `/predictivo`, `/alertas`, `/ayuda` |
| Proveedor | `/proveedor` y dentro de ella `publicar`, `ofertas`, `pedidos`, `saldo`, `manchas`, `predictivo`, `desempeno`, `condiciones` |
| Equipo | `/gestion` y dentro de ella `mi-rol`, `proveedores`, `catalogo`, `pedidos`, `reclamos`, `atencion`, `campanas`, `manchas`, `coordinacion`, `indicadores`, `recursos`, `finanzas`, `sondeos`, `entorno`, `identidad`, `algedonico`, `avisos` |

## Cómo está hecho

```text
Navegador (React 19, TypeScript, Vite, Tailwind)
        │ HTTPS, mismo origen
Cloudflare Worker: server/index.mjs reparte las rutas; cron cada 15 minutos
        │ binding DB
Cloudflare D1 (SQLite): migrations/0001 a 0029
```

| Carpeta | Contenido |
| --- | --- |
| `src/buyer`, `src/supplier`, `src/admin`, `src/common` | Pantallas por rol |
| `src/shared` | Reglas que usan a la vez el servidor y las pantallas |
| `src/ui`, `src/shell` | Componentes, menú, ayuda y recorrido guiado |
| `server` | API: compra, catálogo, gobierno (S2 a S5), alertas, predictivo |
| `scripts` | Datos de demostración |
| `tests` | Pruebas de reglas y de recorrido completo |

El plan gratuito de D1 admite 50 consultas por petición. `server/lote.mjs` agrupa las lecturas simultáneas; la petición más pesada medida usa 37.

## Plan Predictivo: de dónde salen los datos

- **En vivo:** tipo de cambio (BCRP), lluvia y temperatura del mar (Open-Meteo) y noticias de transporte (GDELT). Se consultan solas cada 6 horas, o cuando el equipo lo pide.
- **Curadas:** señales con fuente y fecha en `src/shared/mercado.ts`. Hay que actualizarlas a mano.
- **Transacciones:** compras y precios dentro de Mallki (en la demo, ficticios).
- Las recomendaciones salen de reglas que se pueden leer y explicar. **No usa inteligencia artificial generativa.**

Dos cosas por revisar:

1. Las fuentes en vivo **no se pudieron comprobar desde el entorno donde se construyó esta versión**. Después de desplegar, entra con `f3`, abre «Entorno y propuestas» y pulsa «Consultar fuentes ahora». Si una falla, la pantalla lo dice y se conserva lo último obtenido.
2. El acceso gratuito de Open-Meteo es para uso no comercial. Si Mallki llega a cobrar, necesita su suscripción.

## Publicar en Cloudflare

Usa una **base nueva**. Sobre la base anterior las migraciones corren sin error, pero las ofertas antiguas quedan sin marca, lote ni stock y la demostración se ve incompleta. La base anterior queda como respaldo.

1. Inicia sesión: `npx wrangler login`.
2. Crea la base: `npx wrangler d1 create mallki-demo-v2`.
3. En `wrangler.jsonc`, cambia `database_name` y `database_id` por los que muestra el paso anterior. El `binding` sigue siendo `DB`.
4. Aplica las migraciones: `npx wrangler d1 migrations apply DB --remote`.
5. Carga los datos. Necesitas el mismo `AUTH_PEPPER` que tiene el Worker. Si ya no lo recuerdas, genera uno nuevo y guárdalo como secreto con `npx wrangler secret put AUTH_PEPPER`.

   ```powershell
   $env:AUTH_PEPPER='el-mismo-valor-del-Worker'
   npm run db:seed -- --remote
   ```

   Para conservar las contraseñas de la versión anterior, copia antes su `.demo-credentials-remoto.json` en esta carpeta.
6. Publica: `npm run build` y `npx wrangler deploy`.

Si siembras varios días antes de exponer, renueva las ofertas con `npm run db:seed -- --remote --refresh-offers`.

### Variables

| Variable | Para qué |
| --- | --- |
| `AUTH_PEPPER` (secreto) | Protege las contraseñas. Ejemplo en `.dev.vars.example` |
| `WHATSAPP_MALLKI` | Número de atención con código de país y sin `+`. Sin él, la ayuda registra la consulta y el equipo la responde dentro de Mallki |
| `DEMO_RESET_ENABLED` | `"true"` permite que el equipo reinicie el escenario de demostración |

## Pruebas

```powershell
npm run typecheck
npm run test:domain
npm test
```

`npm test` necesita Google Chrome y el servidor abierto en el puerto 8787. Crea cuentas y pedidos de prueba: después ejecuta `npm run demo:nueva`.

## Alcance de la demo

Es un prototipo. No hay pasarela de pago, comprobante electrónico ni integración con la API de WhatsApp. La verificación de RUC y registro sanitario la marca una persona del equipo. Las cifras son de ejemplo y no prueban demanda real.
