-- Asignación de roles y alcance de los permisos (#221 / #206).
--
-- Un rol se asigna en su nivel: club, deporte del club, actividad o
-- división-año. El deporte del club se identifica por (club_id, deporte_id)
-- porque club_deporte no tiene id propio. Un rol de actividad alcanza las
-- divisiones-año de esa actividad; uno de deporte del club, las de ese
-- deporte. Un permiso solo-club en un rol de deporte o actividad vale en
-- todo el club. Quien tiene gestionar accesos asigna solo dentro de su nivel;
-- el Admin del club y el Super Admin, en cualquiera.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Destinos de la asignación.
-- ---------------------------------------------------------------------------

alter table public.asignacion_rol
  add column if not exists deporte_id uuid;

alter table public.asignacion_rol
  add column if not exists actividad_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'actividad_id_club_key'
      and conrelid = 'public.actividad'::regclass
  ) then
    alter table public.actividad
      add constraint actividad_id_club_key unique (id, club_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_club_deporte_fkey'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_club_deporte_fkey
      foreign key (club_id, deporte_id)
      references public.club_deporte (club_id, deporte_id)
      on delete cascade;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_actividad_club_fkey'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_actividad_club_fkey
      foreign key (actividad_id, club_id)
      references public.actividad (id, club_id)
      on delete cascade;
  end if;
end
$$;

comment on column public.asignacion_rol.deporte_id is
  'Deporte del club cuando el rol es de nivel deporte_club. Null en los demás niveles.';
comment on column public.asignacion_rol.actividad_id is
  'Actividad cuando el rol es de nivel actividad. Null en los demás niveles.';
comment on table public.asignacion_rol is
  'Período de un Rol en una Persona. Club: sin destino. Deporte del club: deporte_id. Actividad: actividad_id. División-año: division_anio_id. Baja null = vigente. Sin solape del mismo rol en el mismo ámbito.';

-- El solape de club ya no puede cubrir deporte/actividad (antes: division_anio_id null).
alter table public.asignacion_rol drop constraint if exists asignacion_rol_sin_solape_club;
alter table public.asignacion_rol
  add constraint asignacion_rol_sin_solape_club
  exclude using gist (
    persona_id with =,
    rol_id with =,
    daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
  )
  where (
    division_anio_id is null
    and deporte_id is null
    and actividad_id is null
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_sin_solape_deporte'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_sin_solape_deporte
      exclude using gist (
        persona_id with =,
        rol_id with =,
        deporte_id with =,
        daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
      )
      where (deporte_id is not null);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_sin_solape_actividad'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_sin_solape_actividad
      exclude using gist (
        persona_id with =,
        rol_id with =,
        actividad_id with =,
        daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
      )
      where (actividad_id is not null);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Validación por nivel.
-- ---------------------------------------------------------------------------

create or replace function interno.asignacion_rol_validar_fila()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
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

  if v_alcance = 'club' then
    if new.division_anio_id is not null then
      raise exception 'Un rol de club no va con una división-año.';
    end if;
    if new.deporte_id is not null or new.actividad_id is not null then
      raise exception 'Ese destino no corresponde al nivel del rol.';
    end if;
  elsif v_alcance = 'deporte_club' then
    if new.deporte_id is null then
      raise exception 'Elegí el deporte del club para este rol.';
    end if;
    if new.division_anio_id is not null or new.actividad_id is not null then
      raise exception 'Ese destino no corresponde al nivel del rol.';
    end if;
  elsif v_alcance = 'actividad' then
    if new.actividad_id is null then
      raise exception 'Elegí la actividad para este rol.';
    end if;
    if new.division_anio_id is not null or new.deporte_id is not null then
      raise exception 'Ese destino no corresponde al nivel del rol.';
    end if;
  elsif v_alcance = 'division_anio' then
    if new.division_anio_id is null then
      raise exception 'Elegí la división-año para este rol.';
    end if;
    if new.deporte_id is not null or new.actividad_id is not null then
      raise exception 'Ese destino no corresponde al nivel del rol.';
    end if;
  else
    raise exception 'Elegí el nivel del rol.';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos efectivos: club, deporte del club, actividad y división-año.
-- ---------------------------------------------------------------------------

create or replace function interno.asignacion_alcanza_division(
  p_club_id uuid,
  p_alcance text,
  p_division_anio_id uuid,
  p_deporte_id uuid,
  p_actividad_id uuid,
  p_objetivo uuid
)
returns boolean
language sql
stable
as $$
  select
    case
      when p_objetivo is null then false
      when p_alcance = 'division_anio' then p_division_anio_id = p_objetivo
      when p_alcance = 'actividad' then exists (
        select 1
        from public.division_anio da
        join public.division d on d.id = da.division_id
        where da.id = p_objetivo
          and da.club_id = p_club_id
          and d.actividad_id = p_actividad_id
      )
      when p_alcance = 'deporte_club' then exists (
        select 1
        from public.division_anio da
        where da.id = p_objetivo
          and da.club_id = p_club_id
          and da.deporte_id = p_deporte_id
      )
      else false
    end;
$$;

create or replace function interno.tiene_permiso(
  p_club_id uuid,
  p_codigo text,
  p_division_anio_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_admin_club(p_club_id)
    or exists (
      select 1
      from public.persona p
      join public.asignacion_rol a
        on a.persona_id = p.id
       and a.club_id = p.club_id
      join public.rol r on r.id = a.rol_id
      where p.club_id = p_club_id
        and p.usuario_id = auth.uid()
        and interno.asignacion_vigente(a.alta, a.baja)
        and p_codigo = any (coalesce(r.permisos, '{}'::text[]))
        and (
          r.alcance = 'club'
          or (
            r.alcance in ('deporte_club', 'actividad')
            and interno.codigo_permiso_solo_club(p_codigo)
          )
          or interno.asignacion_alcanza_division(
            p_club_id,
            r.alcance,
            a.division_anio_id,
            a.deporte_id,
            a.actividad_id,
            p_division_anio_id
          )
        )
    );
$$;

comment on function interno.tiene_permiso(uuid, text, uuid) is
  'True si el usuario tiene el permiso a nivel club, por un solo-club de deporte/actividad, o en esa división-año (también vía actividad o deporte del club).';

create or replace function interno.tiene_permiso_en_algun_alcance(
  p_club_id uuid,
  p_codigo text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.tiene_permiso(p_club_id, p_codigo, null)
    or exists (
      select 1
      from public.persona p
      join public.asignacion_rol a
        on a.persona_id = p.id
       and a.club_id = p.club_id
      join public.rol r on r.id = a.rol_id
      where p.club_id = p_club_id
        and p.usuario_id = auth.uid()
        and interno.asignacion_vigente(a.alta, a.baja)
        and r.alcance in ('division_anio', 'actividad', 'deporte_club')
        and p_codigo = any (coalesce(r.permisos, '{}'::text[]))
    );
$$;

-- ---------------------------------------------------------------------------
-- Quién asigna: Admin/Super Admin en cualquier nivel; gestionar accesos
-- solo dentro del nivel de quien lo tiene.
-- ---------------------------------------------------------------------------

create or replace function interno.ambito_cubre_asignacion(
  p_gestor_alcance text,
  p_gestor_deporte uuid,
  p_gestor_actividad uuid,
  p_gestor_division uuid,
  p_obj_alcance text,
  p_obj_deporte uuid,
  p_obj_actividad uuid,
  p_obj_division uuid
)
returns boolean
language plpgsql
stable
as $$
declare
  v_deporte uuid;
  v_actividad uuid;
begin
  if p_gestor_alcance = 'club' then
    return true;
  end if;
  if p_obj_alcance = 'club' then
    return false;
  end if;

  if p_obj_alcance = 'deporte_club' then
    v_deporte := p_obj_deporte;
  elsif p_obj_alcance = 'actividad' then
    select deporte_id into v_deporte from public.actividad where id = p_obj_actividad;
    v_actividad := p_obj_actividad;
  elsif p_obj_alcance = 'division_anio' then
    select da.deporte_id, d.actividad_id
      into v_deporte, v_actividad
    from public.division_anio da
    join public.division d on d.id = da.division_id
    where da.id = p_obj_division;
  end if;

  if p_gestor_alcance = 'deporte_club' then
    return p_gestor_deporte is not null and v_deporte = p_gestor_deporte;
  end if;
  if p_gestor_alcance = 'actividad' then
    if p_obj_alcance = 'deporte_club' then
      return false;
    end if;
    return p_gestor_actividad is not null and v_actividad = p_gestor_actividad;
  end if;
  if p_gestor_alcance = 'division_anio' then
    return p_obj_alcance = 'division_anio'
      and p_gestor_division is not null
      and p_obj_division = p_gestor_division;
  end if;
  return false;
end;
$$;

create or replace function interno.puede_asignar_en_nivel(
  p_club_id uuid,
  p_alcance text,
  p_deporte_id uuid,
  p_actividad_id uuid,
  p_division_anio_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_admin_club(p_club_id)
    or exists (
      select 1
      from public.persona p
      join public.asignacion_rol a
        on a.persona_id = p.id
       and a.club_id = p.club_id
      join public.rol r on r.id = a.rol_id
      where p.club_id = p_club_id
        and p.usuario_id = auth.uid()
        and interno.asignacion_vigente(a.alta, a.baja)
        and 'roles.asignar_revocar' = any (coalesce(r.permisos, '{}'::text[]))
        and interno.ambito_cubre_asignacion(
          r.alcance,
          a.deporte_id,
          a.actividad_id,
          a.division_anio_id,
          p_alcance,
          p_deporte_id,
          p_actividad_id,
          p_division_anio_id
        )
    );
$$;

create or replace function interno.asignacion_rol_alcance_actor()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_alcance text;
  v_club uuid;
  v_deporte uuid;
  v_actividad uuid;
  v_division uuid;
  v_rol uuid;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  v_rol := coalesce(new.rol_id, old.rol_id);
  v_club := coalesce(new.club_id, old.club_id);
  v_deporte := coalesce(new.deporte_id, old.deporte_id);
  v_actividad := coalesce(new.actividad_id, old.actividad_id);
  v_division := coalesce(new.division_anio_id, old.division_anio_id);

  select alcance into v_alcance from public.rol where id = v_rol;

  if not interno.puede_asignar_en_nivel(
    v_club, v_alcance, v_deporte, v_actividad, v_division
  ) then
    raise exception 'Solo podés asignar o quitar roles dentro de tu nivel.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists asignacion_rol_alcance_actor on public.asignacion_rol;
create trigger asignacion_rol_alcance_actor
  before insert or update or delete on public.asignacion_rol
  for each row
  execute function interno.asignacion_rol_alcance_actor();

revoke all on function interno.asignacion_alcanza_division(uuid, text, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function interno.asignacion_alcanza_division(uuid, text, uuid, uuid, uuid, uuid) to authenticated, service_role;

revoke all on function interno.ambito_cubre_asignacion(text, uuid, uuid, uuid, text, uuid, uuid, uuid) from public, anon;
grant execute on function interno.ambito_cubre_asignacion(text, uuid, uuid, uuid, text, uuid, uuid, uuid) to authenticated, service_role;

revoke all on function interno.puede_asignar_en_nivel(uuid, text, uuid, uuid, uuid) from public, anon;
grant execute on function interno.puede_asignar_en_nivel(uuid, text, uuid, uuid, uuid) to authenticated, service_role;

-- Quien asigna roles necesita ver personas, el catálogo y los destinos.
create or replace function interno.lee_estructura_deportiva_del_club(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.tiene_permiso_en_algun_alcance(p_club_id, 'deportes.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'divisiones_anio.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'entrenamientos.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'personas.ver')
    or interno.tiene_permiso(p_club_id, 'roles.asignar_revocar');
$$;

drop policy if exists persona_select on public.persona;
create policy persona_select on public.persona
  for select
  to authenticated
  using (
    usuario_id = auth.uid()
    or interno.tiene_permiso(club_id, 'personas.ver')
    or interno.tiene_permiso_en_algun_alcance(club_id, 'personas.ver')
    or interno.tiene_permiso(club_id, 'roles.asignar_revocar')
  );

drop policy if exists division_anio_select on public.division_anio;
create policy division_anio_select on public.division_anio
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.ver', id)
    or interno.tiene_permiso(club_id, 'roles.asignar_revocar')
  );

-- Quien asigna roles necesita leer el catálogo y las asignaciones del club.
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
        or interno.tiene_permiso(club_id, 'roles.asignar_revocar')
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

drop policy if exists asignacion_rol_select on public.asignacion_rol;
create policy asignacion_rol_select on public.asignacion_rol
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'roles.ver')
    or interno.tiene_permiso(club_id, 'roles.asignar_revocar')
    or exists (
      select 1
      from public.persona p
      where p.id = persona_id
        and p.usuario_id = auth.uid()
    )
  );

-- El alcance de actividad y deporte tiene que poder ejercerse en la división-año.
-- Staff, exclusión, historial y esquema seguían solo para el Admin del club.

drop policy if exists staff_division_anio_select on public.staff_division_anio;
create policy staff_division_anio_select on public.staff_division_anio
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.ver', division_anio_id)
    or interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_staff', division_anio_id)
    or interno.puede_asignar_en_nivel(
      club_id, 'division_anio', null, null, division_anio_id
    )
  );

drop policy if exists staff_division_anio_insert on public.staff_division_anio;
create policy staff_division_anio_insert on public.staff_division_anio
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_staff', division_anio_id)
    or interno.puede_asignar_en_nivel(
      club_id, 'division_anio', null, null, division_anio_id
    )
  );

drop policy if exists staff_division_anio_delete on public.staff_division_anio;
create policy staff_division_anio_delete on public.staff_division_anio
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_staff', division_anio_id)
    or interno.puede_asignar_en_nivel(
      club_id, 'division_anio', null, null, division_anio_id
    )
  );

drop policy if exists exclusion_jugador_select on public.exclusion_jugador;
create policy exclusion_jugador_select on public.exclusion_jugador
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.ver', division_anio_id)
    or interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists exclusion_jugador_insert on public.exclusion_jugador;
create policy exclusion_jugador_insert on public.exclusion_jugador
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists exclusion_jugador_update on public.exclusion_jugador;
create policy exclusion_jugador_update on public.exclusion_jugador
  for update
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  )
  with check (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists exclusion_jugador_delete on public.exclusion_jugador;
create policy exclusion_jugador_delete on public.exclusion_jugador
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists historial_persona_select on public.historial_persona;
create policy historial_persona_select on public.historial_persona
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'personas.ver')
    or interno.tiene_permiso_en_algun_alcance(club_id, 'personas.ver')
    or interno.tiene_permiso(club_id, 'divisiones_anio.ver', division_anio_id)
    or interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
    or interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_staff', division_anio_id)
    or interno.puede_asignar_en_nivel(
      club_id, 'division_anio', null, null, division_anio_id
    )
  );

