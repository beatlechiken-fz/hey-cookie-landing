# Hey Cookie — Landing

App web para una repostería artesanal. Tiene tres zonas bien separadas: **pública** (website), **admin** (gestión interna) y **club** (programa de lealtad / tienda en línea para clientes).

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Framework | Next.js 16 (App Router) |
| Lenguaje | TypeScript 5 (strict) |
| Base de datos | Supabase (PostgreSQL) |
| Auth | NextAuth.js 4 — JWT strategy, 8h maxAge |
| i18n | next-intl 4 — locales: `es` (default), `en` |
| UI | TailwindCSS 4, Framer Motion 12, Swiper 12, Sass |
| Estado | Zustand 5 (carrito con `persist`) |
| Email | Resend 6 |
| Notificaciones | Telegram Bot API |
| Passwords | bcryptjs (salt 12) |
| Protección de rutas | `proxy.ts` en el Edge (Next.js middleware) |

---

## Arquitectura de capas (Clean Architecture)

Cada módulo sigue la misma estructura. El flujo siempre va en una sola dirección:

```
Component / Hook UI
  ↓
API Route (/api/...)
  ↓
UseCase (lógica de negocio)
  ↓
Repository Impl
  ↓
Datasource (Supabase)
```

```
modules/[nombre]/
├── domain/
│   ├── entities/        # Interfaces puras (modelos + DTOs)
│   ├── repositories/    # Interfaces abstractas de repositorios
│   └── usecases/        # Clases con método execute() — una clase por operación
├── data/
│   ├── datasources/     # Implementación directa a Supabase
│   └── repositories/    # Implementa la interfaz, inyecta el datasource
└── presentation/
    ├── components/      # Componentes React (PascalCase)
    ├── hooks/           # Custom hooks de UI (useFetch, paginación, etc.)
    └── store/           # Zustand stores (si aplica)
```

**Naming conventions:**
- Entities: `Nombre.entity.ts`
- Repository interface: `Nombre.repository.ts`
- Repository impl: `Nombre.repository.impl.ts`
- UseCase: `Nombre.usecase.ts`
- Datasource: `NombreSupabase.datasource.ts`
- Hooks: `use[CamelCase].ts`
- Components: `PascalCase.tsx`
- BD: `snake_case` para tablas y columnas

---

## Módulos

### Zona pública (`app/[locale]/`)
Rutas sin protección, accesibles a cualquiera.

| Ruta | Módulo | Descripción |
|------|--------|-------------|
| `/` | `home` | Landing page, hero, galería de cookies, contacto |
| `/cake` | `cake` | Catálogo de pasteles |
| `/quote` | `quote` | Cotizador interactivo de pasteles personalizados |
| `/orders` | `orders` | Flujo de compra rápida (carrito Zustand) |
| `/desserts` | — | Postres |
| `/jelly` | — | Gelatinas |
| `/other` | — | Otros productos |
| `/beneficios` | `beneficios` | Dúos de viernes, beneficios de la cuenta (cashback, cupones, pedidos) y descuento de cumpleaños (clientes: el % del beneficio `cumpleanos`; primera compra: 15%; se pide por WhatsApp comprobando la fecha). Los banners con foto usan `core/components/promo-banner/PromoBanner` |
| `/navidad` | `cake` | Menú de la temporada activa (Navidad) |

**Temporada activa** (`core/data/temporada.ts` → `TEMPORADA`): define la colección (`productos.coleccion`), su página, su PDF (`public/menus/`) y su tono (`noche` | `pino`). Sus productos activos salen en una franja especial en la home, `/cake`, `/desserts`, `/jelly` y su página propia, con su precio fijo; cada card abre el mismo configurador del catálogo (`ProductoModal`, o `CookieModal` para galletas) para agregarlo al carrito. Para apagarla: `TEMPORADA = null` y desactivar sus productos. Fuente del PDF navideño: `docs/menus/menu-navidad-2026.html`.

