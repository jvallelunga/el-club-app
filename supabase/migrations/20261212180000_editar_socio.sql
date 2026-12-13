-- Editar socios del padrón (#109).
--
-- El Admin puede actualizar los datos y la foto de un socio ya cargado.
-- Sin update no había política ni grant; se agregan. La foto puede
-- reemplazarse (upsert en storage) o quitarse.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

grant select, insert, update, delete on table public.socio to authenticated;

drop policy if exists socio_update on public.socio;
create policy socio_update on public.socio
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

comment on table public.socio is
  'Padrón del club. Lo carga y edita el Admin a mano. El documento es único dentro del club. La foto, si hay, está en el bucket fotos-socios.';

drop policy if exists fotos_socios_update on storage.objects;
create policy fotos_socios_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'fotos-socios'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  )
  with check (
    bucket_id = 'fotos-socios'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );
