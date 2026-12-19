-- El DT lee deporte, club_deporte y división para usar el plantel (#92).
--
-- SELECT alcanza si en ese club hay deportes.ver, divisiones_anio.ver,
-- entrenamientos.ver o personas.ver, a nivel club o en alguna división-año.
-- Super Admin y Admin de club siguen leyendo. INSERT/UPDATE/DELETE no cambian.
-- Quien no tiene rol en el club sigue sin leer esas filas.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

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
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'personas.ver');
$$;

comment on function interno.lee_estructura_deportiva_del_club(uuid) is
  'True si el usuario puede leer deporte, club_deporte y división de ese club (#92).';

revoke all on function interno.lee_estructura_deportiva_del_club(uuid) from public, anon;
grant execute on function interno.lee_estructura_deportiva_del_club(uuid) to authenticated, service_role;

drop policy if exists deporte_select on public.deporte;
create policy deporte_select on public.deporte
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
    or exists (
      select 1
      from public.club c
      where interno.lee_estructura_deportiva_del_club(c.id)
    )
  );

drop policy if exists club_deporte_select on public.club_deporte;
create policy club_deporte_select on public.club_deporte
  for select
  to authenticated
  using (
    interno.es_admin_club(club_id)
    or interno.lee_estructura_deportiva_del_club(club_id)
  );

drop policy if exists division_select on public.division;
create policy division_select on public.division
  for select
  to authenticated
  using (
    interno.es_admin_club(club_id)
    or interno.lee_estructura_deportiva_del_club(club_id)
  );
