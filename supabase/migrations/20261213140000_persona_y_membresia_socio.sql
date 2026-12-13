-- Persona y membresía de Socio (#141).
--
-- Unifica socio + staff_persona en persona. La membresía de Socio es por
-- períodos (alta, baja nullable, motivo opcional). Jugadores, staff,
-- historial y asistencia pasan a colgar de persona. Los socios actuales
-- quedan con un período activo desde su creado_en. Las fichas de staff
-- sin padrón entran como externas; si el documento ya era de un socio,
-- se fusionan (email/teléfono/foto) y se reescriben las FKs.
--
-- Idempotente. Solo desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- 1. socio → persona
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('public.socio') is not null
     and to_regclass('public.persona') is null then
    alter table public.socio rename to persona;
  end if;
end
$$;

alter table public.persona
  add column if not exists email text;

alter table public.persona
  add column if not exists telefono text;

alter table public.persona
  add column if not exists foto_bucket text;

update public.persona
set foto_bucket = 'fotos-socios'
where foto_bucket is null;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'persona'
      and column_name = 'foto_bucket'
      and is_nullable = 'YES'
  ) then
    alter table public.persona
      alter column foto_bucket set default 'fotos-socios';
    alter table public.persona
      alter column foto_bucket set not null;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'persona_foto_bucket_check'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona
      add constraint persona_foto_bucket_check
      check (foto_bucket in ('fotos-socios', 'fotos-staff'));
  end if;
end
$$;

-- Renombrar constraints heredados de socio (si siguen con el nombre viejo).
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_documento_unico'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_documento_unico to persona_documento_unico;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_id_club_id_key'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_id_club_id_key to persona_id_club_id_key;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_nombre_no_vacio'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_nombre_no_vacio to persona_nombre_no_vacio;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_nombre_sin_espacios'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_nombre_sin_espacios to persona_nombre_sin_espacios;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_apellido_no_vacio'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_apellido_no_vacio to persona_apellido_no_vacio;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_apellido_sin_espacios'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_apellido_sin_espacios to persona_apellido_sin_espacios;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_documento_no_vacio'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_documento_no_vacio to persona_documento_no_vacio;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_documento_sin_espacios'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_documento_sin_espacios to persona_documento_sin_espacios;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'socio_sexo'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona rename constraint socio_sexo to persona_sexo;
  end if;
end
$$;

comment on table public.persona is
  'Persona del club (#141). Datos personales; la membresía de Socio es por períodos. Documento único en el club. Foto opcional en fotos-socios o fotos-staff.';
comment on column public.persona.email is 'Email opcional.';
comment on column public.persona.telefono is 'Teléfono opcional.';
comment on column public.persona.foto_ruta is
  'Ruta en el bucket indicado por foto_bucket, p. ej. <club_id>/<persona_id>.jpg.';
comment on column public.persona.foto_bucket is
  'Bucket de la foto: fotos-socios (padrón) o fotos-staff (legado de staff_persona).';

revoke all on table public.persona from public, anon, authenticated;
grant select, insert, update, delete on table public.persona to authenticated;
grant select, insert, update, delete on table public.persona to service_role;

alter table public.persona enable row level security;
alter table public.persona force row level security;

drop policy if exists socio_select on public.persona;
drop policy if exists persona_select on public.persona;
create policy persona_select on public.persona
  for select to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists socio_insert on public.persona;
drop policy if exists persona_insert on public.persona;
create policy persona_insert on public.persona
  for insert to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists socio_update on public.persona;
drop policy if exists persona_update on public.persona;
create policy persona_update on public.persona
  for update to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists socio_delete on public.persona;
drop policy if exists persona_delete on public.persona;
create policy persona_delete on public.persona
  for delete to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- 2. Períodos de membresía de Socio
-- ---------------------------------------------------------------------------

create table if not exists public.membresia_socio (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  persona_id uuid not null,
  alta date not null,
  baja date,
  motivo_baja text,
  creado_en timestamptz not null default now(),
  constraint membresia_socio_baja_ok check (baja is null or baja >= alta),
  constraint membresia_socio_motivo_len check (
    motivo_baja is null
    or (
      char_length(btrim(motivo_baja)) > 0
      and char_length(motivo_baja) <= 280
    )
  ),
  constraint membresia_socio_persona_club_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade
);

