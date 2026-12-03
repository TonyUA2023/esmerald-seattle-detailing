# Esmerald Apex Mobile Detailing

Sitio web (Next.js 16) + sistema de gestión interno con MySQL.

## Qué incluye

**Sitio público**
- **Fast booking** (modal en todo el sitio y página `/book`): ZIP → vehículo y paquete → primer horario libre ya seleccionado → nombre, correo y dirección (teléfono opcional). Precios y disponibilidad en vivo desde la base de datos.
- **Contacto sin teléfono**: chatbot ("Chat with us"), reserva online y correo. El chatbot lleva a la reserva con un clic.
- **Solo Greater Seattle, WA**: el ZIP se valida en el navegador y en el servidor (por ejemplo, Nueva York se rechaza con un mensaje claro).
- **Páginas por zona**: `/locations` (mapa + verificador de ZIP) y 31 páginas `/locations/wa/<ciudad>` con barrios, ZIPs, precios, mapa y FAQ. Las ciudades se editan en `src/data/locations.ts`.
- Confirmación por correo: la cita queda *Pendiente* y el cliente recibe un enlace para confirmarla (vigente 72 h). Al confirmar pasa a *Confirmada*, se crea el evento en **Google Calendar** y se envía el correo final con botón "Añadir a mi Google Calendar".
- Un mismo correo puede reservar las veces que quiera (los clientes se agrupan por correo, sin bloquear).
- Protección contra errores: precios recalculados en el servidor, horarios ocupados bloqueados según la duración del paquete (sin doble reserva, incluso con dos clientes a la vez), validación de datos, límite de intentos, campo trampa anti-bots, y si la base de datos falla la solicitud se envía por correo para no perder el cliente.
- SEO: metadatos por página, Open Graph / Twitter cards con imagen generada (por ciudad), datos estructurados schema.org (AutoWash, servicios con precios, breadcrumbs), sitemap con imágenes, robots, manifest, enlaces a redes sociales configurables.

**Panel de administración (`/admin`)**
- Dashboard general: citas de hoy, pendientes, ingresos del mes vs. mes anterior, ticket promedio, clientes, tasa de cancelación, ingresos por mes, citas por estado, paquetes y tamaños más reservados, próximas citas y reservas recientes.
- Citas: listado con filtros, detalle, confirmar, completar, no asistió, cancelar (con aviso por correo), reprogramar/editar, reenviar enlace de confirmación, sincronizar con Google Calendar, crear citas manuales (teléfono/WhatsApp).
- Clientes: búsqueda, alta/edición/baja, historial y total gastado.
- Paquetes, precios por paquete y tamaño de vehículo (tabla editable con ajuste masivo %), tamaños de vehículo y extras (add-ons).
- Configuración: capacidad (vans simultáneas), anticipación mínima, días máximos, estado de integraciones y cambio de contraseña.

## Puesta en marcha

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Crea una base de datos MySQL 8+ (o MariaDB 10.6+) vacía.
3. Copia `.env.example` a `.env.local` y completa al menos `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `BREVO_API_KEY`.
4. Crea las tablas, carga el catálogo inicial (desde `src/data/*.json`) y el usuario admin:
   ```bash
   npm run db:setup
   ```
   Es seguro ejecutarlo varias veces: no borra datos.
5. Arranca:
   ```bash
   npm run dev
   ```
   Sitio: http://localhost:3000 · Panel: http://localhost:3000/admin

## Despliegue con Docker (producción)

El proyecto se despliega con el `Dockerfile` incluido (ya no se usa Nixpacks). En tu plataforma (Coolify, Railway, Render, Dokploy, un VPS…) elige **Dockerfile** como método de build y expón el puerto **3000**.

- **Variables de entorno de ejecución** (en la plataforma): `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `BREVO_API_KEY`, `COMPANY_EMAIL`, `EMAIL_SENDER` y las `GOOGLE_*` de Calendar.
- **Variables `NEXT_PUBLIC_*`**: se incrustan al construir, así que van como *build args* (por ejemplo `NEXT_PUBLIC_SITE_URL`, las URLs de redes sociales o `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`). Todas tienen valores por defecto seguros.
- **Base de datos**: al arrancar, el contenedor ejecuta automáticamente `db:setup` (crea/actualiza tablas, carga el catálogo inicial y el usuario admin). Es idempotente; para desactivarlo usa `RUN_DB_SETUP=false`. Si la base no responde, el sitio arranca igual con el catálogo de respaldo.
- **Salud**: `GET /api/health` (lo usa el `HEALTHCHECK` de la imagen) devuelve `{"status":"ok","database":"ok"}`.

Construir y ejecutar a mano:

```bash
docker build -t esmerald-detailing --build-arg NEXT_PUBLIC_SITE_URL=https://esmeraldseattledetail.com .
```

```bash
docker run -d -p 3000:3000 --env-file .env.production --name esmerald esmerald-detailing
```

**Coolify**: Build Pack = **Dockerfile**, puerto 3000. La base de datos se crea aparte como recurso MySQL del mismo proyecto y su URL interna va en `DATABASE_URL`.

### Migración manual (SQL)
`database/migration.sql` crea todas las tablas e inserta el catálogo completo: 4 categorías, 3 tamaños de vehículo, 12 servicios con su precio por tamaño, extras y ajustes. Es idempotente (se puede ejecutar varias veces) y **reescribe los precios del catálogo** con los de `src/data/services.json`; no toca clientes ni citas.

Desde la terminal de la app en Coolify (no necesita el cliente `mysql`, usa `DATABASE_URL`):

```bash
node scripts/run-migration.mjs
```

O desde un equipo con el cliente `mysql`:

```bash
mysql -u esmerald_app -p esmerald_detailing < database/migration.sql
```

Se regenera con `npm run db:migration-sql` cuando cambias `src/data/services.json` o `src/data/categories.json`. Después, los precios y categorías se gestionan desde el panel (`/admin/packages` y `/admin/categories`).

### Google Calendar
Usa una cuenta de servicio (sin pantallas de OAuth). Los pasos están en `.env.example`. Lo esencial: compartir el calendario del negocio con el correo de la cuenta de servicio con permiso **"Hacer cambios en eventos"**.

### Correo
Usa la API transaccional de Brevo (`BREVO_API_KEY`). El remitente (`EMAIL_SENDER`) debe estar verificado en Brevo.

## Estructura

- `database/schema.sql` — tablas (idempotente).
- `scripts/db-setup.mjs` — migración + datos iniciales + usuario admin.
- `src/lib/server/` — acceso a datos, citas, correo, Google Calendar, autenticación.
- `src/app/api/` — API pública (`catalog`, `availability`, `booking`) y del panel (`api/admin/*`).
- `src/app/admin/` — panel de administración.
- `src/proxy.ts` — protege `/admin` y `/api/admin` (en Next 16 *middleware* se llama *proxy*).
- `src/data/*.json` — catálogo de respaldo si la base de datos no está disponible.

## Pruebas (booking paso a paso + correos)

La prueba de punta a punta recorre el flujo real en un navegador (Playwright), con capturas de cada paso, y verifica los correos sin enviarlos de verdad:

```bash
npm run mock:email
```

En otra terminal, arranca la app apuntando los correos al simulador:

```bash
BREVO_API_KEY=test BREVO_API_URL=http://localhost:4010/v3/smtp/email BOOKING_RATE_LIMIT=100 npm run dev
```

Y en una tercera:

```bash
npm run test:e2e
```

Comprueba: portada sin teléfono, chat → reserva, rechazo de ZIP de Nueva York, selección de servicio, horarios reales, envío, correo de confirmación (enlace, código, sin teléfono), aviso al equipo, confirmación desde el enlace, correo de "cita confirmada" con enlace a Google Calendar, reserva completa en móvil, imposibilidad de reservar dos veces el mismo horario y ausencia de errores de JavaScript. Las capturas y `report.json` quedan en `e2e-results/`; los correos en `.email-outbox/`.

Investigación de competencia y recomendaciones de SEO: [`docs/competencia-y-seo.md`](docs/competencia-y-seo.md).
