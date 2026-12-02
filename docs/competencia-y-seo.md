# Competencia y SEO local — Esmerald Apex (Seattle)

_Investigación: diciembre 2026. Fuentes al final._

> Nota: las webs propias de varios competidores no se pudieron abrir desde el entorno de trabajo (bloqueo de red), así que el análisis se basa en sus fichas públicas (Google Business, Thumbtack, BBB) y en resultados de búsqueda.

## 1. Cómo trabaja la competencia

| Competidor | Zona | Lo que hacen bien |
|---|---|---|
| Hyper Detailing | Seattle | Reserva online inmediata; precios visibles ($125 exterior, $239 interior+exterior); duración clara (2–3 h). |
| L&M Pro Car Detailing | Lake City, Lynnwood, Seattle | **Citas el mismo día**; landing pages por barrio ("Mobile Detailing Lake City WA"); 268+ reseñas de 5★ en el título. |
| PowerPro Wash & Detail | Seattle | Precio por tamaño ($190 sedán / $215 SUV); reserva online o teléfono. |
| Dreamy’s Mobile Detailing | Seattle, Bellevue, Mercer Island, King County | Cotización online 24/7 + mensaje. |
| OLEX Mobile Detailing | Seattle | 83 reseñas de 5★ en Google; servicios desde lavado hasta cerámico. |
| Black Beard, Dunamis, FlexiClean, NZH | Eastside (Bellevue, Redmond, Kirkland, Bothell, Woodinville) | Página de "service area" con lista de ciudades; "self-contained (agua y energía propias)"; precios planos. |
| DetailBro, Glossy Givings, Detail Maestro | Seattle / King / Pierce | Presencia en **Thumbtack** (captan clientes que comparan precios). |
| National Detail Pros | Nacional | Página por ciudad de un directorio nacional — compite por "Seattle" pero con contenido genérico. |

**Patrones comunes que funcionan**
1. Precio visible antes de reservar (por tamaño de vehículo).
2. Reserva online en menos de un minuto, con horarios reales.
3. "Same-day" / "earliest available" destacado.
4. Prueba social: número de reseñas de Google en títulos y portada.
5. Páginas por ciudad/barrio con contenido local real (no copias con el nombre cambiado).
6. "Traemos agua y energía" como argumento de venta.

**Dónde podemos ganar**: la mayoría depende del teléfono. Nosotros ofrecemos reserva instantánea con disponibilidad real, confirmación por correo y chat; eso es más rápido para el cliente y deja todo por escrito.

## 2. Qué se implementó en el sitio

- **Fast booking** (modal y página `/book`): ZIP → vehículo → paquete → el primer horario libre ya seleccionado → nombre, correo y dirección. Teléfono opcional. Recuerda los datos de clientes que vuelven. Se puede abrir desde el header, el chat, cada página de ciudad y con el enlace `/?book=1`.
- **Sin número de teléfono**: todo el contacto es por chat, reserva online y correo (correos, footer, header, datos estructurados).
- **Solo Seattle**: el ZIP se valida en el navegador y en el servidor. Un ZIP de Nueva York (10001, 11201…) recibe un mensaje claro y no puede reservar. El chatbot responde lo mismo si alguien menciona Nueva York u otro estado.
- **31 páginas por zona** (`/locations/wa/<ciudad>`) con contenido propio: barrios, ZIPs, vías, consejo local, precios, mapa, FAQ y ciudades cercanas; más un índice `/locations` con mapa y verificador de ZIP.
- **SEO técnico**: FAQ con datos estructurados (FAQPage), `areaServed` con círculo geográfico + ciudades + ZIPs, `contactPoint` por correo/chat, metadatos `geo.*` por ciudad, imagen social por ciudad, sitemap con todas las páginas, enlaces internos (footer, portada, ciudades vecinas).
- **Medición**: eventos para Google Tag Manager/GA4 (`booking_open`, `booking_step`, `booking_complete`, `chat_open`, `chat_to_booking`, `zip_check`).

## 3. Por qué llegan clientes de Nueva York (y cómo cortarlo)

Lo más probable es una de estas causas, que se corrigen **fuera del código**:

1. **Google Ads**: en *Configuración → Ubicaciones → Opciones de ubicación* elige **"Presencia: personas que están o suelen estar en tus ubicaciones"**. La opción por defecto ("presencia o interés") muestra anuncios a gente de Nueva York que busca "Seattle".
2. **Google Business Profile**: configúralo como *negocio de área de servicio* (dirección oculta) y en *Área de servicio* agrega solo las ciudades de Washington (puedes copiar la lista de `/locations`).
3. **Directorios nacionales / redes**: revisa Facebook/Instagram Ads (segmentación por ubicación "personas que viven en") y elimina fichas en directorios nacionales que no permitan limitar la zona.

## 4. Próximos pasos recomendados (fuera del sitio)

1. **Reseñas de Google**: pedir reseña en el correo de "cita completada" y mostrar la cifra en la portada cuando haya 20+.
2. **Google Search Console**: verificar el dominio (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) y enviar `https://esmeraldseattledetail.com/sitemap.xml`.
3. **Perfiles**: Yelp, Nextdoor (muy usado en barrios de Seattle/Eastside) y Thumbtack, todos con el mismo nombre y web (sin teléfono si se mantiene esa política).
4. **Redes sociales**: publicar antes/después etiquetando la ciudad ("Interior detail in Kirkland") con enlace a la página de esa ciudad; configurar las URL en `NEXT_PUBLIC_INSTAGRAM_URL`, etc. para que aparezcan en el footer y en los datos estructurados.
5. **Contenido**: añadir 2–3 fotos reales por ciudad a medida que haya trabajos allí (refuerza la página local).

## Fuentes

- [Hyper Detailing — reservas](https://cal.com/hyperdetailing)
- [L&M Pro Car Detailing — Seattle](https://business.google.com/v/l-m-pro-car-detailing/014281020018771523797/83b8/_/lp/5467036062693125724/)
- [L&M Pro — Lake City](https://business.google.com/v/l-m-pro-car-detailing/014281020018771523797/83b8/_/lp/8719462175807519678)
- [OLEX Mobile Detailing](https://business.google.com/v/olex-mobile-detailing/07432658639196651559/b440/_)
- [PowerPro Wash & Detail](https://sites.google.com/u.rochester.edu/powerpro-wash-detail/home)
- [National Detail Pros — Seattle](https://nationaldetailpros.com/washington/seattle)
- [Thumbtack — DetailBro (Bellevue)](https://www.thumbtack.com/wa/bellevue/mobile-auto-detailing-services/detailbro-car-detailing/service/571883841257832451)
- [Thumbtack — Glossy Givings](https://www.thumbtack.com/wa/bellevue/mobile-auto-detailing-services/glossy-givings-mobile-auto-detailing/service/554715911911890950)
- [FlexiClean — Explore Kirkland](https://www.explorekirkland.com/directory/flexiclean-mobile-auto-detailing)
- [BBB — Auto Detailing Bellevue](https://bbb.org/us/wa/bellevue/category/auto-detailing)
- [Black Beard — service area](https://black-beard-website-2c9.pages.dev/sitemap.xml)
- [Dunamis Mobile Detailing](https://dunamismobiledetailing.minisite.ai/)
- [NZH Detailing](https://nzhdetailing.lovable.app/)
- [Bruce Clay — SEO for detailing shops](https://www.bruceclay.com/seo/industry/automotive/detailing/)
- [Guía: website de auto detailing](https://mikebamidele.is-a.dev/blog/auto-detailing-website-guide)
- [Zarla — car detailing](https://zarla.com/industries/car-detailing)
