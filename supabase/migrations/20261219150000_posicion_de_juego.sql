-- Catálogo de posiciones de juego por deporte (#191 / #92).
--
-- Cada deporte tiene sus posiciones, iguales para todos los clubes. El Super
-- Admin las suma, renombra, reordena, deja de ofrecer y, si nadie las tiene,
-- las borra. Rugby (nombre exacto, sin borrar) queda precargado.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.posicion_de_juego (
  id uuid primary key default gen_random_uuid(),
  deporte_id uuid not null references public.deporte (id),
  nombre text not null,
  orden integer not null,
  ofrecida boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.posicion_de_juego drop constraint if exists posicion_de_juego_nombre_check;
alter table public.posicion_de_juego add constraint posicion_de_juego_nombre_check
  check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60);

alter table public.posicion_de_juego drop constraint if exists posicion_de_juego_orden_check;
alter table public.posicion_de_juego add constraint posicion_de_juego_orden_check
  check (orden >= 1);

create unique index if not exists posicion_de_juego_nombre_key
  on public.posicion_de_juego (deporte_id, lower(nombre));

create index if not exists posicion_de_juego_deporte_orden_idx
  on public.posicion_de_juego (deporte_id, orden);

comment on table public.posicion_de_juego is
  'Catálogo de posiciones de juego de un deporte (#191). ofrecida en false: ya no se suma a listas nuevas.';

-- Precarga de rugby. Si el deporte Rugby todavía no existe, no inserta nada.
insert into public.posicion_de_juego (deporte_id, nombre, orden)
select d.id, v.nombre, v.orden
from public.deporte d
cross join (
  values
    ('Pilar', 1),
    ('Hooker', 2),
    ('Segunda línea', 3),
    ('Ala', 4),
    ('Octavo', 5),
    ('Medio scrum', 6),
    ('Apertura', 7),
    ('Centro', 8),
    ('Wing', 9),
    ('Fullback', 10)
) as v(nombre, orden)
where d.borrado_en is null
  and lower(d.nombre) = 'rugby'
  and not exists (
    select 1
    from public.posicion_de_juego p
    where p.deporte_id = d.id
      and lower(p.nombre) = lower(v.nombre)
  );

revoke all on table public.posicion_de_juego from public, anon, authenticated;
grant select, insert, update, delete on table public.posicion_de_juego to authenticated;
grant select, insert, update, delete on table public.posicion_de_juego to service_role;

alter table public.posicion_de_juego enable row level security;
alter table public.posicion_de_juego force row level security;

drop policy if exists posicion_de_juego_select on public.posicion_de_juego;
create policy posicion_de_juego_select on public.posicion_de_juego
  for select
  to authenticated
  using (interno.es_super_admin() or interno.es_admin_de_algun_club());

drop policy if exists posicion_de_juego_insert on public.posicion_de_juego;
create policy posicion_de_juego_insert on public.posicion_de_juego
  for insert
  to authenticated
  with check (interno.es_super_admin());

drop policy if exists posicion_de_juego_update on public.posicion_de_juego;
create policy posicion_de_juego_update on public.posicion_de_juego
  for update
  to authenticated
  using (interno.es_super_admin())
  with check (interno.es_super_admin());

drop policy if exists posicion_de_juego_delete on public.posicion_de_juego;
create policy posicion_de_juego_delete on public.posicion_de_juego
  for delete
  to authenticated
  using (interno.es_super_admin());