create index if not exists membresia_socio_persona_idx
  on public.membresia_socio (club_id, persona_id, alta);

comment on table public.membresia_socio is
  'Período de membresía de Socio de una Persona. Baja null = vigente. Los períodos de una misma Persona no se solapan (lo valida la app y un exclude constraint).';

-- Un solo período abierto por persona.
create unique index if not exists membresia_socio_una_abierta
  on public.membresia_socio (persona_id)
  where baja is null;

-- No solapamiento entre períodos cerrados/abiertos (GiST con daterange).
create extension if not exists btree_gist;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'membresia_socio_sin_solape'
      and conrelid = 'public.membresia_socio'::regclass
  ) then
    alter table public.membresia_socio
      add constraint membresia_socio_sin_solape
      exclude using gist (
        persona_id with =,
        daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
      );
  end if;
end
$$;

-- Backfill solo en la primera pasada (mientras staff_persona aún existe):
-- persona todavía es el padrón ex-socio. Tras fusionar staff, las externas
-- no deben ganar período; en re-aplicaciones staff_persona ya no está.
do $$
begin
  if to_regclass('public.staff_persona') is null then
    return;
  end if;
  insert into public.membresia_socio (club_id, persona_id, alta)
  select p.club_id, p.id, (p.creado_en at time zone 'America/Argentina/Buenos_Aires')::date
  from public.persona p
  where not exists (
    select 1 from public.membresia_socio m where m.persona_id = p.id
  );
end
$$;

revoke all on table public.membresia_socio from public, anon, authenticated;
grant select, insert, update, delete on table public.membresia_socio to authenticated;
grant select, insert, update, delete on table public.membresia_socio to service_role;

alter table public.membresia_socio enable row level security;
alter table public.membresia_socio force row level security;

drop policy if exists membresia_socio_select on public.membresia_socio;
create policy membresia_socio_select on public.membresia_socio
  for select to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists membresia_socio_insert on public.membresia_socio;
create policy membresia_socio_insert on public.membresia_socio
  for insert to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists membresia_socio_update on public.membresia_socio;
create policy membresia_socio_update on public.membresia_socio
  for update to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists membresia_socio_delete on public.membresia_socio;
create policy membresia_socio_delete on public.membresia_socio
  for delete to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- 3. Fusionar staff_persona → persona
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('public.staff_persona') is null then
    return;
  end if;

  -- Tabla de mapeo id_staff → id_persona (misma si se conserva el UUID).
  create temporary table _map_staff (
    staff_persona_id uuid primary key,
    persona_id uuid not null,
    club_id uuid not null
  ) on commit drop;

  -- Mismo documento: fusionar datos opcionales en la persona existente.
  insert into _map_staff (staff_persona_id, persona_id, club_id)
  select sp.id, p.id, sp.club_id
  from public.staff_persona sp
  join public.persona p
    on p.club_id = sp.club_id
   and p.documento = sp.documento;

  update public.persona p
  set
    email = coalesce(p.email, sp.email),
    telefono = coalesce(p.telefono, sp.telefono),
    foto_ruta = coalesce(p.foto_ruta, sp.foto_ruta),
    foto_bucket = case
      when p.foto_ruta is null and sp.foto_ruta is not null then 'fotos-staff'
      else p.foto_bucket
    end
  from public.staff_persona sp
  join _map_staff m on m.staff_persona_id = sp.id
  where p.id = m.persona_id;

  -- Sin padrón previo: entra como persona externa (sin membresía).
  insert into public.persona (
    id, club_id, nombre, apellido, documento, nacimiento, sexo,
    foto_ruta, foto_bucket, email, telefono, creado_en
  )
  select
    sp.id,
    sp.club_id,
    sp.nombre,
    sp.apellido,
    sp.documento,
    sp.nacimiento,
    sp.sexo,
    sp.foto_ruta,
    case when sp.foto_ruta is not null then 'fotos-staff' else 'fotos-socios' end,
    sp.email,
    sp.telefono,
    sp.creado_en
  from public.staff_persona sp
  where not exists (
    select 1 from _map_staff m where m.staff_persona_id = sp.id
  )
  on conflict (id) do nothing;

  insert into _map_staff (staff_persona_id, persona_id, club_id)
  select sp.id, sp.id, sp.club_id
  from public.staff_persona sp
  where not exists (
    select 1 from _map_staff m where m.staff_persona_id = sp.id
  );

  -- Rewire staff_division_anio → persona_id
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'staff_division_anio'
      and column_name = 'socio_id'
  ) then
    alter table public.staff_division_anio
      add column if not exists persona_id uuid;

    update public.staff_division_anio sda
    set persona_id = sda.socio_id
    where sda.socio_id is not null and sda.persona_id is null;

    update public.staff_division_anio sda
    set persona_id = m.persona_id
    from _map_staff m
    where sda.staff_persona_id = m.staff_persona_id
      and sda.persona_id is null;

    -- Quitar filas huérfanas (no debería haber).
    delete from public.staff_division_anio where persona_id is null;

    alter table public.staff_division_anio
      alter column persona_id set not null;

    -- Dropear FKs y columnas viejas.
    alter table public.staff_division_anio
      drop constraint if exists staff_division_anio_socio_club_fkey;
    alter table public.staff_division_anio
      drop constraint if exists staff_division_anio_staff_persona_club_fkey;
    alter table public.staff_division_anio
      drop constraint if exists staff_division_anio_persona_xor;

    drop index if exists staff_division_anio_socio_puesto_key;
    drop index if exists staff_division_anio_ficha_puesto_key;

    alter table public.staff_division_anio drop column if exists socio_id;
    alter table public.staff_division_anio drop column if exists staff_persona_id;

    if not exists (
      select 1 from pg_constraint
      where conname = 'staff_division_anio_persona_club_fkey'
        and conrelid = 'public.staff_division_anio'::regclass
    ) then
      alter table public.staff_division_anio
        add constraint staff_division_anio_persona_club_fkey
        foreign key (persona_id, club_id)
        references public.persona (id, club_id)
        on delete cascade;
    end if;

    create unique index if not exists staff_division_anio_persona_puesto_key
      on public.staff_division_anio (division_anio_id, puesto, persona_id);
  end if;