drop policy if exists historial_persona_insert on public.historial_persona;
create policy historial_persona_insert on public.historial_persona
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
    or interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_staff', division_anio_id)
    or interno.puede_asignar_en_nivel(
      club_id, 'division_anio', null, null, division_anio_id
    )
  );

drop policy if exists historial_persona_delete on public.historial_persona;
create policy historial_persona_delete on public.historial_persona
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists esquema_semanal_select on public.esquema_semanal;
create policy esquema_semanal_select on public.esquema_semanal
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver', division_anio_id)
    or interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists esquema_semanal_insert on public.esquema_semanal;
create policy esquema_semanal_insert on public.esquema_semanal
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists esquema_semanal_update on public.esquema_semanal;
create policy esquema_semanal_update on public.esquema_semanal
  for update
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  )
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists esquema_semanal_delete on public.esquema_semanal;
create policy esquema_semanal_delete on public.esquema_semanal
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists esquema_semanal_dia_select on public.esquema_semanal_dia;
create policy esquema_semanal_dia_select on public.esquema_semanal_dia
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.esquema_semanal e
      where e.id = esquema_id
        and (
          interno.tiene_permiso(e.club_id, 'entrenamientos.ver', e.division_anio_id)
          or interno.tiene_permiso(
            e.club_id, 'entrenamientos.gestionar_cronograma', e.division_anio_id
          )
        )
    )
  );

drop policy if exists esquema_semanal_dia_insert on public.esquema_semanal_dia;
create policy esquema_semanal_dia_insert on public.esquema_semanal_dia
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.esquema_semanal e
      where e.id = esquema_id
        and interno.tiene_permiso(
          e.club_id, 'entrenamientos.gestionar_cronograma', e.division_anio_id
        )
    )
  );

drop policy if exists esquema_semanal_dia_delete on public.esquema_semanal_dia;
create policy esquema_semanal_dia_delete on public.esquema_semanal_dia
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.esquema_semanal e
      where e.id = esquema_id
        and interno.tiene_permiso(
          e.club_id, 'entrenamientos.gestionar_cronograma', e.division_anio_id
        )
    )
  );
