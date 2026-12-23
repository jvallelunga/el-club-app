-- Elementos personalizados (#240).
--
-- Un elemento personalizado es algo propio de un club que no está entre los
-- elementos de referencia (por ejemplo, un arco de entrada). El Super Admin lo
-- arma con piezas simples y lo pone en los predios de las sedes del club.
--
-- elemento_personalizado: el nombre y sus piezas, una lista jsonb de
-- {tipo, x, y, z, ancho, alto, profundidad, rotacion, color, texto, techo}.
-- Los tipos y los colores viven en código
-- (src/dominio/elemento-personalizado.ts); la base solo acepta sus claves.
-- Escribe solo el Super Admin; leen los Admins del club.
--
-- elemento_predio suma:
-- - elemento_personalizado_id: el elemento del club que se pone en el predio.
--   Cada fila es una instalación, un elemento de referencia o uno
--   personalizado. El mismo se puede poner varias veces. Si se borra, sale de
--   los predios.
-- - escala: cuánto se agranda o se achica; 1 es el tamaño con el que se armó.
--
-- guardar_predio() suma p_personalizados, con null por defecto: quien no lo
-- manda no toca los elementos personalizados ya puestos.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.elemento_personalizado (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  nombre text not null,
  piezas jsonb not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists elemento_personalizado_club_id_idx
  on public.elemento_personalizado (club_id);

alter table public.elemento_personalizado drop constraint if exists elemento_personalizado_nombre_check;
alter table public.elemento_personalizado add constraint elemento_personalizado_nombre_check
  check (char_length(btrim(nombre)) >= 1 and char_length(nombre) <= 60);

-- De 1 a 100 piezas y todas válidas. Se cuentan las que cumplen: una pieza sin
-- algún campo, o con un campo de otro tipo, no cumple.
alter table public.elemento_personalizado drop constraint if exists elemento_personalizado_piezas_check;
alter table public.elemento_personalizado add constraint elemento_personalizado_piezas_check check (
  case
    when jsonb_typeof(piezas) = 'array' then
      jsonb_array_length(piezas) between 1 and 100
      and jsonb_array_length(piezas) = jsonb_array_length(jsonb_path_query_array(piezas, 'strict $[*] ? (
        (@.tipo == "caja" || @.tipo == "arco" || @.tipo == "cilindro"
          || @.tipo == "techo" || @.tipo == "rampa" || @.tipo == "arbol")
        && @.x.type() == "number" && @.x >= -50 && @.x <= 50
        && @.y.type() == "number" && @.y >= 0 && @.y <= 50
        && @.z.type() == "number" && @.z >= -50 && @.z <= 50
        && @.ancho.type() == "number" && @.ancho > 0 && @.ancho <= 50
        && @.alto.type() == "number" && @.alto > 0 && @.alto <= 50
        && @.profundidad.type() == "number" && @.profundidad > 0 && @.profundidad <= 50
        && @.rotacion.type() == "number" && @.rotacion >= 0 && @.rotacion < 360
        && (@.color == "cal" || @.color == "piedra" || @.color == "terracota"
          || @.color == "carbon" || @.color == "club" || @.color == "club-2")
        && (@.texto == null || (@.texto.type() == "string" && @.texto like_regex "^.{1,18}$"))
        && (@.techo == null || @.techo == "dos-aguas" || @.techo == "piramidal")
      )', '{}', true))
    else false
  end
);

comment on table public.elemento_personalizado is
  'Elemento 3D propio de un club (por ejemplo, un arco de entrada), armado por el Super Admin con piezas simples. Se pone en los predios de las sedes del club.';
comment on column public.elemento_personalizado.piezas is
  'Lista de piezas {tipo, x, y, z, ancho, alto, profundidad, rotacion, color, texto, techo}, en metros desde el centro del elemento y grados en sentido horario. Tipos y colores: src/dominio/elemento-personalizado.ts.';

revoke all on table public.elemento_personalizado from public, anon;
grant select, insert, update, delete on table public.elemento_personalizado
  to authenticated, service_role;

alter table public.elemento_personalizado enable row level security;
alter table public.elemento_personalizado force row level security;

drop policy if exists elemento_personalizado_select on public.elemento_personalizado;
create policy elemento_personalizado_select on public.elemento_personalizado
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists elemento_personalizado_insert on public.elemento_personalizado;
create policy elemento_personalizado_insert on public.elemento_personalizado
  for insert
  to authenticated
  with check (interno.es_super_admin());

drop policy if exists elemento_personalizado_update on public.elemento_personalizado;
create policy elemento_personalizado_update on public.elemento_personalizado
  for update
  to authenticated
  using (interno.es_super_admin())
  with check (interno.es_super_admin());

drop policy if exists elemento_personalizado_delete on public.elemento_personalizado;
create policy elemento_personalizado_delete on public.elemento_personalizado
  for delete
  to authenticated
  using (interno.es_super_admin());

-- ---------------------------------------------------------------------------
-- Puesto en un predio.
-- ---------------------------------------------------------------------------

alter table public.elemento_predio add column if not exists elemento_personalizado_id uuid
  references public.elemento_personalizado (id) on delete cascade;
alter table public.elemento_predio add column if not exists escala double precision;

create index if not exists elemento_predio_elemento_personalizado_id_idx
  on public.elemento_predio (elemento_personalizado_id)
  where elemento_personalizado_id is not null;

-- Cada fila es una sola cosa.
alter table public.elemento_predio drop constraint if exists elemento_predio_instalacion_o_referencia_check;
alter table public.elemento_predio drop constraint if exists elemento_predio_una_sola_cosa_check;
alter table public.elemento_predio add constraint elemento_predio_una_sola_cosa_check
  check (num_nonnulls(instalacion_id, tipo_referencia, elemento_personalizado_id) = 1);

alter table public.elemento_predio drop constraint if exists elemento_predio_escala_check;
alter table public.elemento_predio add constraint elemento_predio_escala_check check (
  case
    when elemento_personalizado_id is null then escala is null
    else escala is not null and escala between 0.1 and 10
  end
);

comment on table public.elemento_predio is
  'Lo ubicado en el predio de una sede: una instalación de la sede (a lo sumo una vez cada una), un elemento de referencia o un elemento personalizado del club. Posición [este, norte] en metros desde el origen del predio y rotación en grados (sentido horario), o, si es un camino o una valla, una lista de puntos. Medidas según el tipo.';
comment on column public.elemento_predio.elemento_personalizado_id is
  'El elemento personalizado del club que se dibuja, o null si es una instalación o un elemento de referencia.';
comment on column public.elemento_predio.escala is
  'Solo elementos personalizados: de 0,1 a 10. Con 1, el tamaño con el que se armó.';

-- La instalación tiene que ser de la sede del predio y el elemento
-- personalizado, del club de esa sede.
create or replace function interno.validar_elemento_predio()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.instalacion_id is not null and not exists (
    select 1
    from public.instalacion i
    join public.predio p on p.sede_id = i.sede_id
    where i.id = new.instalacion_id
      and p.id = new.predio_id
  ) then
    raise exception 'La instalación no es de la sede del predio.'
      using errcode = '23514';
  end if;
  if new.elemento_personalizado_id is not null and not exists (
    select 1
    from public.elemento_personalizado e
    where e.id = new.elemento_personalizado_id
      and e.club_id = interno.club_id_de_predio(new.predio_id)
  ) then
    raise exception 'El elemento personalizado no es del club de la sede.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function interno.validar_elemento_predio() from public, anon;

drop trigger if exists validar_elemento_predio on public.elemento_predio;
create trigger validar_elemento_predio
  before insert or update of predio_id, instalacion_id, elemento_personalizado_id on public.elemento_predio
  for each row
  execute function interno.validar_elemento_predio();

-- ---------------------------------------------------------------------------
-- Guardar el predio: ahora también los elementos personalizados.
-- ---------------------------------------------------------------------------

-- La firma cambia (suma p_personalizados): se borra la de seis parámetros.
drop function if exists public.guardar_predio(uuid, double precision, double precision, jsonb, jsonb, jsonb);

-- p_instalaciones y p_referencias: como antes (#43, #46, #47).
--
-- p_personalizados: lista de {id, elemento_id, este, norte, rotacion, escala,
-- descripcion, orden_leyenda}. El id lo pone el editor al agregarlo. Reemplaza
-- los elementos personalizados puestos: los que no vienen salen del predio.
-- Uno que ya no existe (borrado mientras se editaba) se ignora. Con null, los
-- puestos quedan como están.
--
-- security invoker: valen las políticas RLS de quien llama.
create or replace function public.guardar_predio(
  p_sede_id uuid,
  p_origen_lat double precision,
  p_origen_lng double precision,
  p_area jsonb,
  p_instalaciones jsonb,
  p_referencias jsonb,
  p_personalizados jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_predio_id uuid;
begin
  if p_instalaciones is null or jsonb_typeof(p_instalaciones) <> 'array' then
    raise exception 'Las instalaciones tienen que ser una lista.'
      using errcode = '22023';
  end if;
  if p_referencias is null or jsonb_typeof(p_referencias) <> 'array' then
    raise exception 'Los elementos de referencia tienen que ser una lista.'
      using errcode = '22023';
  end if;
  if p_personalizados is not null and jsonb_typeof(p_personalizados) <> 'array' then
    raise exception 'Los elementos personalizados tienen que ser una lista.'
      using errcode = '22023';
  end if;

  insert into public.predio (sede_id, origen_lat, origen_lng, area)
  values (p_sede_id, p_origen_lat, p_origen_lng, p_area)
  on conflict (sede_id) do update
  set
    origen_lat = excluded.origen_lat,
    origen_lng = excluded.origen_lng,
    area = excluded.area,
    actualizado_en = now()
  returning id into v_predio_id;

  delete from public.elemento_predio e
  where e.predio_id = v_predio_id
    and e.instalacion_id is not null
    and e.instalacion_id not in (
      select (x ->> 'instalacion_id')::uuid
      from jsonb_array_elements(p_instalaciones) as x
      where x ->> 'instalacion_id' is not null
    );

  delete from public.elemento_predio e
  where e.predio_id = v_predio_id
    and e.tipo_referencia is not null
    and e.id not in (
      select (x ->> 'id')::uuid
      from jsonb_array_elements(p_referencias) as x
      where x ->> 'id' is not null
    );

  insert into public.elemento_predio (
    predio_id, instalacion_id, este, norte, rotacion, medidas, descripcion, orden_leyenda
  )
  select
    v_predio_id, r.instalacion_id, r.este, r.norte, r.rotacion, r.medidas,
    r.descripcion, r.orden_leyenda
  from jsonb_to_recordset(p_instalaciones) as r(
    instalacion_id uuid,
    este double precision,
    norte double precision,
    rotacion double precision,
    medidas jsonb,
    descripcion text,
    orden_leyenda integer
  )
  join public.instalacion i on i.id = r.instalacion_id and i.sede_id = p_sede_id
  on conflict (instalacion_id) do update
  set
    este = excluded.este,
    norte = excluded.norte,
    rotacion = excluded.rotacion,
    medidas = excluded.medidas,
    descripcion = excluded.descripcion,
    orden_leyenda = excluded.orden_leyenda,
    actualizado_en = now();

  insert into public.elemento_predio (
    id, predio_id, tipo_referencia, nombre, este, norte, rotacion, puntos, medidas,
    descripcion, orden_leyenda
  )
  select
    coalesce(r.id, gen_random_uuid()), v_predio_id, r.tipo, r.nombre, r.este, r.norte,
    r.rotacion, r.puntos, r.medidas, r.descripcion, r.orden_leyenda
  from jsonb_to_recordset(p_referencias) as r(
    id uuid,
    tipo text,
    nombre text,
    este double precision,
    norte double precision,
    rotacion double precision,
    puntos jsonb,
    medidas jsonb,
    descripcion text,
    orden_leyenda integer
  )
  on conflict (id) do update
  set
    tipo_referencia = excluded.tipo_referencia,
    nombre = excluded.nombre,
    este = excluded.este,
    norte = excluded.norte,
    rotacion = excluded.rotacion,
    puntos = excluded.puntos,
    medidas = excluded.medidas,
    descripcion = excluded.descripcion,
    orden_leyenda = excluded.orden_leyenda,
    actualizado_en = now()
  where elemento_predio.predio_id = excluded.predio_id
    and elemento_predio.tipo_referencia is not null;

  if p_personalizados is null then
    return;
  end if;

  delete from public.elemento_predio e
  where e.predio_id = v_predio_id
    and e.elemento_personalizado_id is not null
    and e.id not in (
      select (x ->> 'id')::uuid
      from jsonb_array_elements(p_personalizados) as x
      where x ->> 'id' is not null
    );

  insert into public.elemento_predio (
    id, predio_id, elemento_personalizado_id, este, norte, rotacion, escala,
    descripcion, orden_leyenda
  )
  select
    coalesce(r.id, gen_random_uuid()), v_predio_id, r.elemento_id, r.este, r.norte,
    r.rotacion, r.escala, r.descripcion, r.orden_leyenda
  from jsonb_to_recordset(p_personalizados) as r(
    id uuid,
    elemento_id uuid,
    este double precision,
    norte double precision,
    rotacion double precision,
    escala double precision,
    descripcion text,
    orden_leyenda integer
  )
  join public.elemento_personalizado p on p.id = r.elemento_id
  on conflict (id) do update
  set
    elemento_personalizado_id = excluded.elemento_personalizado_id,
    este = excluded.este,
    norte = excluded.norte,
    rotacion = excluded.rotacion,
    escala = excluded.escala,
    descripcion = excluded.descripcion,
    orden_leyenda = excluded.orden_leyenda,
    actualizado_en = now()
  where elemento_predio.predio_id = excluded.predio_id
    and elemento_predio.elemento_personalizado_id is not null;
end;
$$;

comment on function public.guardar_predio(uuid, double precision, double precision, jsonb, jsonb, jsonb, jsonb) is
  'Guarda el origen, el área, las instalaciones ubicadas, los elementos de referencia y los elementos personalizados del predio de una sede, con su lugar en la leyenda, en una sola transacción. Respeta RLS.';

revoke all on function public.guardar_predio(uuid, double precision, double precision, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.guardar_predio(uuid, double precision, double precision, jsonb, jsonb, jsonb, jsonb) to authenticated, service_role;