### Zona admin (`app/[locale]/admin/`)
Solo `role: "admin"`. Login en `/admin`.

**Raws (Materias primas):**
- `bizcochos` — cuerpo del pastel, M2M con `ingredientes`
- `coberturas` — frosting/ganache, M2M con ingredientes, sabores propios
- `jarabes` — rellenos, M2M con ingredientes, sabores propios
- `insumos` — ingredientes base (costo por unidad mínima)
- `empaques` — cajas/envolturas (con soporte de imágenes)
- `licores` — alcohol para rellenos

**Store (Tienda):**
- `productos` — catálogo (líneas: sweet/fitness/healthy), precios calculados por tamaño. `activo` = se muestra en la landing (los inactivos solo se ven en el admin); `eliminado` = soft delete, no sale en ningún lado. `coleccion` es solo una etiqueta interna de temporada
  - **Bloques de la receta**: cada ingrediente de `productos.ingredientes_base` (JSONB) puede llevar `bloque` (subproducto, ej. "Gelatina de leche"); sin bloque = lista simple. Solo organiza (no cambia costos): se editan en `RecetaBaseEditor` y la comanda (visor y PDF) los agrupa con `agruparPorBloque`. Un mismo ingrediente puede repetirse, así que nunca usar `ingredienteId` como llave de la línea
  - **Factores de escala**: `resolverFactoresProducto` es la única fuente para costo y comanda. `factorBase` escala la receta; `factorOpciones` escala coberturas, rellenos, jarabe, toppings y licor, y el factor propio de cada cobertura/relleno se multiplica encima. La orden no guarda estos factores: se leen del producto actual, así que cambiarlos en un producto cambia la comanda de sus pedidos abiertos
  - **Precios: misma fórmula en admin y sitio** (todo en `modules/admin/store/domain`, nunca recalcular en un componente):
    - Catálogo (incl. galletas): `precioVentaProducto` / `precioPublicoProducto` → precio fijo del tamaño (o del producto); si no hay, el sugerido redondeado al siguiente múltiplo de $5
    - Configuradores (`ProductoModal` del sitio y `ProductoConfiguradorModal` del admin): `precioVentaConfigurado` / `precioFijoAjustado` → el precio fijo vale para la configuración por defecto (opciones por defecto, medida base o el tamaño al que pertenece ese precio); si cambian diámetro, tamaño u opciones se escala en la misma proporción que el sugerido y se redondea a $5. Sin cambios = el precio de la tarjeta. "Sin cambios" se decide por características (`esConfiguracionDelPrecioFijo` / `huellaOpciones`: mismas opciones sin importar orden ni filas vacías, medida base y el tamaño del precio), no por costo, así que con las características por defecto SIEMPRE sale el precio fijo aunque cambien los costos. Las galletas (`CookieModal`) no se personalizan: siempre su precio fijo
    - Pastel armado: `calcularCostoPastel` + `cargosPastelArmado(canal)` → decoración `CARGO_DECORACION` ($50) en ambos; empaque `CARGO_EMPAQUE_SITIO` ($30) solo en pedidos del sitio (también al editarlos en el admin)
    - Gelatina armada: `calcularCostoGelatina` (incluye la decoración); el sitio suma su empaque
    - Servicio a domicilio: `COSTO_ENVIO_DOMICILIO` ($30), solo en el carrito del sitio y solo si el cliente lo elige
    - Kit de galletas para decorar (admin, `KitGalletasConfiguradorModal`): solo se eligen galletas, toppings y empaques. Masa, royal y reglas (mínimo/máximo de galletas, mano de obra mínima, gramos máx. por manga, insumo de la manga) viven en la BD — `kit_galletas_recetas` + `kit_galletas_receta_ingredientes` (cantidades para `rinde_galletas`) y `kit_galletas_config` (una fila) — y se editan en Materias primas → Kit de galletas. `resumenKit` / `calcularCostoKitGalletas` escalan las recetas; la partida guarda `tipo: "kit-galletas"` y la comanda lee el recetario actual (cambiarlo cambia la comanda de kits abiertos)
  - **Promos** (`productos.promo`, JSONB; lógica en `Promocion.entity.ts`): paquete `{cantidad, precio, dias}` o dúo `{duo: clasica|premium|brownie, dias}`. Los dúos se combinan entre grupos y su precio sale de `PRECIOS_DUO`; se descuentan en carrito y orden solo en sus días (hora de CDMX) y solo si el producto va tal cual (sin extras ni cambios). Al abrir el carrito (sitio y admin) `usePromosCarrito` pone al día la promo de cada producto
  - **Banner de dúos en la home** (`PromoDuoBanner`, bajo la temporada): toma los precios de `PRECIOS_DUO` y solo sale si hay galletas sweet activas con promo de dúo
  - **Fotos en el sitio**: usar siempre `core/components/product-image/ProductImage` (no `next/image` directo: el optimizador de Vercel tiene cuota y al agotarse rompe las fotos). Pide la copia WebP del ancho que toca (`urlFoto`: 160/480/960/1600, guardada como `<original>.w480.webp`), luego la original y luego un respaldo
  - **Subir fotos**: toda ruta de subida usa `core/helpers/subirFoto` (convierte a WebP y crea las copias). Imagen nueva en `public/img` o fotos subidas por fuera del admin: correr `node --env-file=.env scripts/optimizar-fotos.mjs` y hacer commit de las copias
  - **Pedidos del sitio en el admin**: "Arma tu pastel", pasteles del catálogo y galletas se editan en los configuradores del admin (`OrdenDetailCard`); al guardar se conserva lo que el configurador no edita (datos, notas, `fotoRef`, `compartir`, `tipo`). "Arma tu gelatina" no se edita
