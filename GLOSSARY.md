# El Club

La app del club: el club organiza sus torneos y, más adelante, su día a día. Las funcionalidades son las mismas para todos los clubes; cada uno personaliza su marca.

## Acceso

**Super Admin**:
Quien administra la app para todos los clubes: crea clubes y arma el catálogo de deportes. Es el único rol fijo del sistema (todos los permisos sobre todos los clubes). Puede entrar a cualquier club y ahí ve lo mismo que su Admin, más lo que solo hace el Super Admin (por ejemplo, editar el predio). También crea y cambia los roles de cada club.

**Admin**:
Quien administra un club. En los roles del club aparece como «Admin de Club» (el club puede cambiarlo o borrarlo). Una persona puede ser Admin de varios clubes.
_Avoid_: administrador del club

**Rol**:
Nombre, nivel y permisos del catálogo. Cada club arma los suyos. El nivel es club, deporte del club, actividad o división-año. El Super Admin deja roles iniciales que el club puede cambiar. El Super Admin del sistema es el único rol fijo. Los crean y los cambian el Admin del club y el Super Admin. Se asigna a una Persona por períodos (inicio y fin).
_Avoid_: puesto (el staff de una división-año usa roles de nivel `division_anio`)

**Permiso**:
Código estable en el catálogo en código (módulo + acción), con nombre y descripción. Los roles eligen de esa lista; sumar un permiso nuevo es agregarlo al catálogo.

**Panel del Super Admin**:
Donde el Super Admin gestiona lo que es de todos los clubes: Clubes (crear, entrar, y los clubes no afiliados), el catálogo de deportes, los torneos de una entidad externa y el rol fijo Super Admin. Solo lo ve el Super Admin.
_Avoid_: dashboard, sección Super Admin, modo Super Admin

**Panel del club**:
Donde se gestiona un club: Inicio, Deportes, Entrenamiento (Planes, Rutinas y Contenidos), Torneos, Personas y Club (General, Sedes y Accesos). Es el mismo para su Admin y para el Super Admin. Lo que solo hace el Super Admin aparece únicamente para él, marcado «Solo Super Admin».
_Avoid_: dashboard, admin del club, modo club

