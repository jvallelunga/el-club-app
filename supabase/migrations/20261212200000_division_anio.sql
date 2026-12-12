-- División-año (#120).
--
-- La instancia de una división en un año calendario. Se crea vacía al elegir
-- ese año (el plantel no se copia). El Admin del club y el Super Admin la
-- leen y la materializan. No hay update: el año no se reescribe.
--
-- plantel_jugador es quien ya está confirmado en esa división-año. Esta
-- migración no anota a nadie (sin grant de insert): el alta es otro paso.
-- Sí se puede leer, para no sugerir como candidato a quien ya está, y borrar
-- en cascada cuando se borra la división o la división-año.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'division_id_club_deporte_key'
      and conrelid = 'public.division'::regclass
  ) then
    alter table public.division
      add constraint division_id_club_deporte_key unique (id, club_id, deporte_id);
  end if;
end;
$$;

create table if not exists public.division_anio (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null,
  club_id uuid not null,
  deporte_id uuid not null,
  anio integer not null,
  creado_en timestamptz not null default now(),
  constraint division_anio_division_fkey
    foreign key (division_id, club_id, deporte_id)
    references public.division (id, club_id, deporte_id)
    on delete cascade,
  constraint division_anio_id_club_key unique (id, club_id),
  constraint division_anio_division_anio_key unique (division_id, anio),
  constraint division_anio_anio_check
    check (anio between 1900 and 2100)
);

create index if not exists division_anio_club_id_idx
  on public.division_anio (club_id);

comment on table public.division_anio is
  'Instancia de una división en un año calendario. Nace vacía al elegir el año. La materializa el Admin; los años pasados son solo lectura en la app.';
comment on column public.division_anio.anio is
  'Año calendario. Único por división.';

create table if not exists public.plantel_jugador (
  division_anio_id uuid not null,
  club_id uuid not null,
  socio_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (division_anio_id, socio_id),
  constraint plantel_jugador_division_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint plantel_jugador_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade
);

create index if not exists plantel_jugador_club_id_idx
  on public.plantel_jugador (club_id);

comment on table public.plantel_jugador is
  'Jugador confirmado en el plantel de una división-año. Arranca vacío: no hay insert para authenticated. Se lee para armar candidatos y se borra en cascada.';

-- ---------------------------------------------------------------------------
-- Grants y RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.division_anio from public, anon, authenticated;
grant select, insert, delete on table public.division_anio to authenticated;
grant select, insert, update, delete on table public.division_anio to service_role;

alter table public.division_anio enable row level security;
alter table public.division_anio force row level security;

drop policy if exists division_anio_select on public.division_anio;
create policy division_anio_select on public.division_anio
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists division_anio_insert on public.division_anio;
create policy division_anio_insert on public.division_anio
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists division_anio_delete on public.division_anio;
create policy division_anio_delete on public.division_anio
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

revoke all on table public.plantel_jugador from public, anon, authenticated;
grant select, delete on table public.plantel_jugador to authenticated;
grant select, insert, update, delete on table public.plantel_jugador to service_role;

alter table public.plantel_jugador enable row level security;
alter table public.plantel_jugador force row level security;

drop policy if exists plantel_jugador_select on public.plantel_jugador;
create policy plantel_jugador_select on public.plantel_jugador
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists plantel_jugador_delete on public.plantel_jugador;
create policy plantel_jugador_delete on public.plantel_jugador
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
