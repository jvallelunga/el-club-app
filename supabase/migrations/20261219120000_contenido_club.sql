-- Base de contenidos del club (#183, parte de #90).
--
-- `contenido`: un link pegado (Instagram, TikTok, YouTube u otra), con título,
-- descripción, plataforma detectada y quién lo subió. El video no se guarda.
-- `contenido_tag`: tags libres de la base del club.
-- `contenido_tag_asignado`: N a N entre contenido y tag, siempre del mismo club.
--
-- Permisos nuevos: entrenamientos.ver_contenidos y
-- entrenamientos.gestionar_contenidos. No son solo-club: un rol de
-- división-año puede tenerlos. La base es del club, así que alcanza con
-- tenerlos en algún alcance (interno.tiene_permiso_en_algun_alcance).
-- Los roles seed Entrenador, DT y PF reciben ambos. Admin de Club, todo el catálogo.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Espejo SQL del catálogo (src/dominio/catalogo-permisos.ts).
-- Lista completa vigente (última definición: 20261213220000_lesion_persona.sql)
-- más los códigos nuevos.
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
    'entrenamientos.ver_contenidos',
    'entrenamientos.gestionar_contenidos',
    'lesiones.ver',
    'lesiones.gestionar',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

-- Los permisos de contenidos no son solo-club: la lista no cambia.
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

update public.rol
set permisos = array(
  select distinct unnest(
    permisos || array[
      'entrenamientos.ver_contenidos',
      'entrenamientos.gestionar_contenidos'
    ]::text[]
  )
)
where clave in ('admin_club', 'entrenador', 'dt', 'pf')
  and not fijo
  and not (
    permisos @> array[
      'entrenamientos.ver_contenidos',
      'entrenamientos.gestionar_contenidos'
    ]::text[]
  );

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.contenido (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  link text not null,
  titulo text not null,
  descripcion text,
  plataforma text not null,
  subido_por_usuario_id uuid not null references public.usuario (id),
  creado_en timestamptz not null default now(),
  constraint contenido_id_club_key unique (id, club_id),
  constraint contenido_link_check
    check (
      char_length(btrim(link)) between 1 and 2000
      and link ~* '^https?://'
    ),
  constraint contenido_titulo_check
    check (char_length(btrim(titulo)) between 1 and 120),
  constraint contenido_descripcion_check
    check (descripcion is null or char_length(btrim(descripcion)) between 1 and 2000),
  constraint contenido_plataforma_check
    check (plataforma in ('instagram', 'tiktok', 'youtube', 'otra'))
);

create index if not exists contenido_club_idx
  on public.contenido (club_id, creado_en desc);

comment on table public.contenido is
  'Contenido de la base del club: link embebible, título, descripción, plataforma y quién lo subió. No se descarga el video.';

create table if not exists public.contenido_tag (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  nombre text not null,
  creado_en timestamptz not null default now(),
  constraint contenido_tag_id_club_key unique (id, club_id),
  constraint contenido_tag_nombre_check
    check (char_length(nombre) between 1 and 40 and nombre = lower(btrim(nombre)))
);

create unique index if not exists contenido_tag_club_nombre_uidx
  on public.contenido_tag (club_id, nombre);

comment on table public.contenido_tag is
  'Tag libre de la base de contenidos del club. Cualquiera con gestionar_contenidos puede crear uno al cargar.';

create table if not exists public.contenido_tag_asignado (
  contenido_id uuid not null,
  tag_id uuid not null,
  club_id uuid not null,
  primary key (contenido_id, tag_id),
  constraint contenido_tag_asignado_contenido_fkey
    foreign key (contenido_id, club_id)
    references public.contenido (id, club_id)
    on delete cascade,
  constraint contenido_tag_asignado_tag_fkey
    foreign key (tag_id, club_id)
    references public.contenido_tag (id, club_id)
    on delete cascade
);

create index if not exists contenido_tag_asignado_tag_idx
  on public.contenido_tag_asignado (club_id, tag_id);

comment on table public.contenido_tag_asignado is
  'Tags de un contenido. El tag y el contenido son del mismo club.';

create or replace function interno.contenido_inmutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.club_id <> old.club_id then
    raise exception 'El contenido no cambia de club'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.contenido_inmutable() from public, anon, authenticated;

drop trigger if exists contenido_inmutable on public.contenido;
create trigger contenido_inmutable
  before update of club_id on public.contenido
  for each row
  execute function interno.contenido_inmutable();

-- ---------------------------------------------------------------------------
-- Grants y RLS. La base es del club: ver o gestionar en algún alcance.
-- ---------------------------------------------------------------------------

revoke all on table public.contenido from public, anon, authenticated;
grant select, insert on table public.contenido to authenticated;
grant select, insert, update, delete on table public.contenido to service_role;

revoke all on table public.contenido_tag from public, anon, authenticated;
grant select, insert on table public.contenido_tag to authenticated;
grant select, insert, update, delete on table public.contenido_tag to service_role;

revoke all on table public.contenido_tag_asignado from public, anon, authenticated;
grant select, insert on table public.contenido_tag_asignado to authenticated;
grant select, insert, update, delete on table public.contenido_tag_asignado to service_role;

alter table public.contenido enable row level security;
alter table public.contenido force row level security;
alter table public.contenido_tag enable row level security;
alter table public.contenido_tag force row level security;
alter table public.contenido_tag_asignado enable row level security;
alter table public.contenido_tag_asignado force row level security;

drop policy if exists contenido_select on public.contenido;
create policy contenido_select on public.contenido
  for select
  to authenticated
  using (interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.ver_contenidos'));

drop policy if exists contenido_insert on public.contenido;
create policy contenido_insert on public.contenido
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_contenidos')
    and subido_por_usuario_id = auth.uid()
  );

drop policy if exists contenido_tag_select on public.contenido_tag;
create policy contenido_tag_select on public.contenido_tag
  for select
  to authenticated
  using (interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.ver_contenidos'));

drop policy if exists contenido_tag_insert on public.contenido_tag;
create policy contenido_tag_insert on public.contenido_tag
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_contenidos')
  );

drop policy if exists contenido_tag_asignado_select on public.contenido_tag_asignado;
create policy contenido_tag_asignado_select on public.contenido_tag_asignado
  for select
  to authenticated
  using (interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.ver_contenidos'));

drop policy if exists contenido_tag_asignado_insert on public.contenido_tag_asignado;
create policy contenido_tag_asignado_insert on public.contenido_tag_asignado
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_contenidos')
  );
