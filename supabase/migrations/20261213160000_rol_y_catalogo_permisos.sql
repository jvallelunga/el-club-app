-- Roles armables y catálogo de permisos (#142 / #67).
--
-- Los permisos viven en código (src/dominio/catalogo-permisos.ts). Esta tabla
-- guarda roles con una lista de códigos. El Super Admin es el único rol fijo:
-- no se edita ni se elimina y siempre tiene todos los permisos del catálogo
-- (la app los expone aunque permisos quede vacío). El resto lo arma el Super
-- Admin desde su panel. asignacion_rol es el stub de períodos (#143): sirve
-- para bloquear el borrado de un rol con asignaciones activas.
--
-- Idempotente. Solo desarrollo. No tocar producción.

create table if not exists public.rol (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  alcance text not null,
  permisos text[] not null default '{}'::text[],
  fijo boolean not null default false,
  clave text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.rol drop constraint if exists rol_alcance_check;
alter table public.rol add constraint rol_alcance_check
  check (alcance in ('club', 'division_anio'));

alter table public.rol drop constraint if exists rol_nombre_check;
alter table public.rol add constraint rol_nombre_check
  check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60);

alter table public.rol drop constraint if exists rol_descripcion_check;
alter table public.rol add constraint rol_descripcion_check
  check (descripcion is null or char_length(descripcion) between 1 and 280);

alter table public.rol drop constraint if exists rol_fijo_clave_check;
alter table public.rol add constraint rol_fijo_clave_check
  check (
    (fijo and clave = 'super_admin')
    or (not fijo and (clave is null or clave <> 'super_admin'))
  );

alter table public.rol drop constraint if exists rol_permisos_requeridos_check;
alter table public.rol add constraint rol_permisos_requeridos_check
  check (fijo or cardinality(permisos) >= 1);

create unique index if not exists rol_nombre_key
  on public.rol (lower(nombre));

create unique index if not exists rol_clave_key
  on public.rol (clave)
  where clave is not null;

comment on table public.rol is
  'Roles del club armables por el Super Admin. permisos es una lista de códigos del catálogo en código. fijo marca el Super Admin del sistema.';
comment on column public.rol.fijo is
  'True solo para Super Admin: no se edita ni se elimina; la app le da todos los permisos del catálogo.';
comment on column public.rol.clave is
  'Clave estable del seed (super_admin, admin_club, …). Null en roles creados a mano.';
comment on column public.rol.permisos is
  'Códigos del catálogo. En el rol fijo puede quedar vacío: los efectivos salen del código.';

-- ---------------------------------------------------------------------------
-- Validación de códigos (espejo del catálogo en src/dominio/catalogo-permisos.ts).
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

create or replace function interno.rol_validar_fila()
returns trigger
language plpgsql
as $$
declare
  v_codigo text;
begin
  if tg_op = 'UPDATE' and old.fijo then
    raise exception 'El Super Admin es un rol fijo: no se puede editar ni eliminar.';
  end if;

  if new.fijo then
    -- El fijo no guarda lista: la app expone el catálogo completo.
    new.permisos := '{}'::text[];
    new.clave := 'super_admin';
    new.nombre := 'Super Admin';
    return new;
  end if;

  if cardinality(new.permisos) is null or cardinality(new.permisos) < 1 then
    raise exception 'Elegí al menos un permiso.';
  end if;

  foreach v_codigo in array new.permisos loop
    if not interno.codigo_permiso_conocido(v_codigo) then
      raise exception 'Hay permisos que no existen en el catálogo.';
    end if;
    if new.alcance = 'division_anio' and interno.codigo_permiso_solo_club(v_codigo) then
      raise exception
        'Un rol de división-año no puede incluir permisos que solo tienen sentido a nivel club.';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists rol_validar_fila on public.rol;
create trigger rol_validar_fila
  before insert or update on public.rol
  for each row
  execute function interno.rol_validar_fila();

create or replace function interno.rol_bloquear_fijo_y_asignaciones()
returns trigger
language plpgsql
as $$
declare
  v_n int;
begin
  if old.fijo then
    raise exception 'El Super Admin es un rol fijo: no se puede editar ni eliminar.';
  end if;

  select count(*) into v_n
  from public.asignacion_rol
  where rol_id = old.id
    and baja is null;

  if v_n = 1 then
    raise exception
      'Este rol tiene 1 asignación activa. Revocala antes de eliminarlo.';
  elsif v_n > 1 then
    raise exception
      'Este rol tiene % asignaciones activas. Revocalas antes de eliminarlo.',
      v_n;
  end if;

  return old;
end;
$$;

-- ---------------------------------------------------------------------------
-- Asignaciones (stub para #143): períodos Persona ↔ Rol.
-- ---------------------------------------------------------------------------

create table if not exists public.asignacion_rol (
  id uuid primary key default gen_random_uuid(),
  rol_id uuid not null references public.rol (id) on delete cascade,
  club_id uuid not null references public.club (id) on delete cascade,
  persona_id uuid not null,
  division_anio_id uuid,
  alta date not null,
  baja date,
  creado_en timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_persona_club_fkey'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_persona_club_fkey
      foreign key (persona_id, club_id)
      references public.persona (id, club_id)
      on delete cascade;
  end if;
end
$$;

alter table public.asignacion_rol drop constraint if exists asignacion_rol_baja_check;
alter table public.asignacion_rol add constraint asignacion_rol_baja_check
  check (baja is null or baja >= alta);

create index if not exists asignacion_rol_activas_idx
  on public.asignacion_rol (rol_id)
  where baja is null;

comment on table public.asignacion_rol is
  'Períodos de asignación de un Rol a una Persona (#143). En #142 solo sostiene el bloqueo al borrar un rol con asignaciones activas.';

-- El trigger de borrado de rol necesita la tabla de asignaciones.
drop trigger if exists rol_bloquear_borrado on public.rol;
create trigger rol_bloquear_borrado
  before delete on public.rol
  for each row
  execute function interno.rol_bloquear_fijo_y_asignaciones();

-- ---------------------------------------------------------------------------
-- Seed: Super Admin fijo + roles iniciales editables.
-- ---------------------------------------------------------------------------

insert into public.rol (nombre, descripcion, alcance, permisos, fijo, clave)
select
  'Super Admin',
  'Rol fijo del sistema: todos los permisos sobre todos los clubes.',
  'club',
  '{}'::text[],
  true,
  'super_admin'
where not exists (
  select 1 from public.rol where clave = 'super_admin'
);

insert into public.rol (nombre, descripcion, alcance, permisos, fijo, clave)
select v.nombre, v.descripcion, v.alcance, v.permisos, false, v.clave
from (
  values
    (
      'Admin de Club',
      'Gestión completa del club.',
      'club',
      array[
        'club.ver', 'club.editar',
        'deportes.ver', 'deportes.crear_editar', 'deportes.archivar',
        'personas.ver', 'personas.crear_editar', 'personas.gestionar_membresia',
        'divisiones_anio.ver', 'divisiones_anio.gestionar_jugadores', 'divisiones_anio.gestionar_staff',
        'entrenamientos.ver', 'entrenamientos.gestionar_cronograma', 'entrenamientos.tomar_asistencia',
        'roles.ver', 'roles.asignar_revocar', 'roles.habilitar_acceso'
      ]::text[],
      'admin_club'
    ),
    (
      'Secretaría',
      'Personas, membresía y acceso del club.',
      'club',
      array[
        'club.ver', 'deportes.ver',
        'personas.ver', 'personas.crear_editar', 'personas.gestionar_membresia',
        'divisiones_anio.ver', 'entrenamientos.ver',
        'roles.ver', 'roles.habilitar_acceso'
      ]::text[],
      'secretaria'
    ),
    (
      'Entrenador',
      'Entrenos y asistencia de la división-año.',
      'division_anio',
      array[
        'deportes.ver', 'personas.ver', 'divisiones_anio.ver',
        'entrenamientos.ver', 'entrenamientos.tomar_asistencia'
      ]::text[],
      'entrenador'
    ),
    (
      'DT',
      'Plantel y asistencia de la división-año.',
      'division_anio',
      array[
        'deportes.ver', 'personas.ver',
        'divisiones_anio.ver', 'divisiones_anio.gestionar_jugadores',
        'entrenamientos.ver', 'entrenamientos.tomar_asistencia'
      ]::text[],
      'dt'
    ),
    (
      'Manager',
      'Plantel, staff y asistencia de la división-año.',
      'division_anio',
      array[
        'deportes.ver', 'personas.ver',
        'divisiones_anio.ver', 'divisiones_anio.gestionar_jugadores', 'divisiones_anio.gestionar_staff',
        'entrenamientos.ver', 'entrenamientos.tomar_asistencia'
      ]::text[],
      'manager'
    ),
    (
      'PF',
      'Seguimiento de entrenamientos de la división-año.',
      'division_anio',
      array[
        'personas.ver', 'divisiones_anio.ver', 'entrenamientos.ver'
      ]::text[],
      'pf'
    )
) as v(nombre, descripcion, alcance, permisos, clave)
where not exists (
  select 1 from public.rol r where r.clave = v.clave
);

-- ---------------------------------------------------------------------------
-- Grants y RLS: solo el Super Admin lee y escribe roles.
-- ---------------------------------------------------------------------------

revoke all on table public.rol from public, anon, authenticated;
grant select, insert, update, delete on table public.rol to authenticated;
grant select, insert, update, delete on table public.rol to service_role;

alter table public.rol enable row level security;
alter table public.rol force row level security;

drop policy if exists rol_select on public.rol;
create policy rol_select on public.rol
  for select
  to authenticated
  using (interno.es_super_admin());

drop policy if exists rol_insert on public.rol;
create policy rol_insert on public.rol
  for insert
  to authenticated
  with check (interno.es_super_admin() and not fijo);

drop policy if exists rol_update on public.rol;
create policy rol_update on public.rol
  for update
  to authenticated
  using (interno.es_super_admin() and not fijo)
  with check (interno.es_super_admin() and not fijo);

drop policy if exists rol_delete on public.rol;
create policy rol_delete on public.rol
  for delete
  to authenticated
  using (interno.es_super_admin() and not fijo);

revoke all on table public.asignacion_rol from public, anon, authenticated;
grant select, insert, update, delete on table public.asignacion_rol to authenticated;
grant select, insert, update, delete on table public.asignacion_rol to service_role;

alter table public.asignacion_rol enable row level security;
alter table public.asignacion_rol force row level security;

drop policy if exists asignacion_rol_select on public.asignacion_rol;
create policy asignacion_rol_select on public.asignacion_rol
  for select
  to authenticated
  using (interno.es_super_admin());

drop policy if exists asignacion_rol_insert on public.asignacion_rol;
create policy asignacion_rol_insert on public.asignacion_rol
  for insert
  to authenticated
  with check (interno.es_super_admin());

drop policy if exists asignacion_rol_update on public.asignacion_rol;
create policy asignacion_rol_update on public.asignacion_rol
  for update
  to authenticated
  using (interno.es_super_admin())
  with check (interno.es_super_admin());

drop policy if exists asignacion_rol_delete on public.asignacion_rol;
create policy asignacion_rol_delete on public.asignacion_rol
  for delete
  to authenticated
  using (interno.es_super_admin());

revoke all on function interno.codigo_permiso_conocido(text) from public, anon;
grant execute on function interno.codigo_permiso_conocido(text) to authenticated, service_role;

revoke all on function interno.codigo_permiso_solo_club(text) from public, anon;
grant execute on function interno.codigo_permiso_solo_club(text) to authenticated, service_role;
