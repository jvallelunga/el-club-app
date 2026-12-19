-- Plan del día vinculado a las sesiones (#184, parte de #90).
--
-- `plan_del_dia`: plan de una fecha, con objetivos del día.
-- `plan_del_dia_objetivo`: objetivos numerados del día.
-- `plan_del_dia_fila`: bloque, minutos, intensidad, objetivo, actividad,
-- puntos a tener en cuenta. Sin tiempo acumulado. El contenido es opcional.
-- `plan_del_dia_sesion`: el plan se vincula a la sesión de cada división-año
-- en esa fecha. No hay sesión compartida.
--
-- Permisos nuevos: entrenamientos.ver_plan y entrenamientos.gestionar_plan.
-- No son solo-club. Ver o armar un plan de varias divisiones-año exige el
-- permiso en cada una, o a nivel club.
-- Los roles seed Entrenador, DT y PF reciben ambos. Admin de Club, todo el catálogo.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Espejo SQL del catálogo (src/dominio/catalogo-permisos.ts).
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
    'entrenamientos.ver',
    'entrenamientos.gestionar_cronograma',
    'entrenamientos.tomar_asistencia',
    'entrenamientos.ver_contenidos',
    'entrenamientos.gestionar_contenidos',
    'entrenamientos.ver_plan',
    'entrenamientos.gestionar_plan',
    'lesiones.ver',
    'lesiones.gestionar',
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
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

update public.rol
set permisos = array(
  select distinct unnest(
    permisos || array[
      'entrenamientos.ver_plan',
      'entrenamientos.gestionar_plan'
    ]::text[]
  )
)
where clave in ('admin_club', 'entrenador', 'dt', 'pf')
  and not fijo
  and not (
    permisos @> array[
      'entrenamientos.ver_plan',
      'entrenamientos.gestionar_plan'
    ]::text[]
  );

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.plan_del_dia (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  fecha date not null,
  creado_en timestamptz not null default now(),
  constraint plan_del_dia_id_club_key unique (id, club_id)
);

create index if not exists plan_del_dia_club_fecha_idx
  on public.plan_del_dia (club_id, fecha desc);

comment on table public.plan_del_dia is
  'Plan de entrenamiento de una fecha. Puede abarcar varias divisiones-año; cada una conserva su sesión.';

create table if not exists public.plan_del_dia_objetivo (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  club_id uuid not null,
  orden integer not null,
  texto text not null,
  constraint plan_del_dia_objetivo_plan_fkey
    foreign key (plan_id, club_id)
    references public.plan_del_dia (id, club_id)
    on delete cascade,
  constraint plan_del_dia_objetivo_orden_check check (orden >= 1),
  constraint plan_del_dia_objetivo_texto_check
    check (char_length(btrim(texto)) between 1 and 200),
  constraint plan_del_dia_objetivo_plan_orden_key unique (plan_id, orden)
);

comment on table public.plan_del_dia_objetivo is
  'Objetivo del día, en el orden en que se muestra.';

create table if not exists public.plan_del_dia_fila (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  club_id uuid not null,
  orden integer not null,
  bloque text not null,
  minutos integer not null,
  intensidad text not null,
  objetivo text not null,
  actividad text not null,
  puntos text not null,
  contenido_id uuid,
  constraint plan_del_dia_fila_plan_fkey
    foreign key (plan_id, club_id)
    references public.plan_del_dia (id, club_id)
    on delete cascade,
  constraint plan_del_dia_fila_contenido_fkey
    foreign key (contenido_id, club_id)
    references public.contenido (id, club_id)
    on delete set null,
  constraint plan_del_dia_fila_orden_check check (orden >= 1),
  constraint plan_del_dia_fila_bloque_check
    check (char_length(btrim(bloque)) between 1 and 40),
  constraint plan_del_dia_fila_minutos_check check (minutos between 1 and 300),
  constraint plan_del_dia_fila_intensidad_check
    check (intensidad in ('MEDIA', 'ALTA', 'POR DIVISIÓN')),
  constraint plan_del_dia_fila_objetivo_check
    check (char_length(btrim(objetivo)) between 1 and 500),
  constraint plan_del_dia_fila_actividad_check
    check (char_length(btrim(actividad)) between 1 and 500),
  constraint plan_del_dia_fila_puntos_check
    check (char_length(btrim(puntos)) between 1 and 500),
  constraint plan_del_dia_fila_plan_orden_key unique (plan_id, orden)
);

create index if not exists plan_del_dia_fila_contenido_idx
  on public.plan_del_dia_fila (club_id, contenido_id)
  where contenido_id is not null;

comment on table public.plan_del_dia_fila is
  'Fila del plan: bloque, minutos, intensidad, objetivo, actividad y puntos a tener en cuenta. El contenido de la base es opcional.';

create table if not exists public.plan_del_dia_sesion (
  plan_id uuid not null,
  sesion_id uuid not null,
  club_id uuid not null,
  division_anio_id uuid not null,
  primary key (plan_id, sesion_id),
  constraint plan_del_dia_sesion_plan_fkey
    foreign key (plan_id, club_id)
    references public.plan_del_dia (id, club_id)
    on delete cascade,
  constraint plan_del_dia_sesion_sesion_fkey
    foreign key (sesion_id, club_id)
    references public.sesion_entrenamiento (id, club_id)
    on delete cascade,
  constraint plan_del_dia_sesion_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint plan_del_dia_sesion_sesion_key unique (sesion_id),
  constraint plan_del_dia_sesion_plan_anio_key unique (plan_id, division_anio_id)
);

create index if not exists plan_del_dia_sesion_anio_idx
  on public.plan_del_dia_sesion (club_id, division_anio_id);

comment on table public.plan_del_dia_sesion is
  'Vínculo del plan con la sesión de una división-año en la fecha del plan. Una sesión tiene a lo sumo un plan.';

create or replace function interno.plan_del_dia_inmutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.club_id <> old.club_id then
    raise exception 'El plan del día no cambia de club'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.plan_del_dia_inmutable() from public, anon, authenticated;

drop trigger if exists plan_del_dia_inmutable on public.plan_del_dia;
create trigger plan_del_dia_inmutable
  before update of club_id on public.plan_del_dia
  for each row
  execute function interno.plan_del_dia_inmutable();

create or replace function interno.plan_del_dia_sesion_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_fecha_plan date;
  v_fecha_sesion date;
  v_anio_sesion uuid;
begin
  select fecha into v_fecha_plan
  from public.plan_del_dia
  where id = new.plan_id and club_id = new.club_id;
  if v_fecha_plan is null then
    raise exception 'El vínculo tiene que colgar de un plan del club'
      using errcode = 'P0001';
  end if;
  select fecha, division_anio_id into v_fecha_sesion, v_anio_sesion
  from public.sesion_entrenamiento
  where id = new.sesion_id and club_id = new.club_id;
  if v_fecha_sesion is null then
    raise exception 'El plan se vincula a una sesión del club'
      using errcode = 'P0001';
  end if;
  if v_fecha_sesion <> v_fecha_plan then
    raise exception 'La sesión tiene que ser de la fecha del plan'
      using errcode = 'P0001';
  end if;
  if v_anio_sesion <> new.division_anio_id then
    raise exception 'La sesión tiene que ser de esa división-año'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.plan_del_dia_sesion_valida() from public, anon, authenticated;

drop trigger if exists plan_del_dia_sesion_valida on public.plan_del_dia_sesion;
create trigger plan_del_dia_sesion_valida
  before insert or update on public.plan_del_dia_sesion
  for each row
  execute function interno.plan_del_dia_sesion_valida();

-- Ver o gestionar un plan: el permiso en cada división-año vinculada, o a nivel club.
create or replace function interno.puede_acceder_plan(p_plan_id uuid, p_codigo text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.plan_del_dia_sesion v where v.plan_id = p_plan_id
  )
  and not exists (
    select 1
    from public.plan_del_dia_sesion v
    join public.plan_del_dia p on p.id = v.plan_id
    where v.plan_id = p_plan_id
      and not interno.tiene_permiso(p.club_id, p_codigo, v.division_anio_id)
  );
$$;

revoke all on function interno.puede_acceder_plan(uuid, text) from public, anon;
grant execute on function interno.puede_acceder_plan(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Grants y RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.plan_del_dia from public, anon, authenticated;
grant select, insert, update, delete on table public.plan_del_dia to authenticated;
grant select, insert, update, delete on table public.plan_del_dia to service_role;

revoke all on table public.plan_del_dia_objetivo from public, anon, authenticated;
grant select, insert, update, delete on table public.plan_del_dia_objetivo to authenticated;
grant select, insert, update, delete on table public.plan_del_dia_objetivo to service_role;

revoke all on table public.plan_del_dia_fila from public, anon, authenticated;
grant select, insert, update, delete on table public.plan_del_dia_fila to authenticated;
grant select, insert, update, delete on table public.plan_del_dia_fila to service_role;

revoke all on table public.plan_del_dia_sesion from public, anon, authenticated;
grant select, insert, update, delete on table public.plan_del_dia_sesion to authenticated;
grant select, insert, update, delete on table public.plan_del_dia_sesion to service_role;

alter table public.plan_del_dia enable row level security;
alter table public.plan_del_dia force row level security;
alter table public.plan_del_dia_objetivo enable row level security;
alter table public.plan_del_dia_objetivo force row level security;
alter table public.plan_del_dia_fila enable row level security;
alter table public.plan_del_dia_fila force row level security;
alter table public.plan_del_dia_sesion enable row level security;
alter table public.plan_del_dia_sesion force row level security;

drop policy if exists plan_del_dia_select on public.plan_del_dia;
create policy plan_del_dia_select on public.plan_del_dia
  for select
  to authenticated
  using (
    interno.puede_acceder_plan(id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_plan(id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.plan_del_dia_sesion v where v.plan_id = plan_del_dia.id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists plan_del_dia_insert on public.plan_del_dia;
create policy plan_del_dia_insert on public.plan_del_dia
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists plan_del_dia_update on public.plan_del_dia;
create policy plan_del_dia_update on public.plan_del_dia
  for update
  to authenticated
  using (interno.puede_acceder_plan(id, 'entrenamientos.gestionar_plan'))
  with check (interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan'));

drop policy if exists plan_del_dia_delete on public.plan_del_dia;
create policy plan_del_dia_delete on public.plan_del_dia
  for delete
  to authenticated
  using (
    interno.puede_acceder_plan(id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.plan_del_dia_sesion v where v.plan_id = plan_del_dia.id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists plan_del_dia_objetivo_select on public.plan_del_dia_objetivo;
create policy plan_del_dia_objetivo_select on public.plan_del_dia_objetivo
  for select
  to authenticated
  using (
    interno.puede_acceder_plan(plan_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_plan(plan_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists plan_del_dia_objetivo_insert on public.plan_del_dia_objetivo;
create policy plan_del_dia_objetivo_insert on public.plan_del_dia_objetivo
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists plan_del_dia_fila_select on public.plan_del_dia_fila;
create policy plan_del_dia_fila_select on public.plan_del_dia_fila
  for select
  to authenticated
  using (
    interno.puede_acceder_plan(plan_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_plan(plan_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists plan_del_dia_fila_insert on public.plan_del_dia_fila;
create policy plan_del_dia_fila_insert on public.plan_del_dia_fila
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists plan_del_dia_sesion_select on public.plan_del_dia_sesion;
create policy plan_del_dia_sesion_select on public.plan_del_dia_sesion
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver_plan', division_anio_id)
    or interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists plan_del_dia_sesion_insert on public.plan_del_dia_sesion;
create policy plan_del_dia_sesion_insert on public.plan_del_dia_sesion
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );
