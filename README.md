# Esmerald Apex Mobile Detailing

Sitio web (Next.js 16) + sistema de gestión interno con MySQL.

## Qué incluye

**Sitio público**
- Reserva online en 3 pasos con precios y disponibilidad en vivo (desde la base de datos).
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

En producción define las mismas variables en tu hosting y ejecuta `npm run db:setup` una vez contra la base de producción.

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
