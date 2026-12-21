-- Roles de cada club (#220 / #206).
--
-- Cada club arma sus roles: nombre, nivel (club, deporte del club, actividad
-- o división-año) y permisos. El Super Admin deja seis roles iniciales que
-- el club puede cambiar, incluido Admin de Club. El Super Admin del sistema
-- sigue siendo el único rol fijo. Al aplicar se borran los roles globales
-- anteriores y todas las asignaciones. Un club nuevo recibe el seed.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- rol.club_id: null solo en el Super Admin fijo.
-- ---------------------------------------------------------------------------

alter table public.rol
  add column if not exists club_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'rol_club_id_fkey'
      and conrelid = 'public.rol'::regclass
  ) then
    alter table public.rol
      add constraint rol_club_id_fkey
      foreign key (club_id)
      references public.club (id)
      on delete cascade;
  end if;
end
$$;

alter table public.rol drop constraint if exists rol_alcance_check;
alter table public.rol add constraint rol_alcance_check
  check (alcance in ('club', 'deporte_club', 'actividad', 'division_anio'));

-- Primera aplicación: roles globales (salvo Super Admin) y todas las asignaciones.
do $$
begin
  if exists (
    select 1
    from public.rol
    where not fijo
      and club_id is null
  ) then
    delete from public.asignacion_rol;
    delete from public.rol
    where not fijo;
  end if;
end
$$;

alter table public.rol drop constraint if exists rol_club_fijo_check;
alter table public.rol add constraint rol_club_fijo_check
  check (
    (fijo and club_id is null)
    or (not fijo and club_id is not null)
  );

drop index if exists public.rol_nombre_key;
create unique index if not exists rol_nombre_por_club_key
  on public.rol (club_id, lower(nombre))
  where club_id is not null;

drop index if exists public.rol_clave_key;
create unique index if not exists rol_clave_por_club_key
  on public.rol (club_id, clave)
  where clave is not null
    and club_id is not null;

create unique index if not exists rol_clave_super_admin_key
  on public.rol (clave)
  where clave = 'super_admin';

comment on table public.rol is
  'Roles de cada club: nombre, nivel y permisos. El Super Admin del sistema es el único rol fijo (club_id null).';
comment on column public.rol.club_id is
  'Club dueño del rol. Null solo en el Super Admin fijo.';
comment on column public.rol.alcance is
  'Nivel del rol: club, deporte_club, actividad o division_anio.';
comment on column public.rol.clave is
  'Clave estable del seed (super_admin, admin_club, …). Null en roles creados a mano.';

-- ---------------------------------------------------------------------------
-- Validación: cuatro niveles; solo-club prohibido solo en división-año.
-- ---------------------------------------------------------------------------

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
    new.permisos := '{}'::text[];
    new.clave := 'super_admin';
    new.nombre := 'Super Admin';
    new.club_id := null;
    return new;
  end if;

  if new.club_id is null then
    raise exception 'El rol tiene que pertenecer a un club.';
  end if;

  if new.alcance not in ('club', 'deporte_club', 'actividad', 'division_anio') then
    raise exception 'Elegí el nivel del rol.';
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

-- ---------------------------------------------------------------------------
-- Seed de los seis roles iniciales de un club.
-- ---------------------------------------------------------------------------

create or replace function interno.sembrar_roles_del_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.rol (club_id, nombre, descripcion, alcance, permisos, fijo, clave)
  select p_club_id, v.nombre, v.descripcion, v.alcance, v.permisos, false, v.clave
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
          'divisiones_anio.ver', 'divisiones_anio.gestionar_jugadores',
          'divisiones_anio.gestionar_staff', 'divisiones_anio.gestionar_posiciones_de_juego',
          'entrenamientos.ver', 'entrenamientos.gestionar_cronograma',
          'entrenamientos.tomar_asistencia',
          'entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos',
          'entrenamientos.ver_plan', 'entrenamientos.gestionar_plan',
          'lesiones.ver', 'lesiones.gestionar',
          'torneos.ver', 'torneos.gestionar', 'torneos.elegir_jugadores',
          'roles.ver', 'roles.asignar_revocar', 'roles.habilitar_acceso'
        ]::text[],
        'admin_club'
      ),
      (
        'Secretaría',
        'Personas y acceso del club.',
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
          'entrenamientos.ver', 'entrenamientos.tomar_asistencia',
          'entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos',
          'entrenamientos.ver_plan', 'entrenamientos.gestionar_plan'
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
          'divisiones_anio.gestionar_posiciones_de_juego',
          'entrenamientos.ver', 'entrenamientos.tomar_asistencia',
          'entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos',
          'entrenamientos.ver_plan', 'entrenamientos.gestionar_plan',
          'torneos.elegir_jugadores'
        ]::text[],
        'dt'
      ),
      (
        'Manager',
        'Plantel, staff y asistencia de la división-año.',
        'division_anio',
        array[
          'deportes.ver', 'personas.ver',
          'divisiones_anio.ver', 'divisiones_anio.gestionar_jugadores',
          'divisiones_anio.gestionar_staff',
          'entrenamientos.ver', 'entrenamientos.tomar_asistencia'
        ]::text[],
        'manager'
      ),
      (
        'PF',
        'Seguimiento de entrenamientos de la división-año.',
        'division_anio',
        array[
          'personas.ver', 'divisiones_anio.ver', 'entrenamientos.ver',
          'entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos',
          'entrenamientos.ver_plan', 'entrenamientos.gestionar_plan'
        ]::text[],
        'pf'
      )
  ) as v(nombre, descripcion, alcance, permisos, clave)
  where not exists (
    select 1
    from public.rol r
    where r.club_id = p_club_id
      and r.clave = v.clave
  );
