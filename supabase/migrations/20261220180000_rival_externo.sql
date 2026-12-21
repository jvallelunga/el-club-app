-- Rival externo (#202, parte de #68).
--
-- Lista compartida entre los clubes. Solo el nombre es obligatorio.
-- Puede tener logo, dos colores, contacto, redes y sedes.
-- Lo crea y edita quien gestiona torneos. El vínculo con un club
-- de la app lo cambia solo el Super Admin.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.rival_externo (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  logo_ruta text,
  color_principal text,
  color_2 text,
  telefono text,
  email text,
  direccion text,
  web text,
  club_id uuid references public.club (id) on delete set null,
  creado_por_club_id uuid references public.club (id) on delete set null,
  creado_por_usuario_id uuid references public.usuario (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.rival_externo drop constraint if exists rival_externo_nombre_check;
alter table public.rival_externo
  add constraint rival_externo_nombre_check
  check (char_length(btrim(nombre)) between 1 and 80);

alter table public.rival_externo drop constraint if exists rival_externo_color_principal_check;
alter table public.rival_externo
  add constraint rival_externo_color_principal_check
  check (color_principal is null or color_principal ~ '^#[0-9a-f]{6}$');

alter table public.rival_externo drop constraint if exists rival_externo_color_2_check;
alter table public.rival_externo
  add constraint rival_externo_color_2_check
  check (color_2 is null or color_2 ~ '^#[0-9a-f]{6}$');

comment on table public.rival_externo is
  'Rival que no usa la app. Lista compartida. club_id queda cuando el Super Admin lo vincula a un club.';

create table if not exists public.rival_externo_red_social (
  id uuid primary key default gen_random_uuid(),
  rival_id uuid not null references public.rival_externo (id) on delete cascade,
  red text not null,
  etiqueta text,
  valor text not null,
  orden integer not null default 0,
  constraint rival_externo_red_social_red_check
    check (red in (
      'instagram', 'facebook', 'x', 'youtube', 'tiktok', 'whatsapp', 'linkedin', 'otra'
    )),
  constraint rival_externo_red_social_valor_check
    check (length(trim(valor)) > 0),
  constraint rival_externo_red_social_orden_check
    check (orden >= 0),
  constraint rival_externo_red_social_etiqueta_otra_check
    check (
      red <> 'otra'
      or (etiqueta is not null and length(trim(etiqueta)) > 0)
    )
);

create index if not exists rival_externo_red_social_rival_id_orden_idx
  on public.rival_externo_red_social (rival_id, orden);

create table if not exists public.rival_externo_sede (
  id uuid primary key default gen_random_uuid(),
  rival_id uuid not null references public.rival_externo (id) on delete cascade,
  nombre text not null,
  direccion text,
  maps_url text,
  creado_en timestamptz not null default now(),
  constraint rival_externo_sede_nombre_check check (length(trim(nombre)) > 0)
);

create index if not exists rival_externo_sede_rival_id_idx
  on public.rival_externo_sede (rival_id);

-- ---------------------------------------------------------------------------
-- Quién ve y quién edita la lista compartida.
-- ---------------------------------------------------------------------------

create or replace function interno.puede_ver_rivales_externos()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_super_admin()
    or exists (
      select 1
      from public.club c
      where interno.tiene_permiso(c.id, 'torneos.ver', null)
         or interno.tiene_permiso(c.id, 'torneos.gestionar', null)
    );
$$;

create or replace function interno.puede_gestionar_rivales_externos()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_super_admin()
    or exists (
      select 1
      from public.club c
      where interno.tiene_permiso(c.id, 'torneos.gestionar', null)
    );
$$;

create or replace function interno.puede_editar_rival_externo(p_rival uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_super_admin()
    or exists (
      select 1
      from public.rival_externo r
      where r.id = p_rival
        and r.creado_por_club_id is not null
        and interno.tiene_permiso(r.creado_por_club_id, 'torneos.gestionar', null)
    );
$$;

revoke all on function interno.puede_ver_rivales_externos() from public, anon;
revoke all on function interno.puede_gestionar_rivales_externos() from public, anon;
revoke all on function interno.puede_editar_rival_externo(uuid) from public, anon;
grant execute on function interno.puede_ver_rivales_externos() to authenticated, service_role;
grant execute on function interno.puede_gestionar_rivales_externos() to authenticated, service_role;
grant execute on function interno.puede_editar_rival_externo(uuid) to authenticated, service_role;

create or replace function interno.rival_externo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' and new.club_id is not null and not interno.es_super_admin() then
    raise exception 'Solo el Super Admin vincula un rival externo a un club.'
      using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if new.creado_por_club_id is null and not interno.es_super_admin() then
      raise exception 'El rival lo carga el club que lo crea o el Super Admin.'
        using errcode = '42501';
    end if;
    if new.creado_por_club_id is not null
       and not interno.tiene_permiso(new.creado_por_club_id, 'torneos.gestionar', null)
       and not interno.es_super_admin() then
      raise exception 'No podés cargar un rival para otro club.'
        using errcode = '42501';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.creado_por_club_id is distinct from old.creado_por_club_id then
    raise exception 'No se cambia el club que cargó el rival.'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE'
     and new.club_id is distinct from old.club_id
     and not interno.es_super_admin() then
    raise exception 'Solo el Super Admin vincula un rival externo a un club.'
      using errcode = '42501';
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function interno.rival_externo_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists rival_externo_antes_de_guardar on public.rival_externo;
create trigger rival_externo_antes_de_guardar
  before insert or update on public.rival_externo
  for each row
  execute function interno.rival_externo_antes_de_guardar();

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.rival_externo enable row level security;
alter table public.rival_externo force row level security;
alter table public.rival_externo_red_social enable row level security;
alter table public.rival_externo_red_social force row level security;
alter table public.rival_externo_sede enable row level security;
alter table public.rival_externo_sede force row level security;

revoke all on table public.rival_externo from public, anon, authenticated;
revoke all on table public.rival_externo_red_social from public, anon, authenticated;
revoke all on table public.rival_externo_sede from public, anon, authenticated;
grant select, insert, update, delete on table public.rival_externo to authenticated, service_role;
grant select, insert, update, delete on table public.rival_externo_red_social to authenticated, service_role;
grant select, insert, update, delete on table public.rival_externo_sede to authenticated, service_role;

drop policy if exists rival_externo_select on public.rival_externo;
create policy rival_externo_select on public.rival_externo
  for select to authenticated
  using (interno.puede_ver_rivales_externos());

drop policy if exists rival_externo_insert on public.rival_externo;
create policy rival_externo_insert on public.rival_externo
  for insert to authenticated
  with check (
    (creado_por_club_id is null and interno.es_super_admin())
    or (
      creado_por_club_id is not null
      and interno.tiene_permiso(creado_por_club_id, 'torneos.gestionar', null)
    )
  );

drop policy if exists rival_externo_update on public.rival_externo;
create policy rival_externo_update on public.rival_externo
  for update to authenticated
  using (interno.puede_editar_rival_externo(id))
  with check (interno.puede_editar_rival_externo(id));

drop policy if exists rival_externo_delete on public.rival_externo;
create policy rival_externo_delete on public.rival_externo
  for delete to authenticated
  using (interno.puede_editar_rival_externo(id));

drop policy if exists rival_externo_red_select on public.rival_externo_red_social;
create policy rival_externo_red_select on public.rival_externo_red_social
  for select to authenticated
  using (interno.puede_ver_rivales_externos());

drop policy if exists rival_externo_red_write on public.rival_externo_red_social;
create policy rival_externo_red_write on public.rival_externo_red_social
  for all to authenticated
  using (interno.puede_editar_rival_externo(rival_id))
  with check (interno.puede_editar_rival_externo(rival_id));

drop policy if exists rival_externo_sede_select on public.rival_externo_sede;
create policy rival_externo_sede_select on public.rival_externo_sede
  for select to authenticated
  using (interno.puede_ver_rivales_externos());

drop policy if exists rival_externo_sede_write on public.rival_externo_sede;
create policy rival_externo_sede_write on public.rival_externo_sede
  for all to authenticated
  using (interno.puede_editar_rival_externo(rival_id))
  with check (interno.puede_editar_rival_externo(rival_id));

-- ---------------------------------------------------------------------------
-- Logo: bucket público logos-rival-externo.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'logos-rival-externo',
  'logos-rival-externo',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function interno.puede_escribir_logo_rival(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public, storage
as $$
declare
  v_carpeta text;
  v_rival uuid;
begin
  v_carpeta := (storage.foldername(p_name))[1];
  if v_carpeta is null then
    return false;
  end if;
  begin
    v_rival := v_carpeta::uuid;
  exception
    when invalid_text_representation then
      return false;
  end;
  return interno.puede_editar_rival_externo(v_rival);
end;
$$;

revoke all on function interno.puede_escribir_logo_rival(text) from public, anon;
grant execute on function interno.puede_escribir_logo_rival(text) to authenticated, service_role;

drop policy if exists logos_rival_select_publico on storage.objects;
create policy logos_rival_select_publico
  on storage.objects
  for select
  using (bucket_id = 'logos-rival-externo');

drop policy if exists logos_rival_insert on storage.objects;
create policy logos_rival_insert
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'logos-rival-externo'
    and interno.puede_escribir_logo_rival(name)
  );

drop policy if exists logos_rival_update on storage.objects;
create policy logos_rival_update
  on storage.objects
  for update to authenticated
  using (
    bucket_id = 'logos-rival-externo'
    and interno.puede_escribir_logo_rival(name)
  )
  with check (
    bucket_id = 'logos-rival-externo'
    and interno.puede_escribir_logo_rival(name)
  );

drop policy if exists logos_rival_delete on storage.objects;
create policy logos_rival_delete
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'logos-rival-externo'
    and interno.puede_escribir_logo_rival(name)
  );
