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

Dentro de un club, el Admin puede dejar ese selector o fijar claro, oscuro o sistema. Si el modo está fijo, el selector no aparece.

El Admin también puede cargar colores distintos para el modo claro y para el modo oscuro. Si no carga los del oscuro, se usan los del claro. El acento se ajusta para leerse sobre fondo blanco o negro.

## Ícono de la app

El escudo es `public/marca/logo-icon.svg`. Si cambia, se copia a `src/app/icon.svg` y se corre `node scripts/generar-iconos.mjs`, que arma el favicon, el `apple-touch-icon` (opaco, sin esquinas redondeadas: las pone iOS) y los del manifest.

## Imágenes

- Fotos decorativas o de portada: clase `foto-decorativa` o `grayscale`.
- Escudo del club y fotos de perfil: siempre en color.

## Tokens

La fuente única son las variables CSS de `src/app/globals.css`, mapeadas en `@theme` de Tailwind 4. No uses colores, tamaños ni radios fuera de esa escala.

## Radios

Todas las superficies rectangulares usan el mismo radio: **4px** (`--radius`, `rounded-md`, `rounded-lg` o `rounded-xl`). Botones, campos, tarjetas, listas y diálogos quedan iguales.

Solo avatares de personas, fotos de perfil y puntos de estado usan círculo (`rounded-full`).

## Espaciado

Cinco niveles. Se elige por **lo que separa**, no por cómo se ve en una pantalla:

| Separación | Clase | Entre qué |
| --- | --- | --- |
| **24px** | `gap-6` | Bloques principales de una pantalla: descripción, `BarraDeLista`, cada `SeccionDeFormulario`, contenido |
| **16px** | `gap-4` | Contenido dentro de una sección: campos de un formulario, columnas de controles, título de la sección y lo que sigue |
| **12px** | `gap-3` | Tarjetas de una `GrillaDeLista`, controles en fila, avatar y texto |
| **8px** | `gap-2` | Acciones y elementos chicos: botones, ícono y texto, chips, filas de una lista compacta |
| **4–6px** | `gap-1.5` · `gap-1` | `gap-1.5` entre un `Label` y su campo; `gap-1` entre título y subtítulo, o badges chicos |

- La separación va en el contenedor, con `gap-*`. No se usan `space-y-*` ni `space-x-*`, ni márgenes para separar bloques.
- Fuera de la escala no hay nada: ni `gap-0.5`, ni `gap-2.5`, `gap-5` o `gap-10`, ni valores entre corchetes. Lo corta el lint (`eslint.config.mjs`).
- El `gap` de un `fieldset` no separa la `<legend>` de lo que sigue: lleva `mb-1.5` si etiqueta un campo, y `mb-4` si es el título de una sección.
- Excepción: en el celular, los botones de la barra de abajo van a 6px para que entren en un renglón.

**`SeccionDePanel`** (`src/ui/compartidos/seccion-de-panel.tsx`) es la raíz de toda pantalla de los dos paneles y pone los 24px. La descripción, el ícono o escudo (`media`), el conteo (`detalle`) y la acción que no está en el top bar van por prop; el buscador y el contenido van adentro, sin `<div>` ni márgenes alrededor:

```tsx
<SeccionDePanel descripcion="Los torneos del club.">
  <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre" />
  <GrillaDeLista>…</GrillaDeLista>
</SeccionDePanel>
```

Las acciones de una lista se publican con `useAccionDeLista` (o la prop `accion` de `ShellAdmin`): en escritorio van en el top bar, a la derecha; en el celular, en la barra fija de abajo. El top bar del celular es siempre una fila: menú, volver, título y avatar. La barra respeta `env(safe-area-inset-bottom)` y el contenido reserva su alto, así la última tarjeta no queda tapada. Si la barra ya la ocupa un formulario (la sede, con sus instalaciones), la acción va en su sección: `accionEnSeccion`.

Si la sección del menú tiene pestañas (Entrenamiento, Club), van en `pestanas` con `PestanasDeSeccion` (`src/ui/compartidos/pestanas-de-seccion.tsx`), arriba de la descripción. Son links, cada una con su ruta, y solo se pasan las que la persona puede ver.

