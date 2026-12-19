# Design system

Guía de uso del design system de El Club App (#170). El catálogo vivo está en `/design-system`.

## Estética

Negro, blanco, grises y **un solo color de acento**.

- **Modo claro:** fondo blanco, texto negro.
- **Modo oscuro:** fondo negro, texto blanco.
- **Acento de producto** (portada, ingreso, Super Admin): naranja `#FF8C42`.
- **Acento del club:** el color principal del club.
- **Secundario del club:** solo detalles puntuales y gráficos. Si el club no lo carga, esos detalles usan gris `#737373`.

El texto sobre el acento cumple contraste AA.

## Tipografía

- **Oswald** (condensada, mayúsculas) en titulares destacados: clase `font-display`.
- **Barlow** en texto, formularios y tablas: es la sans por defecto.

## Modo claro / oscuro

La primera vez la app sigue el sistema. El selector **Claro / Oscuro / Sistema** guarda la elección en el navegador (`el-club-tema`).

## Imágenes

- Fotos decorativas o de portada: clase `foto-decorativa` o `grayscale`.
- Escudo del club y fotos de perfil: siempre en color.

## Tokens

La fuente única son las variables CSS de `src/app/globals.css`, mapeadas en `@theme` de Tailwind 4. No uses colores, tamaños ni radios fuera de esa escala.

## Radios

Todas las superficies rectangulares usan el mismo radio: **4px** (`--radius`, `rounded-md`, `rounded-lg` o `rounded-xl`). Botones, campos, tarjetas, listas y diálogos quedan iguales.

Solo avatares, fotos de perfil y puntos de estado usan círculo (`rounded-full`).

## Ancho

El contenido de los paneles (Super Admin y club) usa **todo el ancho** del área principal. No centres la página con `max-w-*`. Un párrafo de ayuda puede acotar su propio texto; la lista, la ficha y el formulario ocupan el ancho disponible.

## Catálogo

`/design-system` muestra tokens, tipografía y componentes. En producción solo entra el Super Admin; fuera de producción es público.

Selectores: modo claro/oscuro/sistema, paleta de producto y dos clubes de ejemplo genéricos.

## Mantenimiento

Todo componente nuevo o modificado se suma al catálogo **en el mismo cambio** y usa tokens.
