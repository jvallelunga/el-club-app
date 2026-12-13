-- Staff de una división (#113).
--
-- Un integrante del staff se asigna a una división con un puesto fijo
-- (entrenador, manager, director_tecnico, preparador_fisico; las claves viven
-- también en src/dominio/staff.ts). Puede ser un socio del club o alguien con
-- ficha propia (staff_persona, editable). La misma persona puede estar en
-- varias divisiones y con más de un puesto en la misma. No hace falta que sea
-- jugador del deporte. Sin login ni permisos de app (#67).
--
-- Al borrar la división, sus asignaciones se van en cascada. Al borrar el
-- socio o la ficha, también. Documento único en el club dentro de
-- staff_persona; si ya hay socio con ese documento, la app usa el socio (no
-- crea ficha paralela).
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Ficha propia (no socio). Editable. Foto opcional en fotos-staff.
-- ---------------------------------------------------------------------------

create table if not exists public.staff_persona (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  nombre text not null,
  apellido text not null,
  documento text not null,
  nacimiento date not null,
  sexo text not null,
  foto_ruta text,
  email text,
  telefono text,
  creado_en timestamptz not null default now(),
  constraint staff_persona_nombre_no_vacio check (btrim(nombre) <> ''),
  constraint staff_persona_nombre_sin_espacios check (nombre = btrim(nombre)),
  constraint staff_persona_apellido_no_vacio check (btrim(apellido) <> ''),
  constraint staff_persona_apellido_sin_espacios check (apellido = btrim(apellido)),
  constraint staff_persona_documento_no_vacio check (btrim(documento) <> ''),
  constraint staff_persona_documento_sin_espacios check (documento = btrim(documento)),
  constraint staff_persona_sexo check (sexo in ('M', 'F')),
  constraint staff_persona_documento_unico unique (club_id, documento)
);

-- Para FK (id, club_id) desde staff_division.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'staff_persona_id_club_id_key'
      and conrelid = 'public.staff_persona'::regclass
  ) then
    alter table public.staff_persona
      add constraint staff_persona_id_club_id_key unique (id, club_id);
  end if;
end;
$$;

comment on table public.staff_persona is
  'Ficha propia de alguien del staff que no es socio. Editable. Documento único en el club. Foto opcional en fotos-staff.';
comment on column public.staff_persona.foto_ruta is
  'Ruta en el bucket privado fotos-staff, p. ej. <club_id>/<staff_persona_id>.jpg. Null si no hay foto.';
comment on column public.staff_persona.email is
  'Email opcional. Lo valida la app.';
comment on column public.staff_persona.telefono is
  'Teléfono opcional.';

revoke all on table public.staff_persona from public, anon, authenticated;
grant select, insert, update, delete on table public.staff_persona to authenticated;
grant select, insert, update, delete on table public.staff_persona to service_role;

alter table public.staff_persona enable row level security;
alter table public.staff_persona force row level security;

drop policy if exists staff_persona_select on public.staff_persona;
create policy staff_persona_select on public.staff_persona
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists staff_persona_insert on public.staff_persona;
create policy staff_persona_insert on public.staff_persona
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists staff_persona_update on public.staff_persona;
create policy staff_persona_update on public.staff_persona
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists staff_persona_delete on public.staff_persona;
create policy staff_persona_delete on public.staff_persona
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- Asignación a una división (puesto + persona).
-- ---------------------------------------------------------------------------

-- FK (division_id, club_id): el id ya es único; (id, club_id) también.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'division_id_club_id_key'
      and conrelid = 'public.division'::regclass
  ) then
    alter table public.division
      add constraint division_id_club_id_key unique (id, club_id);
  end if;
end;
$$;

-- socio_id_club_id_key ya lo agregó jugador.sql.

create table if not exists public.staff_division (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  division_id uuid not null,
  puesto text not null,
  socio_id uuid,
  staff_persona_id uuid,
  creado_en timestamptz not null default now(),
  constraint staff_division_puesto_check
    check (puesto in (
      'entrenador',
      'manager',
      'director_tecnico',
      'preparador_fisico'
    )),
  constraint staff_division_persona_xor check (
    (socio_id is not null and staff_persona_id is null)
    or (socio_id is null and staff_persona_id is not null)
  ),
  constraint staff_division_division_club_fkey
    foreign key (division_id, club_id)
    references public.division (id, club_id)
    on delete cascade,
  constraint staff_division_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade,
  constraint staff_division_staff_persona_club_fkey
    foreign key (staff_persona_id, club_id)
    references public.staff_persona (id, club_id)
    on delete cascade
);

-- Misma persona + mismo puesto una sola vez por división.
create unique index if not exists staff_division_socio_puesto_key
  on public.staff_division (division_id, puesto, socio_id)
  where socio_id is not null;

create unique index if not exists staff_division_ficha_puesto_key
  on public.staff_division (division_id, puesto, staff_persona_id)
  where staff_persona_id is not null;

create index if not exists staff_division_division_id_idx
  on public.staff_division (division_id);

create index if not exists staff_division_club_id_idx
  on public.staff_division (club_id);

comment on table public.staff_division is
  'Asignación de un integrante del staff a una división con un puesto fijo. Cascada al borrar la división, el socio o la ficha.';
comment on column public.staff_division.puesto is
  'Clave del puesto (src/dominio/staff.ts): entrenador, manager, director_tecnico, preparador_fisico.';

revoke all on table public.staff_division from public, anon, authenticated;
grant select, insert, delete on table public.staff_division to authenticated;
grant select, insert, update, delete on table public.staff_division to service_role;

alter table public.staff_division enable row level security;
alter table public.staff_division force row level security;

drop policy if exists staff_division_select on public.staff_division;
create policy staff_division_select on public.staff_division
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists staff_division_insert on public.staff_division;
create policy staff_division_insert on public.staff_division
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists staff_division_delete on public.staff_division;
create policy staff_division_delete on public.staff_division
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- Storage: bucket privado fotos-staff. Ruta <club_id>/…
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos-staff',
  'fotos-staff',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fotos_staff_select on storage.objects;
create policy fotos_staff_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'fotos-staff'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );

drop policy if exists fotos_staff_insert on storage.objects;
create policy fotos_staff_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'fotos-staff'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );

drop policy if exists fotos_staff_update on storage.objects;
create policy fotos_staff_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'fotos-staff'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  )
  with check (
    bucket_id = 'fotos-staff'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );

drop policy if exists fotos_staff_delete on storage.objects;
create policy fotos_staff_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'fotos-staff'
    and interno.es_admin_club(interno.club_id_de_carpeta(name))
  );