**Persona**:
Entidad base del club (#141): nombre, apellido, documento, fecha de nacimiento, sexo; email, teléfono y foto opcionales. El documento no se repite dentro del club. El historial (jugador, staff, roles y lesiones) cuelga de la Persona.
_Avoid_: usuario, miembro, socio, socia (como sinónimo de Persona)

**Cuenta**:
El acceso con el email dado de alta. Puede estar vinculada a una Persona de un club, o no. El avatar de la sesión es el de la cuenta.
_Avoid_: usuario (cuando se habla de la Persona)

**Configuración de la cuenta**:
El menú de la cuenta conectada. Se abre desde el avatar de la cuenta y reúne lo de esa cuenta, empezando por el modo de color cuando se puede elegir, y salir.
_Avoid_: settings, configuración del club

**Selector de panel**:
Está en la cabecera del menú y sirve para cambiar de panel, como los perfiles de un navegador. Al Super Admin le muestra el Panel del Super Admin y todos los clubes; al Admin, sus clubes. Si alguien tiene un solo panel, la cabecera solo lo muestra.
_Avoid_: selector de club, switch

**Club eliminado**:
Un club que el Super Admin eliminó desde su panel (soft delete). Sus datos quedan, pero sus Admins ya no lo ven ni lo administran y no tiene sitio a la vista. El Super Admin lo restaura desde «Ver eliminados».
_Avoid_: club borrado, club dado de baja

## Sedes y predios

**Sede**:
Un lugar físico del club, con nombre, dirección y ubicación.

**Instalación**:
Algo de una sede que el club usa y nombra, por ejemplo «Cancha 1» o «Pileta». Siempre es de un tipo de instalación.

**Tipo de instalación**:
La clase de una instalación (cancha de rugby, pileta, quincho…), igual para todos los clubes. Define la forma 3D y qué medidas se pueden configurar. «Otra» es un tipo más, con forma de bloque genérico.
_Avoid_: tipo propio, tipo del club

**Predio**:
La representación 3D de una sede: el área del predio más todo lo ubicado en ella. Una sede tiene a lo sumo un predio.
_Avoid_: mapa, plano

**Área del predio**:
El polígono, marcado sobre el mapa satelital, que delimita el predio.

**Origen del predio**:
El punto (latitud y longitud) desde el que se ubica todo el predio. Arranca en la ubicación de la sede, pero es propio del predio.

**Elemento del predio**:
Cualquier cosa ubicada en el predio: una instalación de la sede, un elemento de referencia o un elemento personalizado. Tiene posición en metros desde el origen del predio, rotación y medidas según su tipo (un elemento personalizado, en vez de medidas, tiene escala); un camino o una valla, en vez de posición y rotación, tiene sus puntos.

**Instalación sin ubicar**:
Una instalación de la sede que todavía no está en el predio. Al quitarla del predio vuelve a estar sin ubicar, pero sigue en la sede.

**Elemento de referencia**:
Algo ubicado en el predio que no es una instalación: árbol, piedra, bebedero, gradas, tribuna, luminaria, camino o valla. Su tipo vive en código y define su forma 3D y sus medidas. Puede tener un nombre propio opcional, que lo vuelve punto de referencia u homenaje («El ombú», «Gradas Tito»).
_Avoid_: referencia (a secas)

**Elemento personalizado**:
Algo propio de un club que no es una instalación ni un elemento de referencia, como un arco de entrada. El Super Admin lo arma con piezas y lo ubica en los predios de las sedes de ese club, las veces que haga falta. Si cambia, cambia en todos.
_Avoid_: elemento custom, elemento propio, tipo propio

**Pieza**:
Cada una de las formas simples con las que se arma un elemento personalizado: muro, arco, columna, techo, rampa o árbol. Tiene posición, dimensiones, rotación y color.
_Avoid_: primitiva

**Gradas**:
Elemento de referencia: escalones descubiertos, con largo, ancho y alto. La cantidad de escalones sale del alto.

**Tribuna**:
Elemento de referencia: gradas con techo, con las mismas medidas. No es una instalación.

**Luminaria**:
Elemento de referencia que da luz de noche. Hay dos: la **torre de luces**, que ilumina hacia su frente (una cancha), y el **farol**, que ilumina a su alrededor. Cuanto más alta, más lejos llega.

**Camino**:
Elemento de referencia que se dibuja punto a punto: una franja sobre el pasto, con su ancho. Guarda sus puntos en metros desde el origen del predio, en vez de posición y rotación.

**Valla**:
Elemento de referencia que se dibuja punto a punto, como el camino: un cerco con su alto.
_Avoid_: cerco, alambrado

**Leyenda**:
La lista numerada que acompaña el predio 3D y explica qué es cada número. Un elemento del predio entra o no en la leyenda; lo que entra lleva un número según el orden de la leyenda, y lo demás es decorado.
_Avoid_: referencias

**Descripción** (de un elemento del predio):
Texto corto, de hasta 280 caracteres y sin formato, que se ve en la leyenda y al tocar el número en el 3D. No son las notas internas de la instalación.

**Entorno** (del predio):
El paisaje inventado que rodea el predio en el 3D: campos, calles, casas, árboles y montañas. No representa el lugar real, no se edita y no sale de ningún dato.

**Predio armado**:
Un predio con área y al menos una instalación ubicada. Solo un predio armado se muestra en el club.

## Deportes

**Deporte**:
Lo que se juega en un club, con nombre, ícono, descripción y tipo de cancha; por ejemplo «Rugby». Lo crea el Super Admin. No tiene condición.

**Catálogo de deportes**:
Todos los deportes que creó el Super Admin. Es el mismo para todos los clubes.
_Avoid_: lista de deportes, tipos de deporte

**Deportes del club**:
Los deportes del catálogo que el Super Admin habilitó en un club, al crearlo o después. El Admin del club no suma ni quita deportes. Quitar uno lo **archiva** si ya tuvo plantel en alguna división-año, o lo borra del todo si nunca tuvo jugadores ni staff. Si el Super Admin borra del catálogo un deporte que el club tenía, el club lo sigue viendo, marcado como borrado, y no se puede volver a habilitar.

**Formato**:
Una variante de un deporte del catálogo, por ejemplo «Rugby 15» o «Rugby 7». No se carga desde la app; los que existen se pueden elegir. Una actividad puede elegir el suyo; el formato es opcional. Si el formato tiene tipo de cancha, ese pisa el del deporte.
_Avoid_: modalidad, categoría

**Tipo de cancha**:
El tipo de cancha del deporte, definido por el Super Admin. Un formato puede tener otro si el suyo es distinto.

**Actividad**:
Agrupación de un deporte habilitado en el club, con nombre, condición y formato opcional. La crea el Admin del club. Toda división pertenece a una actividad. Si el club no quiere agrupar, crea una sola actividad para ese deporte. Se archiva si ya tuvo plantel (y se archivan sus divisiones) o se borra del todo si nunca tuvo jugadores ni staff (y se borran con ella).
_Avoid_: disciplina, rama

**Condición**:
Lo que tiene que cumplir una persona para pertenecer a un plantel: chequeos unidos por Y (todos) u O (alguno), con como máximo un subnivel, un grupo de chequeos con su propio Y/O. Sin chequeos, la cumple cualquier persona. Se lee en texto: «Masculino y 16 años o más». Es la misma forma para actividades, divisiones y torneos.
_Avoid_: requisito, regla, filtro

**Condición efectiva**:
Todo lo que se evalúa para sugerir o marcar conflicto en una división-año: la condición de la actividad y la de la división. Se lee «Hasta 12 años, y además 6 años o más».
_Avoid_: inscripción al deporte

**Jugador**:
Una Persona que participa en el plantel de al menos una división-año de un deporte. Es jugador **de ese deporte en un año** si está en alguna división-año de ese deporte en ese año; el historial lo hace jugador de años anteriores, no del año en curso. Dejar el plantel no lo saca del padrón: sigue siendo Persona del club. No hay inscripción explícita al deporte aparte del plantel.
_Avoid_: deportista, atleta, inscripción al deporte

**Posición de juego**:
Lugar nombrado que un deporte distingue en el juego, por ejemplo pilar o apertura en rugby. Las define el Super Admin en el catálogo de ese deporte, iguales para todos los clubes, con un orden. En un deporte el nombre no se repite. Al eliminar una que alguien usa, sale del catálogo y queda para quien ya la tenía.
_Avoid_: puesto, puesto de juego, posición (a secas: en el predio es el lugar en metros de un elemento), posición sugerida

**Posiciones de juego de la Persona**:
Lista plana, por deporte, de las posiciones de juego en las que esa Persona podría jugar. Es opcional. No hay principal ni alternativas. Solo se carga si alguna vez estuvo en un plantel de ese deporte, y sigue aunque este año no esté. Cada alta y cada baja queda en el historial, con fecha y quién. En un año pasado, el plantel muestra la lista al 31/12 a las 23:59, hora de Argentina. La lista no restringe en qué posición juega un partido. En la interfaz se dice «posiciones de juego».
_Avoid_: puestos sugeridos, posición principal, posiciones alternativas

**Chequeo**:
Una pregunta de una condición sobre un dato de la persona: el sexo, la edad que cumple en el año evaluado (año de la división-año menos año de nacimiento) o el año de nacimiento. La edad y el año llevan desde, hasta o los dos.

**Deporte borrado**:
Un deporte que el Super Admin sacó del catálogo. No desaparece (soft delete): queda en «Ver borrados», ya no se edita y los clubes no lo pueden elegir.

**División**:
Agrupación de una actividad del club (por edad, sexo u otra condición) con nombre propio del club — por ejemplo «Los Charitos» o «M18». La crea su Admin; el nombre es solo descriptivo: quién puede entrar lo sugiere la condición de la actividad y la de la división. Tiene un orden de visualización que define el Admin. Un jugador puede estar en dos divisiones de la misma actividad si cumple la condición de cada una. La condición se evalúa contra el año de cada división-año; no asigna pertenencia sola.
_Avoid_: categoría del club, categoría (para lo del club)

**División-año**:
La instancia de una división en un año calendario concreto: ahí se arma el plantel definitivo (jugadores y staff) de ese año. Por defecto se muestra el año en curso; se pueden ver otros años con un selector. Nace vacía, con candidatos sugeridos, y se puede traer el plantel del año anterior (jugadores, staff o ambos, en momentos distintos). Tiene un **inicio y fin de actividades** opcional (un solo período para toda la división-año); si no está cargado, el período efectivo es el 1 de enero al 31 de diciembre de ese año. Los años pasados son solo lectura; el año en curso y los futuros se pueden editar.
_Avoid_: temporada (salvo que el club la nombre así), división a secas (cuando se habla del plantel de un año)

**Inicio y fin de actividades**:
El período de la división-año durante el cual se generan las sesiones a partir de los esquemas semanales. Es de la división-año, no del esquema. Si no está configurado, vale el año calendario completo.
_Avoid_: temporada (como sinónimo técnico), fechas del esquema

**Esquema semanal**:
El patrón recurrente de entrenamientos de una división-año: días de la semana, horario y lugar. No lleva fechas de inicio ni fin: el período lo define la división-año. El lugar es una instalación del club (con nota opcional) o un **lugar externo**.
_Avoid_: cronograma, grilla

**Lugar externo**:
Sitio de entrenamiento fuera de las instalaciones del club: tiene nombre obligatorio y un link opcional de Google Maps (como las sedes; sin buscador Places). No genera aviso de cancha compartida.
_Avoid_: dirección libre (como único campo), pin sin nombre

**Sesión**:
Un entrenamiento de una división-año en una fecha, con horario y lugar. Sale del esquema semanal o es un entrenamiento extra.
_Avoid_: clase, turno, práctica

**Pase de asistencia**:
El registro de una sesión sobre los jugadores del plantel, también los que están en conflicto. Cada jugador tiene **presencia** (Presente o Ausente). Si está Presente, una **participación**: Normal, Diferenciado o No entrenó. Si está Ausente, queda **Justificado** o **Sin justificar**. La nota es opcional en ambos casos. Si nadie lo marcó, queda **Sin cargar**. No incluye al staff y no tiene estado Lesionado: la lesión se muestra aparte (badge operativo). En una sesión suspendida no se pasa. En un año pasado se ve y no se edita. Con al menos una marca, regenerar el esquema no borra ni pisa esa sesión.
_Avoid_: lesionado (como estado del pase), asistencia del staff, falta

**Sesión computada**:
Sesión de una división-año que cuenta para el resumen de asistencia: no está suspendida y ya tiene asistencia cargada.
_Avoid_: sesión jugada, sesión válida

**Resumen de asistencia**:
La lectura, por jugador del plantel y por período, de Presentes (con desglose Normal / Diferenciado / No entrenó), Ausentes (justificados / sin justificar), sesiones computadas y el porcentaje de presentes (todos los Presente sobre computadas). En la ficha de la Persona acompaña cada división-año en la que jugó.
_Avoid_: estadística, reporte

**Entrenamiento extra**:
Una sesión de la división-año que no sale del esquema semanal.
_Avoid_: sesión suelta, amistoso

**Contenido**:
Un ítem de la base del club: un link (Instagram, TikTok, YouTube u otra plataforma) con título, descripción, tags libres y quién lo subió. Se muestra embebido; no se descarga el video. La base es del club y la ven y amplían quienes tienen `entrenamientos.ver_contenidos` / `entrenamientos.gestionar_contenidos`.
_Avoid_: ejercicio (cuando se habla del link guardado), video descargado

**Plan del día**:
La planificación de un entrenamiento en una fecha: objetivos del día y filas con bloque, minutos, intensidad, objetivo, actividad y puntos a tener en cuenta. No lleva tiempo acumulado. Puede abarcar varias divisiones; se vincula a la sesión de cada división-año en esa fecha, sin crear una sesión compartida. Una actividad puede asociarse o no a un contenido de la base. Se ve y se arma con `entrenamientos.ver_plan` / `entrenamientos.gestionar_plan`.
_Avoid_: rutina (cuando se habla del plan de la sesión), sesión compartida

**Rutina para ratos libres**:
Trabajo que un grupo de jugadores, o quienes tienen una posición de juego o varias, hace a su tiempo, fuera de la sesión. El grupo o las posiciones de juego se eligen en el momento; no hay entidad grupo ni grupos de posiciones. Puede abarcar varias divisiones; si es por posición de juego, esas divisiones son del mismo deporte. El cuerpo es el mismo que el plan del día. No lleva fecha ni se vincula a una sesión. Se ve y se arma con los mismos permisos del plan.
_Avoid_: plan del día, grupo guardado, puesto, grupos de puestos

**Archivado** (deporte del club, actividad o división):
Estado de un deporte del club, una actividad o una división que ya tuvo plantel en alguna división-año y se quitó o dejó de usar: no aparece en las listas activas para armar el año en curso, pero conserva el historial y los años pasados en solo lectura. Solo se borra del todo si nunca tuvo jugadores ni staff. Si se archiva una actividad, se archivan sus divisiones.
_Avoid_: borrado (cuando hay historial), eliminado

**Plantel**:
Los jugadores y el staff confirmados de una división-año. Entrar al plantel es explícito; la condición solo sugiere candidatos. Una persona puede estar en varios planteles el mismo año (mismo u otro deporte). **Quitar** del plantel borra esa participación de ese año como si nunca hubiera estado; **excluir** es otra acción (con motivo).
_Avoid_: lista automática, inscripción

**Candidato**:
Persona que cumple la condición efectiva de una división-año, no está en el plantel, no está excluida en ese año, y no arrastra exclusión del año anterior en la misma división. Es una sugerencia; hay que confirmarla para que pase al plantel. Quien cumple la condición pero está excluida (o arrastra exclusión) puede seguir apareciendo al buscar o en la lista de quienes cumplen; no como candidata sugerida.
_Avoid_: jugador automático, elegible (a secas)

**En conflicto**:
Estado de un jugador ya en el plantel que deja de cumplir la condición efectiva, o que se agregó a mano sin cumplirla. No se lo saca solo: queda marcado con el motivo hasta que alguien lo resuelva (dejarlo, quitarlo o excluirlo).
_Avoid_: salida automática, invalidado

**Excluido**:
Jugador que estaba en el plantel de una división-año y el Admin marcó fuera con un motivo puntual (por ejemplo no quiere jugar este año). Sale del plantel y no aparece como candidato sugerido de esa división-año. Al abrir el año siguiente de la misma división, la exclusión se arrastra (sigue sin sugerirse); puede figurar entre quienes cumplen la condición o en el buscador para reincorporarlo. Al reincorporarlo deja de estar excluido y vuelve al plantel; lo sucedido queda en el historial de la Persona con fechas. No es lo mismo que **quitar** del plantel (sin motivo, como si nunca hubiera estado).
_Avoid_: sacado, eliminado del plantel (eso es quitar, no excluir)

**Historial de la Persona**:
Registro en la ficha de la Persona de sus roles (club y división-año, con inicio y fin) y su paso por divisiones-año como jugador y como integrante del staff. Quedan con fecha el alta al plantel, la exclusión (con motivo), la reincorporación, el alta/baja de cada puesto de staff y el alta/baja de cada posición de juego. «En conflicto» es estado del plantel vigente, no un evento del historial. Si lo **quitaron** del plantel, no deja rastro (como si nunca hubiera estado).
_Avoid_: currículum, trayectoria (si se usa para otra cosa)

**Lesión**:
Problema físico de una Persona, con fecha de inicio, zona del cuerpo, diagnóstico o descripción corta, y un estado de actividad: **Reposo total**, **Diferenciado** (carga reducida) o **Alta** (alta médica, lesión cerrada). Forma parte del historial de la Persona y es independiente de la asistencia. Una Persona puede tener varias lesiones activas a la vez. Cada una lleva una **evolución**: línea de tiempo de solo agregado con notas y cambios de estado, con autor y fecha/hora. Se gestiona con los permisos `lesiones.ver` y `lesiones.gestionar`.
_Avoid_: lesionado como estado del pase de asistencia

**Estado operativo**:
Badge de una Persona en una fecha según sus lesiones activas: Reposo total (gana sobre Diferenciado), Diferenciado o ninguno. Se puede consultar sin acceso al diagnóstico.
_Avoid_: estado de salud

## Torneos

**Torneo**:
Competencia de un solo deporte y un año calendario, con nombre, logo opcional, condición de jugadores, puntuación y desempate. Lo arma su creador. No tiene categorías.
_Avoid_: categoría, campeonato

**Creador del torneo**:
Quien arma y edita el torneo en la app: el Admin del club si el torneo es propio, el Super Admin si es de una entidad externa.
_Avoid_: organizador (si se usa para otra cosa), dueño

**Condición del torneo**:
Lo que tiene que cumplir un jugador para poder jugar ese torneo. Tiene la misma forma que la condición de una división y se evalúa con el año del torneo. Sin chequeos, la cumple cualquier jugador de ese deporte en ese año. Es la única regla para poder jugar.
_Avoid_: categoría, categoría superior

**Invitación**:
Pedido del creador a un club para presentar un equipo, con un nombre visible. El club la acepta anotando una división-año del año del torneo, o la rechaza. El creador también se invita a sí mismo.
_Avoid_: inscripción

**Participante**:
Un equipo del torneo: el de un club, atado a una división-año, o un club no afiliado. Una misma división-año puede dar más de un participante, por ejemplo M17 A y M17 B, con el mismo plantel y el mismo DT.
_Avoid_: inscripto, equipo anotado

**Club no afiliado**:
Club que no es cliente de la app. Tiene los datos de un club y una lista de deportes; solo el nombre es obligatorio. El Super Admin lo gestiona en Clubes. Un club puede proponer uno al armar un torneo.
_Avoid_: rival externo, club externo, rival a secas

**Club propuesto**:
Club no afiliado que creó un club al armar un torneo. Lo ven ese club y el Super Admin hasta que se aprueba, se fusiona o se descarta.
_Avoid_: rival pendiente

**Resultado corto**:
Marcador confirmado de un partido: los puntos de cada participante y, en rugby, los tries de cada lado. Lo envía el club y lo confirma el creador. El detalle de incidencias queda para #93.
_Avoid_: planilla, incidencias (cuando se habla de este resultado)

**No presentación**:
Partido en el que un participante no se presentó. Lo marca el creador. En rugby, el marcador de tabla es 28 a 0 y 4 tries para el que se presentó.
_Avoid_: walkover, ausencia

**Punto bonus**:
Punto extra de la tabla. El torneo define la condición y cuántos puntos da. En rugby, por defecto, 1 por al menos 4 tries y 1 por perder por 7 o menos.
_Avoid_: bonus a secas

**Tabla de posiciones**:
Orden de los participantes según la puntuación y el desempate del torneo, calculado con los resultados confirmados y las no presentaciones.
_Avoid_: ranking, clasificación

**Puesto del staff**:
Antes, función fija en la división-año (entrenador, manager, director técnico, preparador físico). Desde #143 el staff se asigna con roles de alcance `division_anio` del catálogo; esos cuatro viven como roles seed.
_Avoid_: rol (si se usa para otra cosa)

**Integrante del staff**:
Persona con un rol de alcance `division_anio` vigente en esa división-año. Siempre cuelga de la ficha de Persona. Puede tener varios roles en la misma división-año y en varias. No se evalúa con la condición del plantel de jugadores.
_Avoid_: staff (a secas), miembro del staff, usuario del staff