end;
$$;

comment on function interno.sembrar_roles_del_club(uuid) is
  'Deja los seis roles iniciales del club si todavía no están.';

create or replace function interno.club_sembrar_roles()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform interno.sembrar_roles_del_club(new.id);
  return new;
end;
$$;

drop trigger if exists club_sembrar_roles on public.club;
create trigger club_sembrar_roles
  after insert on public.club
  for each row
  execute function interno.club_sembrar_roles();

-- Solo clubes que todavía no tienen roles: reaplicar no restaura un seed borrado.
do $$
declare
  v_club uuid;
begin
  for v_club in
    select c.id
    from public.club c
    where not exists (
      select 1 from public.rol r where r.club_id = c.id
    )
  loop
    perform interno.sembrar_roles_del_club(v_club);
  end loop;
end
$$;

revoke all on function interno.sembrar_roles_del_club(uuid) from public, anon;
grant execute on function interno.sembrar_roles_del_club(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Asignación: el rol es del mismo club. Club y división-año siguen como hoy;
-- deporte del club y actividad se asignan en #221.
-- ---------------------------------------------------------------------------

create or replace function interno.asignacion_rol_validar_fila()
returns trigger
language plpgsql
as $$
declare
  v_alcance text;
  v_club uuid;
begin
  select alcance, club_id into v_alcance, v_club
  from public.rol
  where id = new.rol_id;
  if v_alcance is null then
    raise exception 'No existe ese rol.';
  end if;
  if v_club is distinct from new.club_id then
    raise exception 'Ese rol no es de este club.';
  end if;
  if v_alcance = 'club' and new.division_anio_id is not null then
    raise exception 'Un rol de club no va con una división-año.';
  end if;
  if v_alcance = 'division_anio' and new.division_anio_id is null then
    raise exception 'Elegí la división-año para este rol.';
  end if;
  if v_alcance in ('deporte_club', 'actividad') then
    raise exception 'La asignación de este nivel se hace después.';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS: lee quien ve roles del club; escribe el Admin de ese club y el Super Admin.
-- Quien solo tiene roles.asignar_revocar no crea ni cambia roles.
-- ---------------------------------------------------------------------------

drop policy if exists rol_select on public.rol;
create policy rol_select on public.rol
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or (
      club_id is not null
      and (
        interno.es_admin_club(club_id)
        or interno.tiene_permiso(club_id, 'roles.ver')
        or interno.tiene_permiso_en_algun_alcance(club_id, 'divisiones_anio.gestionar_staff')
      )
    )
    or exists (
      select 1
      from public.asignacion_rol a
      join public.persona p on p.id = a.persona_id and p.club_id = a.club_id
      where a.rol_id = rol.id
        and p.usuario_id = auth.uid()
    )
  );

drop policy if exists rol_insert on public.rol;
create policy rol_insert on public.rol
  for insert
  to authenticated
  with check (
    not fijo
    and club_id is not null
    and interno.es_admin_club(club_id)
  );

drop policy if exists rol_update on public.rol;
create policy rol_update on public.rol
  for update
  to authenticated
  using (
    not fijo
    and club_id is not null
    and interno.es_admin_club(club_id)
  )
  with check (
    not fijo
    and club_id is not null
    and interno.es_admin_club(club_id)
  );

drop policy if exists rol_delete on public.rol;
create policy rol_delete on public.rol
  for delete
  to authenticated
  using (
    not fijo
    and club_id is not null
    and interno.es_admin_club(club_id)
  );
