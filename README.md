# El Club App

App de gestión de clubes. Es multi-club: todos los clubes tienen las mismas funciones y cada uno pone su marca (nombre, escudo, colores y dominio).

## Qué hace hoy

- **Ingreso** solo por invitación, con Google o con un link por email.
- **Super Admin**: se carga a mano en la base (plantilla en `scripts/sembrar-super-admin.sql`, sin el email real). Crea, edita y elimina clubes (con nombre, identificador, escudo, colores y dominio opcional) y les asigna Admins. Un club eliminado se puede restaurar. Entra a cualquier club y lo usa como su Admin; el selector de panel de la cabecera lo lleva de su panel a un club y de vuelta.
- **Admin del club**: edita la estética (nombre, escudo y colores), el contacto y las redes de su club, y agrega o quita otros Admins de ese club (no se puede quitar a sí mismo). Si es Admin de varios clubes, cambia de club con el selector de panel.
- **Sedes del club**, cada una con nombre, dirección, link de Google Maps e instalaciones (tipo, nombre y notas).

Permisos: un Admin opera solo sobre su club; el Super Admin, sobre todos. Está reforzado con RLS en Supabase.

Rutas principales: `/ingreso`, `/super-admin`, `/c/<slug>` (panel del club: Inicio, Deportes, Entrenamiento, Torneos, Personas y Club).

## Cómo se trabaja

Los issues de GitHub son la fuente de verdad. El estado de cada issue es una etiqueta:

`backlog` → `refinement` → `ready` → `in progress` → `done` (y se cierra)

El paso a paso con los comandos de cada momento está en [Cómo trabajamos](docs/como-trabajamos.md).

| Etiqueta | Significa |
| --- | --- |
| `backlog` | Idea a futuro, todavía sin especificar. |
| `refinement` | Se sacó del backlog para refinarlo. |
| `ready` | Tiene información suficiente para desarrollarlo. |
| `in progress` | En desarrollo. |
| `done` | Mergeado a su rama destino: un ticket, a la rama de su issue padre; el resto, a `desarrollo`. En el mismo paso se cierra el issue. |

- Si hay UI nueva, primero se aprueban los mocks y después se implementa.
- Todo componente nuevo o modificado se suma al catálogo del design system (`/design-system`) en el mismo cambio y usa tokens. Guía: [docs/design-system.md](docs/design-system.md).
- Las preguntas y las decisiones se anotan en el issue, con fecha y hora ART.
- Cada issue tiene su rama `issue/<n>-<slug>`, salida de `desarrollo`. Los tickets de un padre salen de la rama del padre y su PR vuelve a ella; la rama del padre (o la de un issue suelto) va por PR a `desarrollo`. Merge normal (nunca squash), sin force-push.
- El desarrollo mergea su propio PR cuando está listo: typecheck, lint de lo tocado y tests en verde y, si hay UI nueva, los mocks aprobados.
- `desarrollo` es la rama de integración. Producción solo con el OK de Jerónimo; nunca se toca el proyecto de producción de Supabase.

## Stack

Node 22, Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn, Supabase (`@supabase/ssr`), Vitest, ESLint con reglas de capas y Vercel (región `gru1`).

- `src/app`: rutas.
- `src/dominio`: reglas de negocio puras (sin React, Next ni Supabase).
- `src/datos`: acceso a datos; `consultas` y `comandos` son solo de servidor.
- `src/ui`: `nativos` (shadcn), `compartidos`, `features` y `fundamentos` (tema y tokens).
- `supabase/migrations`: migraciones SQL idempotentes.

## Cómo levantarla

```bash
cp .env.example .env.local   # claves del proyecto de Supabase de desarrollo
npm install
npm run dev                  # http://localhost:3000
```

Para levantar un worktree de `.claude/worktrees`: `npm run worktree` levanta el worktree donde estás (desde la carpeta principal, lista los que hay para elegir) y `npm run worktree <nombre>` levanta ese. Enlaza el `.env.local` de la carpeta principal si falta, usa el Node de `.nvmrc` e instala las dependencias si hace falta.

Otros comandos: `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run tipos` (regenera `src/datos/tipos.ts` desde un Supabase local).

