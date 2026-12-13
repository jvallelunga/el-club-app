-- #144: permisos efectivos en RLS.
-- Helper tipado sobre el catálogo + políticas por permiso/alcance.
-- El Admin histórico (club_miembro) sigue entrando por es_admin_club.

create or replace function interno.asignacion_vigente(p_alta date, p_baja date)
returns boolean
language sql
immutable
as $$
  select p_alta <= current_date
    and (p_baja is null or p_baja >= current_date);
$$;

comment on function interno.asignacion_vigente(date, date) is
  'True si el período alta/baja está vigente hoy.';

-- Permiso efectivo del usuario autenticado en un club (y opcionalmente en una DA).
-- Super Admin / Admin de club_miembro: todo. Roles vigentes: unión club + DA.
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
        and r.alcance = 'club'
        and p_codigo = any (coalesce(r.permisos, '{}'::text[]))
    )
    or (
      p_division_anio_id is not null
      and exists (
        select 1
        from public.persona p
        join public.asignacion_rol a
          on a.persona_id = p.id
         and a.club_id = p.club_id
        join public.rol r on r.id = a.rol_id
        where p.club_id = p_club_id
          and p.usuario_id = auth.uid()
          and interno.asignacion_vigente(a.alta, a.baja)
          and r.alcance = 'division_anio'
          and a.division_anio_id = p_division_anio_id
          and p_codigo = any (coalesce(r.permisos, '{}'::text[]))
      )
    );
$$;

comment on function interno.tiene_permiso(uuid, text, uuid) is
  'True si el usuario tiene el permiso a nivel club o en esa división-año (#144).';

-- True si el permiso está a nivel club o en alguna división-año del club.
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
        and r.alcance = 'division_anio'
        and a.division_anio_id is not null
        and p_codigo = any (coalesce(r.permisos, '{}'::text[]))
    );
$$;

comment on function interno.tiene_permiso_en_algun_alcance(uuid, text) is
  'True si el permiso aplica en el club o en alguna de sus divisiones-año.';

revoke all on function interno.asignacion_vigente(date, date) from public, anon;
grant execute on function interno.asignacion_vigente(date, date) to authenticated, service_role;

revoke all on function interno.tiene_permiso(uuid, text, uuid) from public, anon;
grant execute on function interno.tiene_permiso(uuid, text, uuid) to authenticated, service_role;

revoke all on function interno.tiene_permiso_en_algun_alcance(uuid, text) from public, anon;
grant execute on function interno.tiene_permiso_en_algun_alcance(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Asignaciones: el propio usuario lee las suyas (para resolver permisos).
-- ---------------------------------------------------------------------------
drop policy if exists asignacion_rol_select on public.asignacion_rol;
create policy asignacion_rol_select on public.asignacion_rol
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'roles.ver')
    or exists (
      select 1
      from public.persona p
      where p.id = persona_id
        and p.usuario_id = auth.uid()
    )
  );

drop policy if exists asignacion_rol_insert on public.asignacion_rol;
create policy asignacion_rol_insert on public.asignacion_rol
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'roles.asignar_revocar'));

drop policy if exists asignacion_rol_update on public.asignacion_rol;
create policy asignacion_rol_update on public.asignacion_rol
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'roles.asignar_revocar'))
  with check (interno.tiene_permiso(club_id, 'roles.asignar_revocar'));

drop policy if exists asignacion_rol_delete on public.asignacion_rol;
create policy asignacion_rol_delete on public.asignacion_rol
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'roles.asignar_revocar'));

-- Catálogo de roles legible si puede ver roles del club o es Super Admin.
drop policy if exists rol_select on public.rol;
create policy rol_select on public.rol
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
    or exists (
      select 1
      from public.club c
      where interno.tiene_permiso(c.id, 'roles.ver')
         or interno.tiene_permiso_en_algun_alcance(c.id, 'divisiones_anio.gestionar_staff')
    )
  );

-- ---------------------------------------------------------------------------
-- Sedes e instalaciones
-- ---------------------------------------------------------------------------
drop policy if exists sede_select on public.sede;
create policy sede_select on public.sede
  for select
  to authenticated
  using (interno.tiene_permiso(club_id, 'club.ver'));

drop policy if exists sede_insert on public.sede;
create policy sede_insert on public.sede
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'club.editar'));

drop policy if exists sede_update on public.sede;
create policy sede_update on public.sede
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'club.editar'))
  with check (interno.tiene_permiso(club_id, 'club.editar'));

drop policy if exists sede_delete on public.sede;
create policy sede_delete on public.sede
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'club.editar'));

drop policy if exists instalacion_select on public.instalacion;
create policy instalacion_select on public.instalacion
  for select
  to authenticated
  using (interno.tiene_permiso(interno.club_id_de_sede(sede_id), 'club.ver'));