end
$$;

-- Si staff_persona ya no existe pero persona_id aún no está (re-run parcial).
do $$
begin
  if to_regclass('public.staff_division_anio') is not null
     and exists (
       select 1 from information_schema.columns
       where table_schema = 'public'
         and table_name = 'staff_division_anio'
         and column_name = 'persona_id'
     )
     and exists (
       select 1 from information_schema.columns
       where table_schema = 'public'
         and table_name = 'staff_division_anio'
         and column_name = 'socio_id'
     ) then
    -- Cubierto arriba; noop.
    null;
  end if;
end
$$;

comment on table public.staff_division_anio is
  'Puesto de un integrante del staff en una división-año. Cuelga de Persona (#141). El año arranca vacío.';

-- ---------------------------------------------------------------------------
-- 4. Renombrar socio_id → persona_id en el resto de tablas
-- ---------------------------------------------------------------------------

-- plantel_jugador
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'plantel_jugador'
      and column_name = 'socio_id'
  ) then
    alter table public.plantel_jugador rename column socio_id to persona_id;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'plantel_jugador_socio_club_fkey'
      and conrelid = 'public.plantel_jugador'::regclass
  ) then
    alter table public.plantel_jugador
      rename constraint plantel_jugador_socio_club_fkey
      to plantel_jugador_persona_club_fkey;
  end if;
end
$$;

-- exclusion_jugador
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'exclusion_jugador'
      and column_name = 'socio_id'
  ) then
    alter table public.exclusion_jugador rename column socio_id to persona_id;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'exclusion_jugador_socio_club_fkey'
      and conrelid = 'public.exclusion_jugador'::regclass
  ) then
    alter table public.exclusion_jugador
      rename constraint exclusion_jugador_socio_club_fkey
      to exclusion_jugador_persona_club_fkey;
  end if;
end
$$;

-- historial_socio → historial_persona
do $$
begin
  if to_regclass('public.historial_socio') is not null
     and to_regclass('public.historial_persona') is null then
    alter table public.historial_socio rename to historial_persona;
  end if;
end
$$;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'historial_persona'
      and column_name = 'socio_id'
  ) then
    alter table public.historial_persona rename column socio_id to persona_id;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_socio_fkey'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_socio_fkey
      to historial_persona_persona_fkey;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_division_anio_fkey'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_division_anio_fkey
      to historial_persona_division_anio_fkey;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_tipo_check'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_tipo_check to historial_persona_tipo_check;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_anio_check'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_anio_check to historial_persona_anio_check;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_puesto_check'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_puesto_check to historial_persona_puesto_check;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_forma_check'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_forma_check to historial_persona_forma_check;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'historial_socio_nombres_check'
      and conrelid = 'public.historial_persona'::regclass
  ) then
    alter table public.historial_persona
      rename constraint historial_socio_nombres_check to historial_persona_nombres_check;
  end if;
