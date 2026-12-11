# AVDAN Producciones

Sitio web del portafolio de AVDAN Producciones, dedicado a fotografía y producción audiovisual para eventos, matrimonios y sesiones.

Sitio estático construido con [Astro](https://astro.build), [React](https://react.dev) y TypeScript.

## Características

- Portafolio por categorías con galería, zoom y navegación por teclado y gestos táctiles.
- Imágenes responsivas en AVIF y fuentes WOFF2 generadas automáticamente.
- El video principal de la portada se reproduce en silencio al entrar; los demás se cargan al pulsar reproducir.
- Política de seguridad de contenido (CSP) con hashes generada en la compilación.

## Requisitos

- Node.js 22.23.4 o superior
- npm 9.6.5 o superior

## Instalación

```bash
git clone <url-del-repositorio>
cd avdan
npm install
```

## Uso

```bash
npm run dev       # servidor de desarrollo
npm run build     # compilación estática en dist/
npm run preview   # sirve la compilación para revisarla
npm run check     # verificación de tipos con astro check
```

`npm run dev` y `npm run build` generan antes las miniaturas y fuentes con `optimize:media`. Para regenerarlas manualmente, ejecuta `npm run optimize:media`.

Después de compilar, puedes verificar metadatos, recursos y configuración de seguridad con:

```bash
node scripts/verify-build.mjs
node scripts/verify-preview.mjs
```

## Agregar un proyecto

1. Copia la foto en `public/media/projects/` en formato `.webp`, por ejemplo `eventos-40.webp`.
2. Agrega una entrada en `src/data/projects.ts` con la función `photo(categoría, nombre-del-archivo, título)`.
3. Para usarla como portada de su categoría, márcala en el conjunto `previews` de `src/data/projects.ts` y agrégala a `categoryCovers` en `src/data/image-config.json`.

Los videos de YouTube se configuran en `src/components/PortfolioSlots.astro` y en `src/pages/index.astro`.

## Estructura

```text
src/
├── components/   Componentes de Astro y React
├── data/         Proyectos, datos del sitio y configuración de imágenes
├── layouts/      Layout base con cabecera, navegación y pie
├── pages/        Una página por ruta
├── scripts/      Zoom y gestos táctiles
├── styles/       Hojas de estilo
└── types/        Tipos de TypeScript
public/           Archivos estáticos: fuentes, logos y medios
scripts/          Generación de medios y verificación de la compilación
```

## Despliegue

El sitio está pensado para desplegarse en [Vercel](https://vercel.com). Las cabeceras de seguridad están en `vercel.json`.

El dominio público se configura en `astro.config.mjs` y `src/data/site.ts`. Las compilaciones de preview (`VERCEL_ENV=preview`) se marcan como `noindex` y no se indexan.

## Licencia

Proyecto privado de AVDAN Producciones. Todos los derechos reservados.

La tipografía Montserrat se distribuye bajo la [SIL Open Font License](public/fonts/montserrat-OFL.txt).