Las migraciones y las políticas RLS se prueban en un Postgres 16 común (nunca en Supabase) con `bash scripts/probar-rls.sh`: aplica cada migración dos veces seguidas y corre `supabase/tests/*.sql`. El script explica cómo levantar el Postgres con Docker. Cada push a `desarrollo` o a una rama `issue/*` que trae migraciones las aplica solo en el Supabase de desarrollo (workflow «Migraciones en desarrollo», con `scripts/aplicar-migraciones-desarrollo.sh`); producción, solo con el OK de Jerónimo.

El CI (`.github/workflows/ci.yml`) corre todo esto en cada PR a `desarrollo` o `main`.

## Modelo de datos

El modelo está en el [DER](docs/der-el-club.mmd) ([imagen](docs/der-el-club.png)). Cada cambio de modelo lleva, en el mismo commit, su migración idempotente y el DER actualizado. Dentro de `erDiagram` no van comentarios `%%`. El PNG se regenera en local con Mermaid:

```bash
bash scripts/der-png.sh
```

## Decisiones

Agrupadas por feature. El detalle y la fecha están en el issue.

### Deportes, formatos y actividades

El deporte del catálogo queda sin condición: el Super Admin carga nombre, ícono, descripción y tipo de cancha. Los formatos (por ejemplo Rugby 15 y Rugby 7) ya no se cargan desde la app: los que existen siguen en la base y se pueden elegir en una actividad (#245, 24/12/2026). Las posiciones de juego siguen en el deporte. Solo el Super Admin habilita y quita los deportes de un club, al crearlo o después; el Admin del club ya no suma ni quita deportes. El Admin crea actividades solo en los deportes habilitados, con nombre, condición y formato opcional. Toda división pertenece a una actividad. Para estar en una división hay que cumplir la condición de la actividad y la de la división; si se suma a alguien que no cumple, queda en conflicto. Un jugador puede estar en dos divisiones de la misma actividad. Quitar una actividad la archiva si ya tuvo plantel (y archiva sus divisiones) o la borra si nunca tuvo jugadores ni staff (y las borra con ella). Al migrar, cada deporte del club recibe una actividad con el nombre del deporte, sus divisiones y la condición que el club le había sumado; la condición del catálogo se descarta (#219 / #206, 21/12/2026).

### Posiciones de juego

El Super Admin arma el catálogo de posiciones de juego de cada deporte, iguales para todos los clubes, con orden y nombre único. Rugby se precarga: pilar, hooker, segunda línea, ala, octavo, medio scrum, apertura, centro, wing, fullback. Entran «Rugby» y los deportes cuyo nombre empieza por «Rugby » (por ejemplo Rugby Masculino). Se suman con **Nueva posición**, se ordenan arrastrando y se renombran o eliminan desde el menú de cada una (#247, 25/12/2026). Al **Eliminar**: si nadie la usa, se borra; si alguien la tiene, o quedó en el historial o en una rutina, sale del catálogo y se conserva para esas personas. Volver a sumarla con el mismo nombre recupera la misma. Reemplaza «dejar de ofrecer» (#191 / #92, 19/12/2026; #245, 24/12/2026).

La Persona tiene, por deporte, una lista plana y opcional de posiciones de juego en las que podría jugar. Solo se carga si alguna vez estuvo en un plantel de ese deporte. Se ve en el plantel y en la ficha. Sumar y quitar pide `divisiones_anio.gestionar_posiciones_de_juego` (seed: DT; también Admin de Club y Super Admin). El DT solo edita jugadores de sus divisiones-año; si este año no está en ningún plantel de ese deporte, edita el Admin del club. Una posición eliminada del catálogo sigue en quien ya la tiene, se puede quitar y no se vuelve a sumar. Deporte archivado o borrado: la lista se ve y no se edita (#192 / #92, 19/12/2026).

Cada alta y cada baja queda en el historial de la ficha, con fecha y quién. Quitar del plantel no borra las posiciones ni ese historial. En un año pasado, el plantel muestra la lista al 31/12 a las 23:59, hora de Argentina, en solo lectura; si la posición se renombró, se ve el nombre actual. La ficha muestra la lista actual y el historial (#193 / #92, 19/12/2026).

### Menú del panel del club

El menú tiene seis secciones: Inicio, Deportes, Entrenamiento, Torneos, Personas y, al pie, Club. **Entrenamiento** agrupa Planes, Rutinas y Contenidos; **Club** agrupa General, Sedes y Accesos (Admins, invitaciones y roles). Cada pestaña tiene su propia ruta, así se puede compartir y volver con «atrás». Una sección aparece si la persona puede ver al menos una de sus pestañas, y entra a la primera que puede ver. Las secciones y las pestañas salen de `src/dominio/secciones-del-club.ts`. El detalle de un club, de un deporte (Super Admin) y de un torneo también va en pestañas, en `?pestana=` de la misma ruta; salen de `src/dominio/pestanas-de-detalle.ts` (#245, 24/12/2026). Las rutas anteriores se borraron, sin redirecciones (#243, 23/12/2026).

### Design system

La base visual es negro, blanco, grises y un solo acento: naranja `#FF8C42` en portada, ingreso y Super Admin; el color principal del club adentro. El secundario del club solo aparece en detalles y gráficos; si no está cargado, gris. Se eliminan `color_3` y `color_claro`. Tipografía: Oswald en titulares destacados y Barlow en el resto. Modo claro/oscuro según el sistema, con selector Claro / Oscuro / Sistema. Radios: todas las superficies rectangulares a 4px; círculo solo en avatares y puntos. Los paneles (Super Admin y club) usan todo el ancho del área principal. El catálogo vive en `/design-system`. Todo componente nuevo o modificado se suma al catálogo en el mismo cambio y usa tokens (#170 / #168, 18/12/2026).

En el panel del club, el Admin (y el Super Admin) puede dejar que las personas usen claro, oscuro o sistema, o fijar uno de esos modos: si está fijo, el selector no aparece. Puede cargar colores distintos para modo claro y para modo oscuro; si no carga los del oscuro, se usan los del claro. El mapa y el predio 3D conservan colores propios de la representación, documentados en el design system (#173 / #168, 18/12/2026).

El espaciado tiene cinco niveles según lo que separa: 24px entre bloques de una pantalla, 16px dentro de una sección, 12px entre tarjetas y controles en fila, 8px entre acciones y 4–6px entre etiqueta y campo o título y subtítulo. Toda pantalla de los dos paneles usa `SeccionDePanel`, que pone los 24px, y un valor fuera de la escala no pasa el lint. Guía en [docs/design-system.md](docs/design-system.md) (#238, 22/12/2026).

En el celular, las acciones de una lista van en la barra fija de abajo y el top bar es una sola fila. Cada pantalla de edición tiene un único **Guardar cambios**, que se habilita solo si hay algo distinto de lo guardado. Si alguien sale con cambios sin guardar, la app pregunta antes; en un alta no pregunta. La app se instala en la pantalla de inicio con el escudo como ícono (#247, 25/12/2026).

### Predio 3D

El predio se ve como una maqueta: volúmenes limpios y mate, sombras delicadas, árboles y piedras low-poly y detalles chicos en los colores del club (#239 / #26, 23/12/2026).

Alrededor hay un entorno inventado (campos, calles, casas, árboles y montañas con nieve), igual para todos los clubes en estilo y sin datos reales. El zoom y el desplazamiento tienen límite: nunca se ve dónde termina. El predio se mira de día o de noche con un selector propio, que no depende del modo claro u oscuro y arranca siempre de día. De noche alumbran las luminarias, que el Super Admin ubica como elementos de referencia: torre de luces y farol (#239 / #26, 23/12/2026).

El Super Admin arma elementos personalizados de un club (un arco de entrada, por ejemplo) con seis piezas simples: muro, arco, columna, techo, rampa y árbol. Cada elemento es de un solo club, se arma desde «Sedes» y se ubica en el predio de cualquiera de sus sedes, las veces que haga falta, con posición, rotación y escala, y con número en la leyenda o sin él. Los colores del club se guardan por su lugar en la paleta: si el club los cambia, cambian en el elemento. Borrar un elemento lo saca de todos los predios. El club solo los ve (#240 / #26, 23/12/2026).

### Personas

La entidad base del club es **Persona** (no Socio): unifica el padrón (#55) y las fichas de staff (#113/#124). El historial cuelga de la Persona. Hasta #141 la membresía de Socio era por períodos (alta, baja nullable, motivo); permitía activos, ex-socios con re-alta y externos sin período (#141 / #67, 13/12/2026). La UI es master–detail con timeline unificado y menú Acciones (prototipo B aprobado).

Desde #165 se elimina esa membresía: se borra la tabla `membresia_socio` con sus datos, índices, constraints, RLS y grants. No hay alta como socio, baja, re-alta ni estados Socio activo / Ex-socio / Externo. `historial_persona` sigue guardando solo eventos deportivos (alta al plantel, exclusión, reincorporación, alta y baja de puesto); los eventos de membresía desaparecen con la tabla. Datos personales, planteles, staff, roles, asignaciones, lesiones y asistencia no se tocan. Los permisos de Personas (#67 / #144) no cambian. La lista y la ficha se adaptan lo mínimo para seguir cargando; la UI nueva llega en #166 y #167 (18/12/2026).

Desde #167 la ficha de Persona queda sin membresía: Datos, Divisiones, Staff, Roles y Lesiones, con línea de tiempo de eventos deportivos y de roles. La pantalla vive en `/c/<slug>/personas`. Los textos visibles que decían socio o socia pasan a persona o jugador.

### Roles y permisos

Los permisos viven en código (catálogo tipado por módulo/acción). Cada club arma sus roles: nombre, descripción, nivel (`club`, `deporte_club`, `actividad` o `division_anio`) y códigos de permiso. El **Super Admin** es el único rol fijo (no se edita ni se elimina; siempre tiene todos los permisos del catálogo). Los roles de un club los crean y los cambian su Admin y el Super Admin, incluido Admin de Club. Quien solo tiene el permiso de gestionar accesos no los crea ni los cambia. El seed de cada club deja Admin de Club, Secretaría, Entrenador, DT, Manager y PF, sin asignaciones. Un rol de división-año no puede incluir permisos solo-club; uno de club, de deporte del club o de actividad sí. Al migrar se borran los roles globales anteriores y todas las asignaciones (#220 / #206, 21/12/2026). Borrar un rol con asignaciones activas se bloquea.

La asignación a una Persona es por períodos (inicio por defecto hoy, fin al revocar), sin distinguir permanente vs. anual. Un rol `club` no lleva destino; uno `deporte_club` lleva el deporte del club; uno `actividad`, la actividad; uno `division_anio`, la división-año. No se solapa el mismo rol en el mismo ámbito. Un rol de actividad alcanza todas las divisiones-año de esa actividad; uno de deporte del club, todas las actividades de ese deporte y sus divisiones-año. Un permiso solo-club en un rol de deporte del club o de actividad vale en todo el club. Varios roles se unen. El Admin del club y el Super Admin asignan y revocan en cualquier nivel. Quien tiene gestionar accesos solo asigna o quita dentro de su nivel: un rol de club cubre todo; uno de deporte del club, ese deporte, sus actividades y sus divisiones-año; uno de actividad, esa actividad y sus divisiones-año; uno de división-año, esa división-año. No se asigna un rol de un nivel más alto. El staff de cada división-año usa esos roles del catálogo; los puestos viejos (#124) se migran a Entrenador, Manager, DT y PF. El acceso por email es opcional: hace falta un rol vigente, el email no puede estar ya vinculado a otra Persona del club, y al quedar sin roles vigentes se corta el acceso. Nadie se auto-asigna ni se revoca a sí mismo; el Super Admin puede borrar a cualquiera salvo a sí mismo (#143 / #67, 13/12/2026; alcance y niveles #221 / #206, 21/12/2026).

El Super Admin puede **simular** un perfil dentro del panel de un club («Ver como…»): una Persona con roles activos o una combinación de roles del catálogo (con división-año si aplica). La simulación es por club y por sesión (cookie httpOnly); no impersona la cuenta ni escribe asignaciones. Los permisos efectivos simulados alimentan UI y actions vía el override del resolvedor (#144); al cambiar de club o cerrar sesión se desactiva. Solo el Super Admin real, verificado en servidor, puede activarla (#145 / #67, 13/12/2026).

### Entrenamientos

El esquema semanal cuelga de la división-año, no de la división a secas (#130, decisión de Jerónimo del 12/12/2026). El año se materializa al guardar el primer esquema, igual que el plantel. Cada bloque tiene uno o más días, horario, y un lugar: una instalación de una sede del club (con nota opcional) o un lugar externo con nombre obligatorio y link opcional de Google Maps (#136, 13/12/2026), nunca los dos. El **inicio y fin de actividades** es de la división-año (un solo período; sin configurar, 1/1–31/12 de ese año) y se edita junto al selector de año, no en el esquema. Si dos división-año coinciden en instalación, día, horario y períodos, se avisa «Comparte cancha con …» y el guardado sigue. Los lugares externos no avisan. Cada división-año tiene sus propios esquemas.

Las sesiones (#131) se generan al guardar el esquema, una por cada día elegido entre el inicio y el fin de actividades de la división-año, inclusive. También se puede agregar un entrenamiento extra (puede caer fuera del período, dentro del año). Reprogramar, cambiar lugar o suspender (motivo opcional, se puede reactivar) afecta solo esa sesión y la marca. Al editar o borrar el esquema, o al achicar/agrandar el período, se regeneran las sesiones según el plan: quedan como están las pasadas (`fecha` anterior a hoy), las reprogramadas, las suspendidas y las que tengan asistencia; se borran las futuras regenerables que quedan fuera; al agrandar se completan las faltantes. Reactivar una suspendida le saca la suspensión y el motivo; si no estaba reprogramada, un guardado posterior del esquema sí puede actualizarla. La asistencia (#150 / #132) es una marca por jugador del plantel en esa sesión: **presencia** (`presente` \| `ausente`), **participación** (`normal` \| `diferenciado` \| `no_entreno` solo si presente; `null` si ausente), **justificada** (booleano si ausente; `false` o `null` si presente) y **nota** opcional. Migración desde #128: Presente → presente/normal, Ausente → ausente/sin justificar, Justificado → ausente/justificado (se conservan las notas). El **% de asistencia** cuenta todos los Presente (incluidos diferenciado y no entrenó) sobre las sesiones con asistencia registrada (no suspendidas ni sin marcas). El desglose separa Presentes (normal / diferenciado / no entrenó) y Ausentes (justificados / sin justificar), por sesión y por Persona / división-año. En la UI de toma (#151), Presente sin lesión activa queda en Normal con un toque; con badge operativo a la fecha de la sesión, Reposo preselecciona No entrenó y Diferenciado preselecciona Diferenciado (siempre editable). Ausente arranca en Sin justificar. Sin marca queda Sin cargar. No incluye al staff ni el estado Lesionado. Ver y tomar asistencia siguen los permisos de #144 (`entrenamientos.ver` / `entrenamientos.tomar_asistencia`). Una sesión suspendida no se edita y un año pasado se ve en solo lectura. Si hay al menos una marca, al regenerar el esquema esa sesión no se borra ni se pisa. Borrar el esquema no borra sesiones en cascada. Si dos sesiones no suspendidas de distintas división-año se solapan en fecha, instalación y horario, se avisa y no se bloquea; el borde exacto no cuenta, y un lugar externo tampoco.
### Contenidos

La base de contenidos es de cada club y la comparten entrenadores, DT y PF: no hay bases por división ni por persona. Se pega un link (Instagram, TikTok, YouTube Shorts u otra); se guarda el link y se muestra embebido, sin descargar el video. Cada ítem tiene link, título, descripción, tags libres y quién lo subió. La plataforma de origen se detecta del link. No hay duración, cantidad de jugadores ni material. Cualquiera con `entrenamientos.gestionar_contenidos` crea tags al cargar. Se filtra por tags y por quién lo subió. Permisos nuevos `entrenamientos.ver_contenidos` y `entrenamientos.gestionar_contenidos`, no solo-club: alcanza con tenerlos en algún alcance. Los reciben los roles seed Entrenador, DT y PF; el Admin de Club ya tiene todo el catálogo (#183 / #90, 19/12/2026).

### Plan del día

El plan del día lleva los objetivos del día y las filas con **bloque**, **minutos**, **intensidad**, **objetivo**, **actividad** y **puntos a tener en cuenta**. No lleva tiempo acumulado. La intensidad sigue la planilla: `MEDIA`, `ALTA` o `POR DIVISIÓN`. Un mismo plan puede abarcar varias divisiones, como M17 y M19 juntas. Se asocia a una fecha y a la sesión de cada una de esas divisiones en esa fecha: no se crea una sesión compartida. Las divisiones se resuelven a la división-año del año de la fecha, porque las sesiones pertenecen a la división-año. Si alguna división no tiene sesión ese día, el plan no se guarda y no se crea una sesión. Si una división tiene más de una sesión, hay que nombrar a cuál se vincula; si tiene exactamente una, se vincula esa. Una actividad puede asociarse a un contenido de la base o quedar sin contenido. Permisos nuevos `entrenamientos.ver_plan` y `entrenamientos.gestionar_plan`, no solo-club: para ver o armar un plan de varias divisiones-año hace falta el permiso en cada una, o a nivel club. Los reciben los roles seed Entrenador, DT y PF; el Admin de Club ya tiene todo el catálogo. El cuerpo del plan (objetivos y filas) queda separable para reutilizarlo en las rutinas de ratos libres (#184 / #90, 19/12/2026).

### Rutinas para ratos libres

La rutina por grupo de jugadores tiene la misma forma que el plan del día: objetivos, bloques y las columnas bloque, minutos, intensidad, objetivo, actividad y puntos a tener en cuenta, sin tiempo acumulado. La intensidad sigue `MEDIA`, `ALTA` o `POR DIVISIÓN`. Los jugadores se eligen en el momento, del plantel del año en curso; un grupo de una persona vale. Pueden ser de varias divisiones. La rutina guarda a qué jugadores se armó, con la división-año de ese plantel: eso no es un grupo reutilizable, y al armar otra rutina se vuelven a elegir. No lleva fecha y no se vincula a una sesión. Una actividad puede asociarse a un contenido de la base o quedar sin contenido. Permisos: los mismos del plan, `entrenamientos.ver_plan` y `entrenamientos.gestionar_plan`. Para ver o armar una rutina hace falta el permiso en cada división-año de los jugadores elegidos, o a nivel club. La pestaña Rutinas aparece junto a Planes, en Entrenamiento, para quien puede ver planes (#185 / #90, 19/12/2026).

La rutina por posición de juego, o por varias elegidas en el momento, reusa ese mismo cuerpo. No hay grupos de posiciones. Puede abarcar varias divisiones del mismo deporte, porque las posiciones son de ese deporte. Les llega a los jugadores del plantel actual de esas divisiones cuya lista de posiciones de juego de ese deporte incluye esa posición, o alguna de las elegidas. El plantel actual es el del año en curso, sin divisiones archivadas y sin exclusión activa. La rutina guarda las posiciones elegidas y, para cada jugador alcanzado, a qué posiciones suyas corresponde: queda disponible para la vista del jugador, sin marcar un principal. Si una división elegida no tiene jugadores con esas posiciones, no se guarda. No lleva fecha y no se vincula a una sesión. Permisos: los mismos del plan, en cada división-año alcanzada o a nivel club (#186 / #90, 19/12/2026).

### Torneos

El torneo es de un solo deporte y un año calendario, con nombre, logo opcional, condición, puntuación y desempate. Lo arma su creador: el Admin del club si es propio, el Super Admin si es de una entidad externa. No hay entidad organizadora ni categorías. La condición usa el mismo editor que las divisiones y se evalúa con el año del torneo; sin chequeos, puede jugar cualquier jugador de ese deporte en ese año. El creador edita nombre, logo, condición, puntuación y desempate. Desde la primera división-año anotada, deporte y año quedan fijos. Un torneo nuevo de rugby arranca con 4, 2 y 0, bonus ofensivo de 1 punto por al menos 4 tries y 1 punto por perder por 7 o menos; el bonus ofensivo puede pasar a 3 tries más que el rival. Otro deporte arranca con 3, 1 y 0, sin bonus. El desempate lo ordena el creador: en rugby, puntos, tries y diferencia de tantos entre los igualados, después diferencia de tantos en la tabla y tantos a favor; en otro deporte, puntos, diferencia de tantos y tantos a favor. Se borra solo si no hay resultado confirmado ni propuesta pendiente. Un torneo de un año anterior se ve y no se edita. El detalle tiene cuatro pestañas: General, Puntuación y desempate, Equipos participantes y Partidos. Las dos primeras son un solo formulario y se guardan juntas. El club invitado ve la puntuación y el desempate sin editarlos (#245, 24/12/2026). Permisos nuevos, solo-club: `torneos.ver` y `torneos.gestionar`. Los recibe el Admin de Club; el Super Admin puede todo. El torneo externo no lo ve el club (#201 / #68, 20/12/2026).

El rival externo vivía en una lista compartida y se reusaba en otros torneos. Solo el nombre era obligatorio; podía tener logo, dos colores, contacto, redes y sedes con dirección y link de Maps. Lo cargaba y lo editaba el club que lo creó, o el Super Admin. Otro club lo veía en la lista compartida y no lo editaba. No se vincula a un club de la app (#202 / #68, 20/12/2026). Lo reemplaza el club no afiliado (#228).

El rival externo pasa a ser un **club no afiliado**: un club que no es cliente, con nombre, escudo, colores, sedes, email, teléfono, dirección, web, ubicación, redes y deportes del catálogo. Solo el nombre es obligatorio. Se gestiona en Clubes del Super Admin, no en Torneos. El Super Admin crea uno ya aprobado y marca sus deportes. Un club, al armar un torneo, puede crear uno: queda propuesto, con el deporte de ese torneo, y lo ven ese club y el Super Admin. El Super Admin lo aprueba (lo ven todos), lo fusiona con uno existente (elige cada dato y los torneos pasan al existente) o lo descarta (el club creador lo sigue usando; al Super Admin ya no le aparece). Al sumarlo a un torneo solo aparecen los que tienen ese deporte: los aprobados, más los propuestos o descartados del propio club. Los rivales cargados antes se borran (#228, 21/12/2026).

Un club ve un torneo si lo creó o si tiene una invitación, también cuando el torneo es de una entidad externa. El creador manda una invitación por equipo, con un nombre visible, también a su propio club. El club acepta anotando una división-año de ese deporte y de ese año, aunque ningún jugador cumpla todavía la condición, y ve marcados a quienes no la cumplen. La misma división-año puede aceptar más de una invitación. El club puede rechazar; el rechazo queda y hace falta una invitación nueva. El creador puede retirar una invitación pendiente. El club que aceptó y el creador cambian el nombre visible; queda el último guardado. El creador, al invitar, ve el nombre del club y sus divisiones-año, no el plantel. El club no afiliado lo suma el creador, sin invitación. Un equipo o un rival se saca solo si todavía no tiene partidos; si el club invitado queda afuera después de aceptar, la invitación vuelve a pendiente y puede anotar de nuevo (#203 / #68, 20/12/2026).

Los jugadores de un partido los elige solo el DT de la división-año anotada. Si esa división presenta más de un equipo, el mismo DT elige cada uno. Primero se muestran los de esa división-año; también se puede elegir a quien está en alguna división-año del deporte ese año y cumple la condición del torneo. Esa condición es la única regla. Quien está en conflicto se puede elegir si la cumple, y se lo muestra marcado. Si el creador cambia la condición, los ya elegidos no se sacan solos: quien deja de cumplirla queda marcado y no se lo puede volver a elegir mientras no la cumpla. Un jugador no está en dos equipos del mismo torneo el mismo día. Un partido entre rivales, o en el que el club no juega, no lleva jugadores. Permiso nuevo, de división-año: `torneos.elegir_jugadores`. Lo recibe el DT; el Admin de Club también lo tiene en el catálogo, y elegir pide el rol en esa división-año (#205 / #68, 21/12/2026).

Los partidos los carga el creador, uno por uno, con fecha, hora, lugar y dos participantes cualesquiera; el mismo cruce puede repetirse. El lugar es una sede de un club de la app, una sede de un rival externo o un texto. El resultado corto son dos enteros de 0 o más; el empate vale y en rugby incluye siempre los tries. Lo envía quien gestiona el torneo en un club que juega, también si el rival no usa la app. Si ningún club de la app juega, lo carga el creador. El creador confirma o modifica, y con dos propuestas arma el resultado final. Mientras no está confirmado, el club puede reenviar. Después, solo el creador cambia el resultado. Los demás clubes ven solo el confirmado. Con resultado confirmado, el creador cambia fecha, hora y lugar; no cambia los dos participantes sin borrar antes el resultado. Borra un partido sin propuesta pendiente y sin resultado confirmado. La no presentación la marca el creador: en rugby el marcador de tabla es 28 a 0 y 4 tries para el que se presentó, y suma ganado más el bonus ofensivo; si no se presentó ninguno, no suma. En otro deporte, el que se presentó suma los puntos de ganado y el marcador queda 0 a 0, salvo que el creador cargue otro. Un equipo que se bajó después de jugar sigue en la tabla y sus partidos pendientes se marcan como no presentación. La tabla es una sola, con resultados confirmados y no presentaciones, y se recalcula si cambian la puntuación o el desempate. Un torneo de un año anterior muestra la tabla y no se edita (#204 / #68, 20/12/2026).

### Historial de lesiones

Las lesiones son parte del historial de la **Persona**, separadas de la asistencia (no hay estado «Lesionado» en el pase). `lesion` (Persona + club) y `lesion_evolucion` (línea de tiempo de solo agregado: sin edición ni borrado desde la app). Tres estados de actividad: `reposo_total`, `diferenciado` y `alta`. Se abre en reposo total o diferenciado; de diferenciado se puede volver a reposo total; con el alta, `fecha_alta_real` es obligatoria (por defecto hoy, editable, no anterior al inicio), y una lesión con alta no se reabre pero admite notas. Una Persona puede tener **varias lesiones activas** a la vez: no hay restricción de solapamiento. Al crear se registra la entrada inicial; cada cambio de estado o nota agrega una entrada con fecha/hora, autor y estado anterior → nuevo (#146 / #129, 13/12/2026).

Permisos: el ticket los nombra `lesiones:ver` y `lesiones:gestionar`; en el catálogo (que usa `modulo.accion`) quedan como **`lesiones.ver`** y **`lesiones.gestionar`**, en un módulo nuevo «Lesiones y evolución», ambos `soloClub: false` para que los pueda tener un rol de división-año. No se crean roles predefinidos nuevos: el Super Admin arma los suyos (kinesiólogo, médico, PF). Solo el rol seed Admin del club los recibe, porque tiene todo el catálogo. El alcance `club` aplica a todo el club; el de `division_anio`, a las Personas del plantel de esa división-año (`interno.tiene_permiso_sobre_persona`). Sin `lesiones.ver` la base no devuelve lesión ni evolución; sin `lesiones.gestionar` se rechaza crear o editar (mensaje de permiso, sin detalle). Agregar evolución, cambiar el estado o dar el alta alcanza con `lesiones.gestionar` (sin `lesiones.ver`): la lectura de la lesión para gestionarla y el guardado de la evolución pasan por las funciones `lesion_para_gestion` y `guardar_evolucion_lesion`, que verifican ese permiso; **ver** el historial sigue exigiendo `lesiones.ver`. No hay formulario para editar los datos de una lesión ya creada (zona, descripción, etc.): el marco de #147 solo prevé crear y evolucionar (decisión de producto).

**Lesionados en Personas:** no hay una pantalla aparte de lesionados. El filtro **Lesión** de Personas (`?lesion=activas`, `reposo_total` o `diferenciado`) cumple esa función, y todo link a las lesiones de alguien abre su ficha en la pestaña Lesiones. Quien tiene `lesiones.ver` pero no `personas.ver` (kinesiólogo, PF) entra a Personas y ve solo a quienes tienen una lesión activa a su alcance, sin documento, contacto ni roles: la base le devuelve nombre y planteles por la función `personas_con_lesion`. Reemplaza la decisión anterior de una pantalla separada (#243, 23/12/2026).

El **estado operativo por fecha** (`estado_operativo_personas` en SQL, `estadoOperativoPorFecha` en el dominio) devuelve `reposo_total` por sobre `diferenciado`, o nada. Una lesión cubre la fecha si `fecha_inicio` ≤ fecha y (`fecha_alta_real` nula o fecha < `fecha_alta_real`); una lesión que hoy tiene el alta **sí** da badge en las fechas en que estaba activa (antes de `fecha_alta_real`), y no desde esa fecha. El estado de ese día sale de la evolución (`lesion_evolucion`): el último cambio a reposo/diferenciado registrado hasta la fecha, o el primero si todos son posteriores (lesión cargada con inicio pasado). El badge de plantel usa siempre el día de hoy; el de asistencia, la fecha de la sesión. Lo consulta quien accede al plantel (`divisiones_anio.ver`) o a la asistencia (`entrenamientos.ver`) de esa Persona, sin `lesiones.ver` y sin exponer diagnóstico.

