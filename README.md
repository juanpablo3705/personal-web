### Sitio Web Personal, Portafolio y CMS - jpjp.cl

Repositorio del sitio web personal, portafolio de proyectos, blog y CMS privado de Juan Pablo Oyanedel, Analista Programador. El proyecto integra una aplicación pública orientada a la presentación profesional y publicación de contenidos junto con un panel administrativo propio, desarrollado sobre Next.js 16 (App Router), React 19, TypeScript y Supabase.

---

### Enlace de Producción

[https://jpjp.cl](https://jpjp.cl)

---

### Estructura del Sitio

La interfaz está construida con HTML semántico y Tailwind CSS v4, sin librerías externas de componentes UI ni motores JavaScript de animación. Utiliza tipografía auto-alojada localmente en formato WOFF con bloqueo inicial pre-pintado (`fonts-ready`) para evitar destellos de fuente de respaldo (FOUT), una paleta monocromática de alto contraste (`#fbfbf9` / `#0e0e0e`) y transiciones sincronizadas de `500ms ease-in-out` ejecutadas en CSS nativo.

El sitio público se organiza en cinco secciones bajo una barra de navegación persistente con indicador activo sincronizado:

* **Perfil (`/`):** Página principal con presentación profesional, currículum vitae en grilla de dos columnas y enlace de descarga directa del CV en PDF desde Supabase Storage. Su entrada se articula en tres etapas controladas de scroll con transición de fondo oscuro a claro y revelación sincronizada del menú superior.
* **Proyectos (`/proyectos`):** Catálogo paginado de proyectos (`20` entradas por página, grilla de hasta 3 columnas) con visualización en modal superpuesto precargado en memoria, navegación secuencial (`Anterior` / `Siguiente`), enlace canónico copiable al portapapeles y rutas directas por `slug` (`/proyectos/[slug]`) que entregan el contenido completo en SSR y abren el modal correspondiente sobre el catálogo sin páginas de detalle independientes.
* **Blog (`/blog`):** Listado cronológico paginado de publicaciones (`20` entradas por página) construido sobre el mismo sistema de lectura modal, sincronización de URL vía `history.replaceState`, acceso directo por `slug` (`/blog/[slug]`) y feed RSS 2.0 (`/blog/rss.xml`).
* **Ideas (`/ideas`):** Sección estática con contenido multimedia embebido externo (Bandcamp, SoundCloud e Instagram) y transiciones reversibles de color de fondo controladas según la posición de cada bloque en el viewport.
* **Contacto (`/contacto`):** Página de contacto con enlaces directos (correo electrónico, GitHub y descarga de CV) y formulario transaccional enviado mediante Server Actions y Resend, con centrado vertical adaptativo al viewport, validación en servidor y protección anti-spam.

Las transiciones de entrada de todas las secciones utilizan un controlador propio de desplazamiento paso a paso basado en el alto útil bajo la barra de navegación (`--effective-vh`), con soporte para rueda de ratón, gestos táctiles y teclado, y degradación automática a desplazamiento libre en pantallas de baja altura o cuando está activada la preferencia `prefers-reduced-motion`. La navegación se complementa con pantallas propias en español para rutas inexistentes (`404`) y límites de recuperación ante errores inesperados (`error.tsx`), integradas en el mismo sistema tipográfico y cromático del sitio.

---

### Portal Privado (CMS) y Seguridad

El proyecto incluye un gestor de contenidos privado oculto de la navegación pública, servido con cabeceras `noindex, nofollow` y `Cache-Control: private, no-store`. El acceso está restringido al propietario mediante el proxy de rutas de Next.js 16, verificación de sesión e identidad en servidor (`supabase.auth.getUser()` con política *fail-closed*) y políticas Row Level Security (RLS) en PostgreSQL y Supabase Storage, bloqueando además la enumeración pública de archivos.

Desde el panel privado se administran borradores y publicaciones de **Proyectos** y **Blog**, edición de contenido enriquecido con TipTap (con texto alternativo accesible por imagen y resguardo ante salida accidental con cambios sin guardar), generación automática de `slug` (congelado al editar entradas existentes para preservar enlaces ya compartidos), carga de miniaturas e imágenes intercaladas (con caché inmutable en CDN y limpieza automática de archivos huérfanos en Storage) y actualización directa del currículum en PDF. Todas las entradas y mutaciones pasan por validación de esquemas con Zod v4, inspección binaria de cabeceras (*magic bytes*) para imágenes y PDFs, sanitización HTML basada en lista blanca (`sanitize-html`) tanto al guardar como al renderizar, limitación de tasa en login y contacto, campo *honeypot* y cabeceras HTTP de seguridad (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Permissions-Policy` y `Referrer-Policy`).

---

### SEO Técnico, Rendimiento y Calidad (QA)

* **SEO y sindicación:** Configuración de `metadataBase` (`https://jpjp.cl`), enlaces canónicos por ruta, renderizado SSR completo del artículo en rutas directas (`/proyectos/[slug]` y `/blog/[slug]`), metadatos Open Graph y Twitter Cards dinámicos por `slug` con tarjeta editorial `1200×630` de respaldo (`/og-image.png`), set completo de favicons y Web App Manifest (`/manifest.webmanifest`), `robots.txt` bloqueando áreas privadas, datos estructurados JSON-LD (`Person`, `BlogPosting` y `CreativeWork` con serialización escapada frente a XSS), y tanto `sitemap.xml` como el feed RSS 2.0 (`/blog/rss.xml`) revalidados automáticamente tras cada mutación del CMS con degradación segura en entornos CI.
* **Rendimiento y aislamiento de bundles:** Prerenderizado estático en `/`, `/ideas`, `/contacto` y `/_not-found`, lecturas públicas de Supabase desacopladas de cookies de sesión con límite de espera de red (`4s`), aislamiento completo de los chunks del CMS y del editor enriquecido respecto a las rutas públicas, precarga de fuentes locales, caché inmutable (`1 año`) para medios en Storage y optimización de imágenes nativas (`loading="lazy"`, `decoding="async"`, priorización de portada inicial y preservación de dimensiones para prevenir saltos de diseño).
* **Pruebas automatizadas e integración continua:** Suite de pruebas unitarias y de servidor con Vitest (`vitest.config.mts`), pruebas de componentes y SSR con Testing Library (`happy-dom`), reporte de cobertura V8 y pruebas E2E en escritorio y móvil con Playwright + `@axe-core/playwright` (flujos de navegación, coreografía de scroll y `prefers-reduced-motion`, cabeceras HTTP, rutas límite y `404` editorial, entrega SSR en modales, consola limpia sin violaciones de CSP ni advertencias de precarga, invariantes CSS y auditoría WCAG 2.0/2.1 A/AA), integradas en un pipeline de GitHub Actions (`quality` y `e2e`).

---

### Stack Tecnológico

* **Framework Web:** Next.js 16 (App Router, Server Components, Server Actions, `proxy.ts` y Turbopack)
* **Librería de Interfaz:** React 19
* **Lenguaje:** TypeScript (modo estricto)
* **Estilos y Transiciones:** Tailwind CSS v4 y CSS nativo (`@theme`, `@property`, `color-mix()`, `@starting-style` y `text-box`)
* **Gestor de Contenidos (CMS):** Portal administrativo propio para gestión de publicaciones (`Borrador` / `Publicado`), medios y actualización del CV en PDF
* **Editor de Contenidos:** TipTap 3 (HTML estructurado con carga de imágenes)
* **Base de Datos, Auth y Storage:** Supabase (PostgreSQL con RLS, cliente público sin cookies con *timeout* de red, autenticación SSR para el CMS y buckets con lista blanca MIME)
* **Validación y Sanitización:** Zod v4 y `sanitize-html`
* **Correo Transaccional:** Resend (dominio verificado `jpjp.cl`)
* **Tipografía:** Familia sans-serif auto-alojada localmente en WOFF con control pre-pintado (`fonts-ready`)
* **Pruebas y CI:** Vitest, Testing Library (`happy-dom`), Playwright, `@axe-core/playwright` y GitHub Actions
* **Infraestructura y Despliegue:** Vercel

---

### Créditos y Autoría

* **Diseño y Desarrollo:** Juan Pablo Oyanedel ([jpjp.cl](https://jpjp.cl))