end
$$;

drop index if exists historial_socio_socio_idx;
create index if not exists historial_persona_persona_idx
  on public.historial_persona (club_id, persona_id, ocurrido_en);

drop index if exists historial_socio_division_anio_idx;
create index if not exists historial_persona_division_anio_idx
  on public.historial_persona (division_anio_id);

drop index if exists historial_socio_una_alta_plantel;
create unique index if not exists historial_persona_una_alta_plantel
  on public.historial_persona (division_anio_id, persona_id)
  where tipo = 'alta_plantel';

comment on table public.historial_persona is
  'Eventos del historial de una Persona en una división-año (#141). Quitar del plantel borra el rastro de jugador. FK a division_anio es RESTRICT.';

drop policy if exists historial_socio_select on public.historial_persona;
drop policy if exists historial_persona_select on public.historial_persona;
create policy historial_persona_select on public.historial_persona
  for select to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists historial_socio_insert on public.historial_persona;
drop policy if exists historial_persona_insert on public.historial_persona;
create policy historial_persona_insert on public.historial_persona
  for insert to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists historial_socio_delete on public.historial_persona;
drop policy if exists historial_persona_delete on public.historial_persona;
create policy historial_persona_delete on public.historial_persona
  for delete to authenticated
  using (interno.es_admin_club(club_id));

-- asistencia_entrenamiento
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'asistencia_entrenamiento'
      and column_name = 'socio_id'
  ) then
    alter table public.asistencia_entrenamiento rename column socio_id to persona_id;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'asistencia_entrenamiento_socio_club_fkey'
      and conrelid = 'public.asistencia_entrenamiento'::regclass
  ) then
    alter table public.asistencia_entrenamiento
      rename constraint asistencia_entrenamiento_socio_club_fkey
      to asistencia_entrenamiento_persona_club_fkey;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'asistencia_entrenamiento_sesion_socio_key'
      and conrelid = 'public.asistencia_entrenamiento'::regclass
  ) then
    alter table public.asistencia_entrenamiento
      rename constraint asistencia_entrenamiento_sesion_socio_key
      to asistencia_entrenamiento_sesion_persona_key;
  end if;
end
$$;

-- Trigger de asistencia: socio_id → persona_id
create or replace function interno.asistencia_entrenamiento_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_suspendida boolean;
  v_division_anio uuid;
begin
  select s.suspendida, s.division_anio_id
    into v_suspendida, v_division_anio
  from public.sesion_entrenamiento s
  where s.id = new.sesion_id
    and s.club_id = new.club_id;

  if v_division_anio is null then
    raise exception 'La sesión no es de este club'
      using errcode = 'P0001';
  end if;

  if v_suspendida then
    raise exception 'No se pasa asistencia de una sesión suspendida'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.plantel_jugador p
    where p.division_anio_id = v_division_anio
      and p.club_id = new.club_id
      and p.persona_id = new.persona_id
  ) then
    raise exception 'La asistencia es solo de jugadores del plantel'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists asistencia_entrenamiento_valida on public.asistencia_entrenamiento;
create trigger asistencia_entrenamiento_valida
  before insert or update of sesion_id, club_id, persona_id, estado, nota
  on public.asistencia_entrenamiento
  for each row
  execute function interno.asistencia_entrenamiento_valida();

-- ---------------------------------------------------------------------------
-- 5. Dropear staff_persona (y su storage queda; las fotos legadas siguen)
-- ---------------------------------------------------------------------------

drop table if exists public.staff_persona;

-- ---------------------------------------------------------------------------
-- 6. Limpiar backfill accidental: externas (vienen de staff sin padrón)
--    no deben tener membresía. Tras el merge, las que no tenían período
--    antes y fueron insertadas desde staff no tienen fila en membresia —
--    el backfill corrió ANTES del insert de staff. OK.
--    Si una re-aplicación insertó períodos de más, no hay forma fácil de
--    distinguir; el where not exists del backfill lo evita.
-- ---------------------------------------------------------------------------