El detalle de una cosa con varias partes (un club, un deporte, un torneo) usa las mismas pestañas en el mismo lugar, con la pestaña en `?pestana=`: la lista y los links salen de `src/dominio/pestanas-de-detalle.ts`. **General** va primero y abre sin parámetro. La página busca solo los datos de la pestaña abierta. **Eliminar** va en la barra de abajo de **General**; una pestaña que guarda en el momento no lleva barra. Si dos pestañas son un mismo formulario (el torneo), la otra parte se esconde sin desmontarla, así se guarda entero.

Una lista que trae su propio buscador, o el contenido de una solapa, también usa `SeccionDePanel` como raíz, aunque la descripción la ponga la página.

## Avatar de club

Hay uno solo, `EscudoClub`: cuadrado de 4px, nunca circular. Con escudo muestra la imagen, sin margen interno: ocupa todo el cuadrado. Sin escudo, las iniciales con texto de contraste AA sobre el color principal (3/4 superior) y el secundario (1/4 inferior). Sin secundario va todo en principal; sin colores, fondo neutro. Usa los colores del modo claro en ambos modos, igual que el escudo no cambia con el tema. En los formularios va como miniatura a la izquierda del campo (`CampoImagen`).

## Listados

Todo listado de una sección usa las piezas de `src/ui/compartidos/lista.tsx`: `BarraDeLista` con **Buscar** primero y después los filtros (`FiltroDeLista`), y una `GrillaDeLista` de `TarjetaDeLista` (una, dos o tres columnas según el ancho), sin encabezado de tabla. Se toca la tarjeta para abrir o editar. La búsqueda usa `coincideBusqueda` (sin acentos ni mayúsculas). Las listas chicas dentro de una ficha (posiciones, participantes) no llevan buscador.

Una lista corta con orden propio usa `ListaOrdenable` (`src/ui/compartidos/lista-ordenable.tsx`): número, nombre, asa para arrastrar y un menú `⋯` por fila con las demás acciones. El asa también se mueve con las flechas del teclado. En pantallas anchas hay botones para subir y bajar; en el celular están en el menú. Renombrar y crear abren un `Dialog`; no hay campos ni tachos sueltos en la fila.

## Formularios y eliminar

Campos con `CLASE_CAMPO`, grupos con `SeccionDeFormulario`, imágenes con `CampoImagen` (permite quitar). Eliminar vive en la edición, nunca en el listado: `BotonEliminar`, en el color de peligro, abajo a la izquierda, con confirmación. La excepción es `ListaOrdenable`, donde va en el menú de la fila.

Una pantalla de edición tiene **un solo** botón de guardar, **Guardar cambios**. Si la ficha junta cosas que se guardan por separado (el nombre visible de un equipo, el resultado de un partido, el pase), cada una lleva su botón con lo que hace, con la misma regla de habilitado. Todo formulario de edición usa `useCambios` (campos controlados) o `useCambiosDeFormulario` (`defaultValue`), de `src/ui/compartidos/cambios-sin-guardar.tsx`:

- `hayCambios` prende el botón: arranca deshabilitado y se apaga si se vuelve al valor guardado. Al guardar bien, se llama a `marcarGuardado`.
- Mientras hay cambios, la app frena los links, «atrás» y «adelante» con `DialogoSalirSinGuardar`, y el navegador avisa al recargar o cerrar.
- Lo que cierra o navega sin un link (una hoja lateral, un filtro) pasa por `useConfirmarSalida`.
- El editor del predio, que guarda su propio historial, tiene su aviso aparte con el mismo diálogo.
- En un alta no va: el botón depende solo de que los datos estén completos. La excepción es el editor de elementos, que también avisa.

## Avisos

`Badge variant="warning"` (tokens `--warning` y `--warning-foreground`) marca lo que pide atención, como **No afiliado** y **Propuesto**. El estado normal no lleva badge.

## Elegir deportes y ver canchas

Dentro de un formulario, los deportes se eligen con `SeleccionDeDeportes`: las mismas tarjetas con interruptor que la ficha de un club. Donde se elige un tipo de instalación o de cancha, `ConVistaPrevia` muestra al lado el modelo 3D del predio.

## Capas

La barra de abajo (`z-20`) solo va por encima del contenido. El menú lateral, los menús desplegables (`z-30` o más), los paneles y los diálogos van por encima de ella.