- `ordenes` — pipeline de estados: `cotizacion → en_proceso → listo_entregar → pagado → entregado | cancelado`
  - **Fotos de referencia**: al crear una orden/cotización desde el carrito del admin se pueden subir hasta 2 fotos (`POST /api/admin/ordenes/upload-foto` → bucket `referencias-pedidos/ordenes/`); se guardan en `ordenes.fotos_referencia` (`text[]`, check ≤ 2) y solo se muestran en la comanda (visor y PDF) si existen
  - **Pruebas** (pestaña propia en Órdenes): status `test`, único e inmutable. Se arman con el mismo carrito del admin en modo prueba (`useCartDrawerAdmin.modo = "prueba"`) → `POST /api/admin/ordenes/pruebas`. Sin cliente, entrega, cupones ni descuentos (total = subtotal); llevan `fecha_realizacion` y observaciones. No cuentan en finanzas, inventario, cashback ni dashboard; el listado general las excluye salvo `?statuses=test`. Solo se ve/descarga su comanda
- `clientes` — contactos + historial + cupones; cada cliente tiene `qr_token` persistente (tarjeta del club)
- `cupones` — descuentos (% o monto fijo), asignables por cliente; todo "beneficio" (incluso un regalo) se modela como un cupón
- `beneficios` / `beneficio_otorgamientos` — reglas automáticas (ej. cumpleaños: genera cupón + regalo) y su historial de otorgamientos, uno por cliente por año
- `finanzas` — movimientos, compras, resumen por período

### Zona club (`app/[locale]/club/`)
Solo `role: "user"`. Login en `/club/login`. Programa de lealtad: cashback, cupones/beneficios y conteo de compras.

| Ruta | Descripción |
|------|-------------|
| `/club/login` | Login público (tabla `user_accounts`) |
| `/club/signin` | Registro público (acepta `?email=&telefono=&nombre=` para prellenar) |
| `/club/dashboard` | Cashback, beneficios, compras y pedidos del cliente |
| `/club/qr/[token]` | Aterrizaje del QR de la tarjeta del club — resuelve a dónde mandar al cliente (ver abajo) |
| `/club/qr-invalido` | Token de QR no encontrado |

