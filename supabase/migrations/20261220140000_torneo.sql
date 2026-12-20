-- Torneo, condición, puntuación y desempate (#201, parte de #68).
--
-- El club arma un torneo propio (club_id). El Super Admin arma el de una
-- entidad externa (club_id nulo). Un deporte y un año. Logo opcional.
-- Desde la primera división-año anotada, deporte y año quedan fijos.
-- Se borra solo si no hay resultado confirmado ni propuesta pendiente.
-- Esas tablas llegan en tickets siguientes; las funciones de abajo
-- devuelven vacío hasta entonces.
--
-- Permisos nuevos, solo-club: torneos.ver y torneos.gestionar.
-- Admin de Club los recibe. El torneo externo lo ve y edita solo el Super Admin.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Catálogo de permisos (espejo de src/dominio/catalogo-permisos.ts).
-- ---------------------------------------------------------------------------

create or replace function interno.codigo_permiso_conocido(p_codigo text)
returns boolean
language sql
immutable
as $$
  select p_codigo in (
    'club.ver',
    'club.editar',
    'deportes.ver',
    'deportes.crear_editar',
    'deportes.archivar',
    'personas.ver',
    'personas.crear_editar',
    'personas.gestionar_membresia',
    'divisiones_anio.ver',
    'divisiones_anio.gestionar_jugadores',
    'divisiones_anio.gestionar_staff',
    'divisiones_anio.gestionar_posiciones_de_juego',
    'entrenamientos.ver',
    'entrenamientos.gestionar_cronograma',
    'entrenamientos.tomar_asistencia',
    'entrenamientos.ver_contenidos',
    'entrenamientos.gestionar_contenidos',
    'entrenamientos.ver_plan',
    'entrenamientos.gestionar_plan',
    'lesiones.ver',
    'lesiones.gestionar',
    'torneos.ver',
    'torneos.gestionar',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

create or replace function interno.codigo_permiso_solo_club(p_codigo text)
returns boolean
language sql
immutable
as $$
  select p_codigo in (
    'club.editar',
    'deportes.crear_editar',
    'deportes.archivar',
    'personas.crear_editar',
    'personas.gestionar_membresia',
    'torneos.ver',
    'torneos.gestionar',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

update public.rol
set permisos = array(
  select distinct unnest(permisos || array['torneos.ver', 'torneos.gestionar']::text[])
)
where clave = 'admin_club'
  and not fijo
  and not (permisos @> array['torneos.ver', 'torneos.gestionar']::text[]);

-- ---------------------------------------------------------------------------
-- Tabla.
-- ---------------------------------------------------------------------------

create table if not exists public.torneo (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references public.club (id) on delete cascade,
  nombre text not null,
  logo_ruta text,
  deporte_id uuid not null references public.deporte (id),
  anio integer not null,
  condicion jsonb not null default '{"conector":"Y","items":[]}'::jsonb,
  puntos_ganado integer not null,
  puntos_empate integer not null,
  puntos_perdido integer not null,
  bonus_ofensivo_tipo text,
  bonus_ofensivo_n integer,
  bonus_ofensivo_puntos integer,
  bonus_defensivo_margen integer,
  bonus_defensivo_puntos integer,
  desempate text[] not null,
  creado_por_usuario_id uuid references public.usuario (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.torneo drop constraint if exists torneo_nombre_check;
alter table public.torneo
  add constraint torneo_nombre_check
  check (char_length(btrim(nombre)) between 1 and 80);

alter table public.torneo drop constraint if exists torneo_anio_check;
alter table public.torneo
  add constraint torneo_anio_check
  check (anio between 1900 and 2100);

alter table public.torneo drop constraint if exists torneo_condicion_check;
alter table public.torneo
  add constraint torneo_condicion_check
  check (interno.es_condicion_valida(condicion));

alter table public.torneo drop constraint if exists torneo_puntos_check;
alter table public.torneo
  add constraint torneo_puntos_check
  check (
    puntos_ganado >= 0
    and puntos_empate >= 0
    and puntos_perdido >= 0
  );

alter table public.torneo drop constraint if exists torneo_bonus_ofensivo_check;
alter table public.torneo
  add constraint torneo_bonus_ofensivo_check
  check (
    (
      bonus_ofensivo_tipo is null
      and bonus_ofensivo_n is null
      and bonus_ofensivo_puntos is null
    )
    or (
      bonus_ofensivo_tipo in ('tries', 'diferencia')
      and bonus_ofensivo_n >= 1
      and bonus_ofensivo_puntos >= 0
    )
  );

alter table public.torneo drop constraint if exists torneo_bonus_defensivo_check;
alter table public.torneo
  add constraint torneo_bonus_defensivo_check
  check (
    (
      bonus_defensivo_margen is null
      and bonus_defensivo_puntos is null
    )
    or (
      bonus_defensivo_margen >= 0
      and bonus_defensivo_puntos >= 0
    )
  );

alter table public.torneo drop constraint if exists torneo_desempate_check;
alter table public.torneo
  add constraint torneo_desempate_check
  check (
    cardinality(desempate) >= 1
    and desempate <@ array[
      'puntos_entre_igualados',
      'tries_entre_igualados',
      'diferencia_tantos_entre_igualados',
      'diferencia_tantos_tabla',
      'tantos_a_favor',
      'puntos',
      'diferencia_tantos'
    ]::text[]
  );

comment on table public.torneo is
  'Torneo de un deporte y un año (#201). club_id nulo: entidad externa, lo arma el Super Admin.';

create index if not exists torneo_club_anio_idx on public.torneo (club_id, anio);
create index if not exists torneo_externo_anio_idx on public.torneo (anio) where club_id is null;

-- Hasta #203 y #204 no hay división-año anotada ni resultados.
create or replace function interno.torneo_divisiones_anio_anotadas(p_torneo_id uuid)
returns integer
language sql
stable
as $$
  select 0;
$$;

create or replace function interno.torneo_tiene_resultado_o_propuesta(p_torneo_id uuid)
returns boolean
language sql
stable
as $$
  select false;
$$;

revoke all on function interno.torneo_divisiones_anio_anotadas(uuid) from public, anon;
grant execute on function interno.torneo_divisiones_anio_anotadas(uuid) to authenticated, service_role;
revoke all on function interno.torneo_tiene_resultado_o_propuesta(uuid) from public, anon;
grant execute on function interno.torneo_tiene_resultado_o_propuesta(uuid) to authenticated, service_role;

create or replace function interno.torneo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio_en_curso integer := extract(year from now())::integer;
begin
  new.nombre := btrim(new.nombre);
  new.actualizado_en := now();

  if tg_op = 'INSERT' and new.anio < v_anio_en_curso then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;

  if tg_op = 'UPDATE' then
    if new.club_id is distinct from old.club_id then
      raise exception 'El torneo no cambia de creador'
        using errcode = 'P0001';
    end if;
    if old.anio < v_anio_en_curso or new.anio < v_anio_en_curso then
      raise exception 'Un torneo de un año anterior se ve y no se edita'
        using errcode = 'P0001';
    end if;
    if (new.deporte_id is distinct from old.deporte_id or new.anio is distinct from old.anio)
      and interno.torneo_divisiones_anio_anotadas(old.id) > 0 then
      raise exception 'Desde la primera división-año anotada no se puede cambiar el deporte ni el año'
        using errcode = 'P0001';
    end if;
  end if;

  if new.club_id is not null then
    if not exists (
      select 1
      from public.club_deporte
      where club_id = new.club_id
        and deporte_id = new.deporte_id
    ) then
      raise exception 'El torneo es de un deporte del club'
        using errcode = 'P0001';
    end if;
  elsif not exists (
    select 1 from public.deporte where id = new.deporte_id and borrado_en is null
  ) then
    raise exception 'El torneo es de un deporte del catálogo'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function interno.torneo_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists torneo_antes_de_guardar on public.torneo;
create trigger torneo_antes_de_guardar
  before insert or update on public.torneo
  for each row
  execute function interno.torneo_antes_de_guardar();

create or replace function interno.torneo_antes_de_borrar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if old.anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if interno.torneo_tiene_resultado_o_propuesta(old.id) then
    raise exception 'El torneo se borra solo si no hay resultado confirmado ni propuesta pendiente'
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

revoke all on function interno.torneo_antes_de_borrar() from public, anon, authenticated;

drop trigger if exists torneo_antes_de_borrar on public.torneo;
create trigger torneo_antes_de_borrar
  before delete on public.torneo
  for each row
  execute function interno.torneo_antes_de_borrar();

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.torneo enable row level security;
alter table public.torneo force row level security;

revoke all on table public.torneo from public, anon, authenticated;
grant select, insert, update, delete on table public.torneo to authenticated;
grant select, insert, update, delete on table public.torneo to service_role;

drop policy if exists torneo_select on public.torneo;
create policy torneo_select on public.torneo
  for select
  to authenticated
  using (
    (club_id is not null and (
      interno.tiene_permiso(club_id, 'torneos.ver', null)
      or interno.tiene_permiso(club_id, 'torneos.gestionar', null)
    ))
    or (club_id is null and interno.es_super_admin())
  );

drop policy if exists torneo_insert on public.torneo;
create policy torneo_insert on public.torneo
  for insert
  to authenticated
  with check (
    (club_id is not null and interno.tiene_permiso(club_id, 'torneos.gestionar', null))
    or (club_id is null and interno.es_super_admin())
  );

drop policy if exists torneo_update on public.torneo;
create policy torneo_update on public.torneo
  for update
  to authenticated
  using (
    (club_id is not null and interno.tiene_permiso(club_id, 'torneos.gestionar', null))
    or (club_id is null and interno.es_super_admin())
  )
  with check (
    (club_id is not null and interno.tiene_permiso(club_id, 'torneos.gestionar', null))
    or (club_id is null and interno.es_super_admin())
  );

drop policy if exists torneo_delete on public.torneo;
create policy torneo_delete on public.torneo
  for delete
  to authenticated
  using (
    (club_id is not null and interno.tiene_permiso(club_id, 'torneos.gestionar', null))
    or (club_id is null and interno.es_super_admin())
  );

-- ---------------------------------------------------------------------------
-- Logo: bucket público logos-torneo.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'logos-torneo',
  'logos-torneo',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function interno.puede_escribir_logo_torneo(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
declare
  v_carpeta text;
  v_club uuid;
begin
  v_carpeta := (storage.foldername(p_name))[1];
  if v_carpeta is null then
    return false;
  end if;
  if v_carpeta = 'externo' then
    return interno.es_super_admin();
  end if;
  begin
    v_club := v_carpeta::uuid;
  exception
    when invalid_text_representation then
      return false;
  end;
  return interno.tiene_permiso(v_club, 'torneos.gestionar', null);
end;
$$;

revoke all on function interno.puede_escribir_logo_torneo(text) from public, anon;
grant execute on function interno.puede_escribir_logo_torneo(text) to authenticated, service_role;

drop policy if exists logos_torneo_select_publico on storage.objects;
create policy logos_torneo_select_publico
  on storage.objects
  for select
  using (bucket_id = 'logos-torneo');

drop policy if exists logos_torneo_insert on storage.objects;
create policy logos_torneo_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'logos-torneo'
    and interno.puede_escribir_logo_torneo(name)
  );

drop policy if exists logos_torneo_update on storage.objects;
create policy logos_torneo_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'logos-torneo'
    and interno.puede_escribir_logo_torneo(name)
  )
  with check (
    bucket_id = 'logos-torneo'
    and interno.puede_escribir_logo_torneo(name)
  );

drop policy if exists logos_torneo_delete on storage.objects;
create policy logos_torneo_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'logos-torneo'
    and interno.puede_escribir_logo_torneo(name)
  );
