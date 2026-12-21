-- Escritura de actividades y divisiones con deportes.crear_editar (#206).
--
-- El permiso es solo-club: un rol de club, deporte del club o actividad que
-- lo incluye vale en todo el club. interno.tiene_permiso ya cubre al Admin
-- histórico y al Super Admin. Las políticas de lectura no cambian.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Actividad
-- ---------------------------------------------------------------------------

drop policy if exists actividad_insert on public.actividad;
create policy actividad_insert on public.actividad
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists actividad_update on public.actividad;
create policy actividad_update on public.actividad
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'))
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists actividad_delete on public.actividad;
create policy actividad_delete on public.actividad
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

-- ---------------------------------------------------------------------------
-- División
-- ---------------------------------------------------------------------------

drop policy if exists division_insert on public.division;
create policy division_insert on public.division
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists division_update on public.division;
create policy division_update on public.division
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'))
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists division_delete on public.division;
create policy division_delete on public.division
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

-- ---------------------------------------------------------------------------
-- División-año
-- ---------------------------------------------------------------------------

drop policy if exists division_anio_insert on public.division_anio;
create policy division_anio_insert on public.division_anio
  for insert
  to authenticated
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists division_anio_update on public.division_anio;
create policy division_anio_update on public.division_anio
  for update
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'))
  with check (interno.tiene_permiso(club_id, 'deportes.crear_editar'));

drop policy if exists division_anio_delete on public.division_anio;
create policy division_anio_delete on public.division_anio
  for delete
  to authenticated
  using (interno.tiene_permiso(club_id, 'deportes.crear_editar'));
