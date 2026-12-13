-- Exclusión del plantel (#122).
--
-- Excluir no es quitar: queda el motivo y el socio deja de sugerirse. Al
-- reincorporarlo se marca la fecha y vuelve al plantel (la fila no se borra:
-- el historial del socio la lee después). Una exclusión activa del año
-- anterior de la misma división se arrastra al sugerir; no se copia.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.exclusion_jugador (
  id uuid primary key default gen_random_uuid(),
  division_anio_id uuid not null,
  club_id uuid not null,
  socio_id uuid not null,
  motivo text not null,
  excluido_en timestamptz not null default now(),
  reincorporado_en timestamptz,
  constraint exclusion_jugador_motivo_check
    check (char_length(btrim(motivo)) between 1 and 200),
  constraint exclusion_jugador_division_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint exclusion_jugador_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade
);

create unique index if not exists exclusion_jugador_activa_idx
  on public.exclusion_jugador (division_anio_id, socio_id)
  where reincorporado_en is null;

create index if not exists exclusion_jugador_club_id_idx
  on public.exclusion_jugador (club_id);

comment on table public.exclusion_jugador is
  'Exclusión de un jugador en una división-año, con motivo. Activa mientras reincorporado_en es null. No es lo mismo que quitar del plantel. El año siguiente no la copia: la app no sugiere a quien sigue excluido el año anterior.';
comment on column public.exclusion_jugador.motivo is
  'Motivo puntual, de 1 a 200 caracteres, sin espacios al borde.';
comment on column public.exclusion_jugador.reincorporado_en is
  'Cuándo volvió al plantel. Null si sigue excluido.';

revoke all on table public.exclusion_jugador from public, anon, authenticated;
grant select, insert, delete on table public.exclusion_jugador to authenticated;
grant update (reincorporado_en) on table public.exclusion_jugador to authenticated;
grant select, insert, update, delete on table public.exclusion_jugador to service_role;

alter table public.exclusion_jugador enable row level security;
alter table public.exclusion_jugador force row level security;

drop policy if exists exclusion_jugador_select on public.exclusion_jugador;
create policy exclusion_jugador_select on public.exclusion_jugador
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists exclusion_jugador_insert on public.exclusion_jugador;
create policy exclusion_jugador_insert on public.exclusion_jugador
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists exclusion_jugador_update on public.exclusion_jugador;
create policy exclusion_jugador_update on public.exclusion_jugador
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists exclusion_jugador_delete on public.exclusion_jugador;
create policy exclusion_jugador_delete on public.exclusion_jugador
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
