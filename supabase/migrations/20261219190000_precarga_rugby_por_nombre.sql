-- Precarga de rugby cuando el deporte no se llama exactamente «Rugby» (#92).
--
-- La migración 20261219150000 solo insertaba si lower(nombre) = 'rugby'. El
-- catálogo vivo usa «Rugby Masculino», así que quedó vacío. Esta migración
-- suma las diez posiciones, en ese orden, a cada deporte no borrado cuyo
-- nombre recortado en minúsculas es «rugby» o empieza por «rugby ».
-- Si el deporte ya tiene otras posiciones, agrega las que falten sin
-- repetir nombres y deja las filas existentes. Una segunda aplicación no
-- inserta nada.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

with deportes_rugby as (
  select d.id
  from public.deporte d
  where d.borrado_en is null
    and (
      lower(btrim(d.nombre)) = 'rugby'
      or lower(btrim(d.nombre)) like 'rugby %'
    )
),
catalogo as (
  select *
  from (
    values
      ('Pilar', 1),
      ('Hooker', 2),
      ('Segunda línea', 3),
      ('Ala', 4),
      ('Octavo', 5),
      ('Medio scrum', 6),
      ('Apertura', 7),
      ('Centro', 8),
      ('Wing', 9),
      ('Fullback', 10)
  ) as v(nombre, orden_catalogo)
),
faltantes as (
  select
    dr.id as deporte_id,
    c.nombre,
    c.orden_catalogo
  from deportes_rugby dr
  cross join catalogo c
  where not exists (
    select 1
    from public.posicion_de_juego p
    where p.deporte_id = dr.id
      and lower(p.nombre) = lower(c.nombre)
  )
),
con_orden as (
  select
    f.deporte_id,
    f.nombre,
    coalesce(
      (select max(p.orden) from public.posicion_de_juego p where p.deporte_id = f.deporte_id),
      0
    ) + row_number() over (
      partition by f.deporte_id
      order by f.orden_catalogo
    ) as orden
  from faltantes f
)
insert into public.posicion_de_juego (deporte_id, nombre, orden)
select deporte_id, nombre, orden
from con_orden;