drop policy if exists instalacion_insert on public.instalacion;
create policy instalacion_insert on public.instalacion
  for insert
  to authenticated
  with check (interno.tiene_permiso(interno.club_id_de_sede(sede_id), 'club.editar'));

drop policy if exists instalacion_update on public.instalacion;
create policy instalacion_update on public.instalacion
  for update
  to authenticated
  using (interno.tiene_permiso(interno.club_id_de_sede(sede_id), 'club.editar'))
  with check (interno.tiene_permiso(interno.club_id_de_sede(sede_id), 'club.editar'));

drop policy if exists instalacion_delete on public.instalacion;
create policy instalacion_delete on public.instalacion
  for delete
  to authenticated
  using (interno.tiene_permiso(interno.club_id_de_sede(sede_id), 'club.editar'));

-- ---------------------------------------------------------------------------
-- Personas
-- ---------------------------------------------------------------------------
drop policy if exists persona_select on public.persona;
create policy persona_select on public.persona
  for select
  to authenticated
  using (
    usuario_id = auth.uid()
    or interno.tiene_permiso(club_id, 'personas.ver')
    or interno.tiene_permiso_en_algun_alcance(club_id, 'personas.ver')
  );

drop policy if exists persona_insert on public.persona;
create policy persona_insert on public.persona
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'personas.crear_editar'));

drop policy if exists persona_update on public.persona;
create policy persona_update on public.persona
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'personas.crear_editar'))
  with check (interno.tiene_permiso(club_id, 'personas.crear_editar'));

drop policy if exists persona_delete on public.persona;
create policy persona_delete on public.persona
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'personas.crear_editar'));

-- ---------------------------------------------------------------------------
-- División-año / plantel / entrenamientos (alcance por DA)
-- ---------------------------------------------------------------------------
drop policy if exists division_anio_select on public.division_anio;
create policy division_anio_select on public.division_anio
  for select
  to authenticated
  using (interno.tiene_permiso(club_id, 'divisiones_anio.ver', id));

drop policy if exists plantel_jugador_select on public.plantel_jugador;
create policy plantel_jugador_select on public.plantel_jugador
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.ver', division_anio_id)
  );

drop policy if exists plantel_jugador_insert on public.plantel_jugador;
create policy plantel_jugador_insert on public.plantel_jugador
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists plantel_jugador_delete on public.plantel_jugador;
create policy plantel_jugador_delete on public.plantel_jugador
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.gestionar_jugadores', division_anio_id)
  );

drop policy if exists sesion_entrenamiento_select on public.sesion_entrenamiento;
create policy sesion_entrenamiento_select on public.sesion_entrenamiento
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver', division_anio_id)
  );

drop policy if exists sesion_entrenamiento_insert on public.sesion_entrenamiento;
create policy sesion_entrenamiento_insert on public.sesion_entrenamiento
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists sesion_entrenamiento_update on public.sesion_entrenamiento;
create policy sesion_entrenamiento_update on public.sesion_entrenamiento
  for update
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  )
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists sesion_entrenamiento_delete on public.sesion_entrenamiento;
create policy sesion_entrenamiento_delete on public.sesion_entrenamiento
  for delete
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_cronograma', division_anio_id)
  );

drop policy if exists asistencia_entrenamiento_select on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_select on public.asistencia_entrenamiento
  for select
  to authenticated
  using (
    interno.tiene_permiso(
      club_id,
      'entrenamientos.ver',
      (select s.division_anio_id from public.sesion_entrenamiento s where s.id = sesion_id)
    )
  );

drop policy if exists asistencia_entrenamiento_insert on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_insert on public.asistencia_entrenamiento
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(
      club_id,
      'entrenamientos.tomar_asistencia',
      (select s.division_anio_id from public.sesion_entrenamiento s where s.id = sesion_id)
    )
  );

drop policy if exists asistencia_entrenamiento_update on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_update on public.asistencia_entrenamiento
  for update
  to authenticated
  using (
    interno.tiene_permiso(
      club_id,
      'entrenamientos.tomar_asistencia',
      (select s.division_anio_id from public.sesion_entrenamiento s where s.id = sesion_id)
    )
  )
  with check (
    interno.tiene_permiso(
      club_id,
      'entrenamientos.tomar_asistencia',
      (select s.division_anio_id from public.sesion_entrenamiento s where s.id = sesion_id)
    )
  );

drop policy if exists asistencia_entrenamiento_delete on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_delete on public.asistencia_entrenamiento
  for delete
  to authenticated
  using (
    interno.tiene_permiso(
      club_id,
      'entrenamientos.tomar_asistencia',
      (select s.division_anio_id from public.sesion_entrenamiento s where s.id = sesion_id)
    )
  );