**QR persistente por cliente** (`clientes.qr_token`, generado solo, único): al escanear `/club/qr/[token]`,
1. si ya hay sesión de club activa → directo a `/club/dashboard`;
2. si no, y el email del cliente ya tiene cuenta en `user_accounts` → a `/club/login?email=...`;
3. si no tiene cuenta → a `/club/signin?email=...&telefono=...&nombre=...`.

El admin puede ver/descargar/regenerar el QR de cada cliente desde su ficha (`ClienteClubQrSection`).

**Beneficios automáticos** (sección "Beneficios" del admin, antes "Cupones"): cada tipo (ej. `cumpleanos`) vive en la tabla `beneficios` con su `config` (porcentaje, descripción del regalo, días de vigencia) y se activa/desactiva ahí mismo. Se disparan por `GenerarCumpleanosBeneficioUseCase`, llamado por:
- Vercel Cron diario (`vercel.json` → `/api/cron/beneficios-cumpleanos`, protegido con `CRON_SECRET`);
- un botón manual en el admin (mismo resultado, de respaldo).

Un cliente nunca recibe el mismo beneficio dos veces en el mismo año (`beneficio_otorgamientos` lo evita).

---

## Autenticación

Un solo handler NextAuth en `/api/auth/[...nextauth]` con **dos providers**:

| Provider ID | Tabla | Role en JWT |
|-------------|-------|------------|
| `admin-credentials` | `admin_users` | `"admin"` |
| `user-credentials` | `user_accounts` | `"user"` |

**Helpers en `core/helpers/auth.ts`:**
- `getAdminSession()` — verifica sesión y `role === "admin"`, retorna `null` si no aplica
- `getUserSession()` — verifica sesión y `role === "user"`, retorna `null` si no aplica

**Esquema mínimo de ambas tablas:**
```sql
-- admin_users / user_accounts
id            uuid primary key default gen_random_uuid()
email         text unique not null
name          text not null
password_hash text not null   -- bcrypt salt 12
created_at    timestamptz default now()
```

---

## Protección de rutas — `proxy.ts`

Corre en el Edge. Reglas en orden:

| Path | Regla |
|------|-------|
| `/api/auth/*` | Siempre público (NextAuth) |
| `/admin` (exacto) | Público (login admin) |
| `/club/login`, `/club/signin`, `/club/qr-invalido` | Público |
| `/club/qr/*` | Siempre público (resuelve a dónde mandar al cliente) |
| `/api/admin/*` | Requiere `token.role === "admin"` → 401 si no |
| `/api/club/*` | Requiere `token.role === "user"` → 401 si no |
| `/api/cron/*` | Público — protegido con su propio `CRON_SECRET`, no por sesión |
| `/api/*` (otros) | Requiere cualquier token válido |
| `/admin/*` | Requiere `token.role === "admin"` → redirect a `/[locale]/admin` |
| `/club/*` | Requiere `token.role === "user"` → redirect a `/[locale]/club/login` |

El proxy preserva el locale en los redirects.

---

## Internacionalización (i18n)

- Locales: `["en", "es"]`, default `"es"`
- Archivos de mensajes: `messages/es.json`, `messages/en.json`
- Configuración: `i18n/routing.ts`, `i18n/request.ts`, `i18n/navigation.ts`

Todas las rutas van prefijadas con el locale: `/es/admin`, `/en/club/login`, etc.

**En server components:**
```ts
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
const locale = await getLocale();
redirect({ href: "/ruta", locale });
```

**En client components:**
```ts
import { useLocale } from "next-intl";
const locale = useLocale();
// usar `/${locale}/ruta` para construir URLs con prefijo correcto
```

---

## Supabase — Tablas principales

**Materias primas:**
`ingredientes`, `bizcochos`, `bizcocho_ingredientes`, `coberturas`, `cobertura_ingredientes`, `sabores_cobertura`, `jarabes`, `jarabe_ingredientes`, `sabores_jarabe`, `licores`, `empaques`

