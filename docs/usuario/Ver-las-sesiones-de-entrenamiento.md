# Ver las sesiones de entrenamiento

Una **sesión** es un entrenamiento de una división-año en una fecha, con horario y lugar. Sale del [esquema semanal](Configurar-el-esquema-semanal) o es un **entrenamiento extra**. La lista la ve un Admin del club, en la pestaña **Entrenamientos**.

## Abrir las sesiones

1. Entrá a las [actividades del deporte](Gestionar-divisiones-de-un-deporte).
2. Tocá el nombre de la división.
3. En **Año**, elegí el año.
4. Tocá **Entrenamientos**.

Debajo del esquema está **Sesiones**. Cada fila muestra la fecha (por ejemplo «Mar 15/12»), el horario, el lugar y el conteo del pase con porcentaje y desglose (por ejemplo «78 % · Presentes 25 (N 21 · D 3 · No 1) · Ausentes 7 (J 3 · S 4)»). El enlace **Asistencia** abre el [pase](Pasar-la-asistencia) de esa sesión. Si podés ver planes y esa sesión ya tiene uno, la fila también muestra **Plan del día**: [Armar el plan del día](Armar-el-plan-del-dia).

El filtro arranca en **Próximas** del mes en curso. En un año futuro arranca en **Próximas** de enero. En un año pasado, en **Pasadas** de diciembre. **Próximas** incluye hoy; **Pasadas** son las de antes de hoy. Con las flechas (**Mes anterior**, **Mes siguiente**) cambiás de mes dentro de ese año. Si no hay ninguna en ese recorte, dice «No hay sesiones en este período.»

Una sesión del esquema que cambiaste lleva **Modificada**. Un entrenamiento extra lleva **Extra**. Una suspendida lleva **Suspendida** y, si cargaste motivo, «Motivo: …».

## Reprogramar una sesión

1. En la fila, tocá **Acciones** y después **Reprogramar**.
2. El panel se llama **Reprogramar sesión** y la fecha. Dice que cambia solo esta fecha y que el resto del esquema sigue igual.
3. Completá **Fecha** (dentro del año; puede quedar fuera del [período de actividades](Configurar-inicio-y-fin-de-actividades)), **Desde**, **Hasta** y el **Lugar**: **Instalación del club** (con **Sede**, **Instalación** y **Nota** opcional) o **Lugar externo** (**Nombre** obligatorio y **Link de Google Maps** opcional).
4. Tocá **Guardar cambios**.

La sesión queda **Modificada**. Las demás del esquema no cambian.

## Suspender o reactivar

1. En **Acciones**, tocá **Suspender**.
2. El diálogo **Suspender** y la fecha dice que la sesión queda marcada como suspendida y que podés reactivarla si fue un error.
3. **Motivo (opcional)** puede quedar vacío (el ejemplo del campo es «Lluvia, feriado…»).
4. Confirmá con **Suspender**.

Para volver atrás, en **Acciones** tocá **Reactivar**. El diálogo dice que vuelve al horario y lugar que tenía, sin el motivo de suspensión. Confirmá con **Reactivar**.

En una sesión suspendida el enlace **Asistencia** abre el aviso de que no se pasa asistencia. El [resumen](Ver-el-resumen-de-asistencia) no la cuenta.

Si la reactivás y no estaba **Modificada**, un guardado posterior del esquema puede volver a actualizarla.

## Agregar un entrenamiento extra

1. En **Sesiones**, tocá **Extra**.
2. El panel **Entrenamiento extra** dice que es una sesión suelta, fuera del esquema semanal.
3. Completá **Fecha** (dentro del año; puede quedar fuera del período de actividades), **Desde**, **Hasta** y el **Lugar**, igual que al reprogramar.
4. Tocá **Guardar**.

La fila lleva **Extra**.

## Cancha compartida

Si la sesión coincide en fecha, instalación y horario con una sesión no suspendida de otra división-año del club, la fila y el formulario dicen «Comparte cancha con …». Se puede guardar igual. Un lugar externo no avisa. Una sesión suspendida no ocupa la cancha. Que una termine cuando la otra empieza no cuenta.

Cada división-año tiene sus propias sesiones. Si dos divisiones entrenan juntas, cada una carga la suya.

## Notas

- Si la fecha o el horario no cierran, la app lo dice: «La fecha tiene que estar dentro de» el año; «La hora de inicio tiene que ser anterior a la de fin.»; «Elegí una instalación del club o un lugar externo.»
- La nota del lugar puede tener hasta 120 caracteres. El nombre del lugar externo y el motivo de suspensión, hasta 200.
- Al crear un esquema, las sesiones de todo el [período de actividades](Configurar-inicio-y-fin-de-actividades) aparecen, también las que ya pasaron. Al editarlo después, o al cambiar el período, se actualizan según el plan: una pasada, una **Modificada**, una **Suspendida** o una con al menos una marca del pase queda como está.
- En un año pasado no están **Extra** ni **Acciones**. El cartel dice «Año pasado: solo lectura.»
- Si la división o el deporte están archivados, cualquier año dice «Archivado: se consulta en solo lectura.» y las sesiones no se editan.
- Solo un Admin del club gestiona las sesiones.
