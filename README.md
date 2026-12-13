### Juan Pablo Oyanedel — Sitio Personal, Catálogo de Sistemas, Registro Editorial & CMS

Repositorio oficial de **jpjp.cl**, plataforma web personal de Juan Pablo Oyanedel; Analista Programador dedicado a la exploración y desarrollo de software, el diseño de sistemas y la arquitectura de soluciones digitales. El proyecto responde a una práctica que parte de la lectura crítica de cada encargo para hacer converger la precisión técnica con la claridad formal, articulando —desde el oficio iterativo y métodos de programación contemporáneos— flujos inteligibles, interfaces singulares y estructuras de datos coherentes regidas por la esencialidad y el rigor compositivo visual.

---

### Estructura y Experiencia Pública

La interfaz prescinde de ornamentos superfluos para sostener toda su jerarquía sobre tipografía suiza auto-alojada, espacio negativo, contraste analógico (`#fbfbf9` / `#0e0e0e`) y un reloj único de transición de `500ms ease-in-out` ejecutado íntegramente en CSS nativo sobre el compositor GPU, sin librerías externas de animación ni destellos de fuentes o colores de respaldo (*cero FOUT*).

El recorrido público se organiza en cinco espacios bajo una barra de navegación persistente con resaltado activo sincronizado:

* **Perfil (`/`):** Manifiesto de presentación desplegado en una coreografía controlada de tres momentos —apertura nocturna a pantalla completa sin navegación visible, transición diurna sincronizada hacia el segundo tiempo del manifiesto sobre el espacio útil bajo el menú, y descenso libre hacia la trayectoria curricular en grilla editorial suiza `4 / 8` con descarga directa de CV en PDF—.
* **Proyectos (`/proyectos`):** Catálogo paginado de sistemas en producción, aplicaciones e infraestructura desplegada, con apertura contextual mediante ventanas modales superpuestas precargadas en memoria, inversión cromática del telón de fondo y rutas individuales de acceso directo.
* **Blog (`/blog`):** Registro cronológico de apuntes, ensayos y observación del presente, compartido sobre el mismo sistema de lectura modal sin pérdida de estado y navegación secuencial entre publicaciones.
* **Ideas (`/ideas`):** Espacio para otras exploraciones lejanas al desarrollo de software —música, piezas sonoras y archivo visual integrados mediante Bandcamp, SoundCloud e Instagram— acompañado por una coreografía cromática reversible que interpola tintes aleatorios por sesión sobre el papel base según la posición de cada bloque en pantalla.
* **Contacto (`/contacto`):** Espacio de contacto, diálogo y encuentro que reúne canales directos, descarga curricular y mensajería transaccional con centrado óptico adaptativo, validación estricta en servidor y protección anti-spam completamente invisible.

Todas las secciones comparten un motor propio de desplazamiento paso a paso (`500ms` de recorrido más pausa de asentamiento anti-overshoot) calculado dinámicamente sobre el alto efectivo del viewport (`--effective-vh`), con degradación limpia a desplazamiento libre en pantallas reducidas o preferencias de movimiento reducido.

---

### Portal Privado (CMS) y Seguridad

El sistema incorpora un gestor de contenidos desacoplado y oculto a la navegación pública (`/login` → `/dashboard`), protegido en múltiples capas mediante `proxy.ts` en Next.js 16, verificación criptográfica de sesión y usuario administrador en servidor (`supabase.auth.getUser()`) y políticas Row Level Security (RLS) restringidas por identidad tanto en PostgreSQL como en Supabase Storage.

Desde este entorno privado se administra el ciclo completo de publicaciones de **Proyectos** y **Blog** (borradores, publicación en vivo, edición enriquecida con TipTap, carga de miniaturas e imágenes intercaladas con limpieza automática de archivos huérfanos) junto con la actualización directa del archivo PDF del currículum en la nube. Toda mutación pasa por validación de esquemas con Zod v4, inspección binaria de cabeceras (*magic bytes*) para imágenes y documentos PDF, sanitización HTML en servidor basada en lista blanca tanto al guardar como al renderizar, limitación de tasa, honeypot invisible y cabeceras HTTP estrictas (`Content-Security-Policy`, `HSTS`, `X-Frame-Options`, `CORP` y `Permissions-Policy`).

---

### Enlace de Producción

<a href="https://jpjp.cl" target="_blank" rel="noopener noreferrer">https<span>://</span>jpjp<span>.</span>cl ↗</a>

---

### Stack Tecnológico

* **Framework Web:** Next.js 16 (App Router, Server Components, Server Actions, `proxy.ts` & Turbopack)
* **Librería de Interfaz:** React 19
* **Lenguaje:** TypeScript (modo estricto)
* **Estilos y Transiciones:** Tailwind CSS v4 + CSS nativo (`@theme`, `@property`, `color-mix()`, `@starting-style` y `text-box-trim`)
* **Gestor de Contenidos Privado (CMS):** Portal administrativo propio para ciclo de vida de entradas (Borrador/Publicado), gestión de medios y actualización dinámica de CV
* **Editor Editorial:** TipTap (WYSIWYG minimalista con HTML estructurado)
* **Base de Datos, Auth & Storage:** Supabase (PostgreSQL con RLS estricta, autenticación SSR por cookies y buckets con lista blanca MIME)
* **Validación y Sanitización:** Zod v4 & `sanitize-html` (defensa en profundidad en servidor)
* **Correo Transaccional:** Resend (dominio verificado `jpjp.cl`)
* **Tipografía:** Familia sans-serif geométrica/humanista auto-alojada localmente en WOFF con bloqueo pre-pintado (`fonts-ready`)
* **Infraestructura y Despliegue:** Vercel

---

### Créditos y Autoría

* **Diseño de Interfaz & Desarrollo:** Juan Pablo Oyanedel (<a href="https://github.com/juanpablo3705" target="_blank" rel="noopener noreferrer">github<span>.</span>com/juanpablo3705 ↗</a>)
