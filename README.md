# jpjp.cl — Sitio Web Personal, Portafolio y CMS

Repositorio del sitio web personal de **Juan Pablo Oyanedel** (Analista Programador). El proyecto combina un sitio público —perfil profesional, portafolio de proyectos, blog y contacto— con un CMS privado monousuario para administrar publicaciones, archivos multimedia y el currículum en PDF.

- **Producción:** [https://jpjp.cl](https://jpjp.cl)
- **Infraestructura:** Vercel + Supabase (PostgreSQL, Auth, Storage) + Resend

---

## Arquitectura Funcional

### Rutas públicas

| Ruta | Descripción técnica |
| :--- | :--- |
| `/` | Página principal (**Perfil**). Presentación inicial, currículum vitae y descarga directa del CV en PDF (`documents/cv_actual.pdf`). |
| `/proyectos` y `/proyectos/[slug]` | Catálogo paginado de proyectos (`20` entradas por página, grilla de hasta 3 columnas). Cada publicación se despliega en un modal superpuesto con navegación secuencial (`Anterior` / `Siguiente`), enlace canónico copiable al portapapeles y sincronización de URL mediante `history.replaceState`. Los enlaces directos por `slug` cargan el catálogo correspondiente con el modal abierto automáticamente, sin páginas de detalle independientes. |
| `/blog` y `/blog/[slug]` | Listado cronológico paginado de artículos (`20` entradas por página) construido sobre el mismo sistema de lectura modal, precarga de catálogo y acceso directo por `slug`. |
| `/ideas` | Página estática con contenido multimedia embebido externo (Bandcamp, SoundCloud e Instagram) y cambios de paleta controlados por posición de scroll. |
| `/contacto` | Formulario de contacto procesado mediante Server Actions y Resend, acompañado de enlaces directos (correo electrónico, GitHub y descarga de CV). |

### Portal privado (CMS)

Rutas excluidas de la navegación pública y servidas con `X-Robots-Tag: noindex, nofollow` y `Cache-Control: private, no-store`:

- `/login`: Acceso restringido al administrador configurado en variables de entorno (`ADMIN_EMAIL` y opcionalmente `ADMIN_USER_ID`), con *rate limiting* en servidor.
- `/dashboard`: Panel para listar publicaciones de **Proyectos** y **Blog**, alternar su estado (`Borrador` / `Publicado`), eliminarlas y reemplazar el archivo PDF del currículum (`upsert: true`).
- `/dashboard/editor`: Editor de creación y actualización de entradas con generación automática de `slug`, carga de miniaturas e imágenes intercaladas mediante **TipTap** y limpieza automática de archivos huérfanos en Supabase Storage.

---

## Aspectos Técnicos Destacados

- **Interfaz y transiciones en CSS nativo:** Construido con HTML semántico y Tailwind CSS v4, sin librerías externas de componentes UI ni motores JS de animación. Las transiciones de tema, enlaces y modales utilizan `@property`, `color-mix()` y `@starting-style`, junto con tipografía auto-alojada en formato WOFF y bloqueo pre-pintado (`fonts-ready`) para evitar destellos de fuente de respaldo (FOUT).
- **Control de scroll proporcional al viewport:** Módulo propio (`src/lib/scroll-choreography.ts`) que coordina las transiciones iniciales de `/` y los encabezados de subpáginas tomando como base el alto efectivo bajo la barra de navegación (`--effective-vh`), con soporte para rueda de ratón, gestos táctiles y teclado, y degradación automática ante `prefers-reduced-motion` o viewports reducidos.
- **Seguridad y validación en servidor:**
  - Protección de `/dashboard` y `/dashboard/:path*` mediante `src/proxy.ts` (Next.js 16) y verificación criptográfica de sesión e identidad en servidor (`supabase.auth.getUser()` con política *fail-closed*).
  - Políticas **Row Level Security (RLS)** en PostgreSQL (`public.posts`) y Supabase Storage (`media` y `documents`), restringiendo escritura al usuario administrador, impidiendo la enumeración pública de buckets y aplicando lista blanca de tipos MIME y límites de tamaño.
  - Validación estricta con **Zod v4**, verificación binaria de cabeceras (*magic bytes*) para imágenes y documentos PDF, y sanitización HTML basada en lista blanca (`sanitize-html`) tanto al persistir como al renderizar.
  - Protección anti-spam en `/contacto` mediante campo *honeypot* y limitación de tasa en servidor.
  - Cabeceras HTTP de seguridad configuradas en `next.config.ts`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Permissions-Policy` y `Referrer-Policy`.

---

## Stack Tecnológico

| Capa | Tecnología | Uso principal |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router + Turbopack) | SSR/SSG, Server Components, Server Actions y `proxy.ts` |
| **Interfaz** | React 19 + TypeScript (estricto) | Renderizado, estado de modales y tipado estático |
| **Estilos** | Tailwind CSS v4 + CSS nativo | Maquetación, variables `@property` y transiciones sin librerías JS |
| **Datos, Auth y Storage** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | PostgreSQL con RLS, autenticación por cookies y buckets `media` / `documents` |
| **Editor CMS** | TipTap 3 | Edición HTML estructurada con inserción de imágenes |
| **Validación y sanitización** | Zod v4 + `sanitize-html` | Validación de formularios/acciones y sanitización HTML en servidor |
| **Correo transaccional** | Resend | Envío de mensajes desde `/contacto` con `replyTo` |
| **Despliegue** | Vercel | Hosting y despliegue continuo desde `main` |

---

## Estructura del Proyecto

```text
src/
├── app/
│   ├── (public)/          # Perfil (/), Proyectos, Blog (con [slug] modal), Ideas y Contacto
│   └── (admin)/           # Portal privado (/login, /dashboard, /dashboard/editor)
├── components/
│   ├── layout/            # Shell público y barra de navegación persistente
│   ├── ui/                # Catálogos, modales, paginación, formulario y controladores de scroll
│   └── admin/             # Formulario de login, listado de posts, editor TipTap y carga de CV
├── lib/
│   ├── actions/           # Server Actions (autenticación, publicaciones, CV y contacto)
│   ├── supabase/          # Clientes SSR/browser, middleware de sesión y autorización admin
│   ├── types/             # Tipos TypeScript del esquema de base de datos
│   └── *.ts               # Validación binaria de archivos, sanitización HTML, rate limit y scroll
└── proxy.ts               # Protección de sesión para /dashboard y subrutas
```

---

## Configuración y Desarrollo Local

### Requisitos

- Node.js 20 o superior
- Proyecto en Supabase configurado con [`supabase_setup.sql`](supabase_setup.sql) (tabla `public.posts`, políticas RLS y buckets `media` y `documents`)
- Cuenta y clave de API de Resend para el formulario de contacto

### Variables de entorno

Copiar `.env.example` a `.env.local` y definir las siguientes variables:

| Variable | Requerida | Descripción |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Clave pública `anon` de Supabase |
| `ADMIN_EMAIL` | Sí | Correo del único usuario autorizado para el CMS |
| `ADMIN_USER_ID` | Opcional | UID de Supabase Auth para reforzar la verificación de identidad |
| `RESEND_API_KEY` | Sí | Clave de API de Resend |
| `CONTACT_RECEIVER_EMAIL` | Sí | Correo destinatario del formulario `/contacto` |
| `CONTACT_FROM_EMAIL` | Opcional | Remitente verificado en Resend |

### Comandos

```bash
npm install
npm run dev      # Servidor de desarrollo local
npm run lint     # Verificación estática con ESLint
npm run build    # Compilación de producción
```

---

## Autor

**Juan Pablo Oyanedel** — [jpjp.cl](https://jpjp.cl) · [github.com/juanpablo3705](https://github.com/juanpablo3705)