Todo lo que se abre por encima y tapa la pantalla (diálogo, hoja lateral, menú del celular) usa el mismo fondo, `CLASE_FONDO_DE_CAPA` (`src/ui/nativos/capas.ts`): un velo suave con desenfoque. No escribas otro fondo. Un desplegable junto a su botón (`Popover`, `DropdownMenu`, el menú de la cuenta) no tapa la pantalla y no lleva fondo.

## Elegir un ícono

El ícono de un deporte se elige con `SelectorIconoDeporte`: un campo de 48px con el ícono elegido y su nombre, que despliega el set en una grilla de cuatro columnas. No pongas la grilla suelta en el formulario.

## Listas desplegables

El chevron de los `<select>` sale de `globals.css`, con su espacio a la derecha ya resuelto: no agregues otro ícono ni cambies el `padding-right`.

## Ancho

El contenido de los paneles (Super Admin y club) usa **todo el ancho** del área principal. No centres la página con `max-w-*`. Un párrafo de ayuda puede acotar su propio texto; la lista, la ficha y el formulario ocupan el ancho disponible.

## Catálogo

`/design-system` muestra tokens, tipografía y componentes. En producción solo entra el Super Admin; fuera de producción es público.

Selectores: modo claro/oscuro/sistema, paleta de producto y dos clubes de ejemplo genéricos.

## Predio 3D

Se ve como una maqueta de arquitectura: minimalista, mate y con sombras delicadas. Vale para el visor, las vistas previas y todo lo que se dibuje en 3D.

- **Construido** (canchas, edificios, pileta, gradas, caminos, vallas): volúmenes limpios, sin facetar. Muros retirados y techo o losa del tamaño de la huella; nada se sale de lo que marca el editor.
- **Árboles, piedras y las montañas del entorno**: low-poly facetado, y solo ellos. La copa junta tres verdes.
- **Colores**: los de `PALETA_3D` (`src/dominio/piezas-3d.ts`): blancos cálidos, grises piedra, verdes mate, celeste suave para el agua. No sumes un color suelto en una pieza.
- **Color del club**: en detalles chicos (una puerta, una cenefa, los protectores de los palos), con `COLOR_CLUB` y `COLOR_CLUB_2`. El lienzo los resuelve con los tokens `--primary` y `--secundario`; nunca pongas el hex de un club.
- **Materiales**: siempre los de `crearMateriales` (`mallas-3d.ts`), mate y compartidos por color.
- **Entorno**: el predio nunca flota en la nada. `src/dominio/entorno-3d.ts` inventa el paisaje a partir del área (siempre el mismo para la misma área) y `entorno-3d.ts` pone el cielo, la niebla y los límites de la cámara. Si tocás una medida, revisá que con el zoom al máximo, corrido hasta el límite y con la cámara baja no se vea dónde termina.
- **Día y noche**: el selector del visor cambia la luz (`AMBIENTE` en `lienzo-3d.ts`), no los colores de las piezas. No depende del modo claro u oscuro de la app y siempre arranca de día.
- **Luminarias**: de noche se prende lo pintado con `PALETA_3D.luz` y `PALETA_3D.vidrio`. Lo que alumbran sale de `luzDeReferencia` y se pinta en una sola textura (`luces-3d.ts`): no sumes luces de three.js por cada una.
- **Editor de elementos personalizados** (`editor-elemento.tsx`): el mismo lienzo (`montarLienzo`), sin entorno y con el fondo del modo claro u oscuro, sobre una grilla de 1 m y con la pieza elegida recuadrada en `COLOR_TINTA`. Los colores de una pieza son los de `COLORES_PIEZA`: cuatro neutros y los dos del club.
- **Fluidez**: se dibuja solo cuando algo cambia, las piezas del mismo color se funden en una malla y las sombras no se recalculan al orbitar.

## Excepciones

El mapa satelital y el predio 3D usan colores propios para lo que dibujan (pasto, cancha, agua, área): no son acentos de la interfaz. El overlay del editor va a pantalla completa sobre el mapa.

## Mantenimiento

Todo componente nuevo o modificado se suma al catálogo **en el mismo cambio** y usa tokens.
