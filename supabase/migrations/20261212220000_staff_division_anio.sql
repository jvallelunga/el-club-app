-- Staff de una división-año (#124).
--
-- El puesto vive en el año, no en la división a secas. La app no está en
-- producción: se borran las asignaciones sin año y no se inventa un año
-- histórico. La ficha (staff_persona) sigue sin año.
--
-- Un año arranca sin puestos. Traer el staff del anterior es otra acción,
-- aparte de los jugadores. No hay «en conflicto» para el staff: eso lo
-- decide la app, no esta tabla.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

do $$
begin
  if to_regclass('public.staff_division') is not null then
    delete from public.staff_division;
    drop table public.staff_division;
  end if;
end
$$;

create table if not exists public.staff_division_anio (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  division_anio_id uuid not null,
  puesto text not null,
  socio_id uuid,
  staff_persona_id uuid,
  creado_en timestamptz not null default now(),
  constraint staff_division_anio_puesto_check
    check (puesto in (
      'entrenador',
      'manager',
      'director_tecnico',
      'preparador_fisico'
    )),
  constraint staff_division_anio_persona_xor check (
    (socio_id is not null and staff_persona_id is null)
    or (socio_id is null and staff_persona_id is not null)
  ),
  constraint staff_division_anio_anio_club_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint staff_division_anio_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade,
  constraint staff_division_anio_staff_persona_club_fkey
    foreign key (staff_persona_id, club_id)
    references public.staff_persona (id, club_id)
    on delete cascade
);

create unique index if not exists staff_division_anio_socio_puesto_key
  on public.staff_division_anio (division_anio_id, puesto, socio_id)
  where socio_id is not null;

create unique index if not exists staff_division_anio_ficha_puesto_key
  on public.staff_division_anio (division_anio_id, puesto, staff_persona_id)
  where staff_persona_id is not null;

create index if not exists staff_division_anio_division_anio_id_idx
  on public.staff_division_anio (division_anio_id);

create index if not exists staff_division_anio_club_id_idx
  on public.staff_division_anio (club_id);

comment on table public.staff_division_anio is
  'Puesto de un integrante del staff en una división-año. El año arranca vacío. Cascada al borrar la división-año, el socio o la ficha.';
comment on column public.staff_division_anio.puesto is
  'Clave del puesto (src/dominio/staff.ts): entrenador, manager, director_tecnico, preparador_fisico.';

revoke all on table public.staff_division_anio from public, anon, authenticated;
grant select, insert, delete on table public.staff_division_anio to authenticated;
grant select, insert, update, delete on table public.staff_division_anio to service_role;

alter table public.staff_division_anio enable row level security;
alter table public.staff_division_anio force row level security;

drop policy if exists staff_division_anio_select on public.staff_division_anio;
create policy staff_division_anio_select on public.staff_division_anio
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists staff_division_anio_insert on public.staff_division_anio;
create policy staff_division_anio_insert on public.staff_division_anio
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists staff_division_anio_delete on public.staff_division_anio;
create policy staff_division_anio_delete on public.staff_division_anio
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