**Store:**
`productos`, `ordenes`, `orden_items`, `clientes`, `cupones`, `cupon_clientes`, `cashback_movimientos` (libro de cashback: 3% de cada orden pagada; el saldo es la suma de `monto`; se usa con la función `cashback_aplicar_a_orden`), `beneficios`, `beneficio_otorgamientos`

**Finanzas:**
`finanzas_registros`, `finanzas_movimientos`, `finanzas_compras`

**Kit de galletas:**
`kit_galletas_recetas`, `kit_galletas_receta_ingredientes`, `kit_galletas_config`

**Auth:**
`admin_users`, `user_accounts`

**Otros:**
`quotes` (cotizaciones)

---

## Variables de entorno

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # Solo servidor — bypasea RLS
NEXTAUTH_SECRET=                # openssl rand -base64 32
NEXTAUTH_URL=                   # http://localhost:3000 en dev
RESEND_API_KEY=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
MONGODB_URI=                    # Conexión disponible (uso secundario)
CRON_SECRET=                    # Protege /api/cron/* (Vercel Cron la manda sola en producción)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY= # Opcional: sugerencias de dirección (Maps JavaScript API + Places API New, restringida por referer). Sin ella, texto libre
```

**Clientes Supabase en `core/helpers/supabase.ts`:**
- `supabase` — anon key, para cliente (RLS activo)
- `getSupabaseAdmin()` — service role, solo servidor (bypasea RLS)

---

## Comandos

```bash
npm run dev      # Desarrollo (puerto 3000)
npm run build    # Build de producción
npm run lint     # ESLint
```

**Dependencias:** Vercel instala con pnpm (`pnpm-lock.yaml`, congelado). Al agregar o cambiar una con npm, correr también `npx pnpm@10 install --lockfile-only` y subir los dos lockfiles; si no, el despliegue falla.

---

## Estructura de carpetas clave

```
landing/
├── app/
│   ├── [locale]/
│   │   ├── page.tsx              # Home
│   │   ├── admin/                # Zona admin
│   │   │   ├── page.tsx          # Login admin
│   │   │   ├── layout.tsx
│   │   │   └── dashboard/
│   │   │       ├── raws/         # Materias primas
│   │   │       └── store/        # Tienda admin
│   │   └── club/                 # Zona club (antes "user") — login/signin/dashboard/qr
│   │       ├── layout.tsx
│   │       ├── login/page.tsx
│   │       ├── signin/page.tsx
│   │       ├── dashboard/page.tsx
│   │       └── qr/[token]/page.tsx
│   └── api/
│       ├── auth/[...nextauth]/   # Handler único NextAuth
│       ├── admin/                # APIs protegidas admin
│       ├── club/                 # APIs protegidas club (role "user")
│       └── cron/                 # Jobs programados (Vercel Cron), auth por CRON_SECRET
├── modules/                      # Lógica por zona/feature — "user" aquí es solo
│   │                             # organización interna de código, no la URL (esa es /club)
│   ├── admin/
│   │   ├── auth/
│   │   ├── raws/                 # Materias primas
│   │   └── store/                # Productos, órdenes, clientes, beneficios
│   ├── home/
│   ├── cake/
│   ├── quote/
│   ├── orders/
│   └── user/
│       └── auth/
├── core/
│   ├── helpers/                  # auth.ts, supabase.ts, funciones utilitarias
│   ├── types/                    # next-auth.d.ts, general.ts
│   ├── hooks/                    # Hooks globales
│   ├── data/                     # Datos estáticos del frontend
│   ├── assets/                   # Icons, Images, Videos
│   └── components/               # Componentes compartidos (AppBar, Footer, etc.)
├── i18n/                         # Configuración next-intl
├── messages/                     # Traducciones JSON
├── proxy.ts                      # Middleware Edge (protección de rutas)
└── CLAUDE.md
```
