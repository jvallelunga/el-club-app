# Historial del socio y archivo en vez de cascada

El historial del socio es una tabla de eventos (`alta_plantel`, `exclusion`, `reincorporacion`, `alta_puesto`, `baja_puesto`) con fecha. «En conflicto» no se guarda: se calcula al leer el plantel. Quitar del plantel borra los eventos de jugador de esa división-año (alta, exclusión y reincorporación), como si no hubiera estado. La baja de un puesto sí queda.

Excluir y reincorporar no pasan por quitar. #122 mueve la fila del plantel; el comando solo fecha el evento (`anotarExclusionEnHistorial`, `anotarReincorporacionEnHistorial`). El alta queda. La reincorporación no escribe otra alta. Si solo arrastra la exclusión del año anterior, este año se anota como alta, no como reincorporación.

Un deporte del club o una división con jugadores, staff, eventos o una exclusión que sigue abierta no se borra: se marca `archivado_en`. Una exclusión ya reincorporada (`reincorporado_en`) no cuenta: después de quitar, si no queda plantel, staff ni otro historial, se borra. Deja de aparecer para armar el año en curso; los años pasados se consultan en solo lectura. La clave foránea del historial hacia la división-año es `ON DELETE RESTRICT`, así un borrado no se lleva el historial. Sin plantel, el borrado de siempre sigue.

Decidido el 12/12/2026 con Jerónimo, en #116 y #126.
