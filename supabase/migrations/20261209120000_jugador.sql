-- Jugadores de un deporte del club (#104).
--
-- Una fila de jugador es el vínculo socio ↔ deporte del club: el Admin anota
-- y saca socios de un deporte. La condición efectiva (deporte Y club) la
-- valida la app al anotar; acá solo queda el vínculo. Un socio puede estar
-- en varios deportes del club.
--
-- La FK a club_deporte exige que el deporte esté en el club. La FK compuesta
-- a socio (id, club_id) exige que el socio sea del mismo club. Al borrar el
-- socio o quitar el deporte del club, las filas se van en cascada (#106
-- documenta ese corte en la UI).
--
-- Escriben (anotan y sacan) el Admin del club y el Super Admin
-- (interno.es_admin_club). Sin update. Anotar en un deporte borrado del
-- catálogo no se permite (es_deporte_activo); listar y sacar sí.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- Para la FK (socio_id, club_id): el id ya es único; (id, club_id) también.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'socio_id_club_id_key'
      and conrelid = 'public.socio'::regclass
  ) then
    alter table public.socio
      add constraint socio_id_club_id_key unique (id, club_id);
  end if;
end;
$$;

create table if not exists public.jugador (
  club_id uuid not null,
  deporte_id uuid not null,
  socio_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (club_id, deporte_id, socio_id),
  constraint jugador_club_deporte_fkey
    foreign key (club_id, deporte_id)
    references public.club_deporte (club_id, deporte_id)
    on delete cascade,
  constraint jugador_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade
);

create index if not exists jugador_socio_id_idx on public.jugador (socio_id);
create index if not exists jugador_deporte_id_idx on public.jugador (deporte_id);

comment on table public.jugador is
  'Vínculo socio ↔ deporte del club. Anotar y sacar: Admin del club o Super Admin. Sin update. Cascada al borrar el socio o quitar el deporte del club.';

-- ---------------------------------------------------------------------------
-- Grants y RLS. Sin update: un jugador se anota o se saca.
-- ---------------------------------------------------------------------------

revoke all on table public.jugador from public, anon, authenticated;
grant select, insert, delete on table public.jugador to authenticated;
grant select, insert, update, delete on table public.jugador to service_role;

alter table public.jugador enable row level security;
alter table public.jugador force row level security;

drop policy if exists jugador_select on public.jugador;
create policy jugador_select on public.jugador
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists jugador_insert on public.jugador;
create policy jugador_insert on public.jugador
  for insert
  to authenticated
  with check (
    interno.es_admin_club(club_id)
    and interno.es_deporte_activo(deporte_id)
  );

drop policy if exists jugador_delete on public.jugador;
create policy jugador_delete on public.jugador
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
