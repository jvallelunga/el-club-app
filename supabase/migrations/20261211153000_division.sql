-- Divisiones de un deporte del club (#111).
--
-- Cada club arma divisiones por deporte del club: nombre propio (único en ese
-- deporte del club), orden de visualización y condición (la misma forma que
-- en deportes/club; vacía = todos los jugadores de ese deporte). Las gestiona
-- el Admin del club (y el Super Admin vía interno.es_admin_club). No hay
-- catálogo global de divisiones.
--
-- La FK a club_deporte hace que al quitar el deporte del club se borren sus
-- divisiones. El orden (1..n) lo mantiene la app al crear, borrar y reordenar.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.division (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  deporte_id uuid not null,
  nombre text not null,
  orden integer not null,
  condicion jsonb not null default '{"conector": "Y", "items": []}'::jsonb,
  creado_en timestamptz not null default now(),
  constraint division_club_deporte_fkey
    foreign key (club_id, deporte_id)
    references public.club_deporte (club_id, deporte_id)
    on delete cascade,
  constraint division_nombre_check
    check (char_length(trim(nombre)) > 0 and char_length(nombre) <= 60),
  constraint division_orden_check
    check (orden >= 1),
  constraint division_condicion_check
    check (interno.es_condicion_valida(condicion))
);

-- Nombre único dentro del mismo deporte del club (sin importar mayúsculas).
create unique index if not exists division_nombre_por_club_deporte_key
  on public.division (club_id, deporte_id, lower(nombre));

create index if not exists division_club_deporte_orden_idx
  on public.division (club_id, deporte_id, orden);

comment on table public.division is
  'División de un deporte del club: nombre propio, orden y condición. Cascada al quitar el deporte del club. La gestiona el Admin; no hay catálogo global.';
comment on column public.division.condicion is
  'Condición de la división (interno.es_condicion_valida). Sin items, entran todos los jugadores de ese deporte.';
comment on column public.division.orden is
  'Lugar en la lista del deporte del club (1, 2, 3…).';

-- ---------------------------------------------------------------------------
-- Grants y RLS. CRUD para Admin del club / Super Admin.
-- ---------------------------------------------------------------------------

revoke all on table public.division from public, anon, authenticated;
grant select, insert, update, delete on table public.division to authenticated;
grant select, insert, update, delete on table public.division to service_role;

alter table public.division enable row level security;
alter table public.division force row level security;

drop policy if exists division_select on public.division;
create policy division_select on public.division
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists division_insert on public.division;
create policy division_insert on public.division
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists division_update on public.division;
create policy division_update on public.division
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists division_delete on public.division;
create policy division_delete on public.division
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
