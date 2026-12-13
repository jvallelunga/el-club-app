-- Socios del club (#55).
--
-- El Admin carga a mano el padrón del club. Un socio no entra a la app.
-- El documento no se repite dentro del club. Un socio cargado no se edita:
-- se borra y, si hace falta, se vuelve a cargar. La foto es opcional y vive
-- en el bucket privado fotos-socios, con la ruta en socio.foto_ruta.
--
-- Escriben (cargan y borran) el Admin del club y el Super Admin
-- (interno.es_admin_club). Sin update.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.socio (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  nombre text not null,
  apellido text not null,
  documento text not null,
  nacimiento date not null,
  sexo text not null,
  foto_ruta text,
  creado_en timestamptz not null default now(),
  constraint socio_nombre_no_vacio check (btrim(nombre) <> ''),
  constraint socio_nombre_sin_espacios check (nombre = btrim(nombre)),
  constraint socio_apellido_no_vacio check (btrim(apellido) <> ''),
  constraint socio_apellido_sin_espacios check (apellido = btrim(apellido)),
  constraint socio_documento_no_vacio check (btrim(documento) <> ''),
  constraint socio_documento_sin_espacios check (documento = btrim(documento)),
  constraint socio_sexo check (sexo in ('M', 'F')),
  constraint socio_documento_unico unique (club_id, documento)
);

comment on table public.socio is
  'Padrón del club. Lo carga el Admin a mano. El documento es único dentro del club. No se edita: se borra la fila. La foto, si hay, está en el bucket fotos-socios.';

comment on column public.socio.foto_ruta is
  'Ruta de la foto en el bucket privado fotos-socios, p. ej. <club_id>/<socio_id>.jpg. Null si no hay foto; entonces se muestran las iniciales.';

comment on column public.socio.nacimiento is
  'Fecha de nacimiento. Que no sea futura lo valida la app: un check no puede usar current_date.';

-- El unique (club_id, documento) ya indexa club_id, que es la clave foránea.

-- ---------------------------------------------------------------------------
-- Grants y RLS. Sin update: un socio se carga o se borra.
-- ---------------------------------------------------------------------------

revoke all on table public.socio from public, anon, authenticated;
grant select, insert, delete on table public.socio to authenticated;
grant select, insert, update, delete on table public.socio to service_role;

alter table public.socio enable row level security;
alter table public.socio force row level security;

drop policy if exists socio_select on public.socio;
create policy socio_select on public.socio
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists socio_insert on public.socio;
create policy socio_insert on public.socio
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists socio_delete on public.socio;
create policy socio_delete on public.socio
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- Storage: bucket privado. La ruta arranca con el id del club.
-- ---------------------------------------------------------------------------

create or replace function interno.club_id_de_carpeta(p_name text)
returns uuid
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  v_carpeta text;
begin
  v_carpeta := split_part(p_name, '/', 1);
  if v_carpeta ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v_carpeta::uuid;
  end if;
  return null;
end;
$$;

comment on function interno.club_id_de_carpeta(text) is
  'Extrae el id del club de una ruta de storage que arranca con <club_id>/. Null si no arranca con un UUID.';

revoke all on function interno.club_id_de_carpeta(text) from public, anon;
grant execute on function interno.club_id_de_carpeta(text) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos-socios',
  'fotos-socios',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fotos_socios_select on storage.objects;
create policy fotos_socios_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'fotos-socios'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );

drop policy if exists fotos_socios_insert on storage.objects;
create policy fotos_socios_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'fotos-socios'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );

drop policy if exists fotos_socios_delete on storage.objects;
create policy fotos_socios_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'fotos-socios'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );
