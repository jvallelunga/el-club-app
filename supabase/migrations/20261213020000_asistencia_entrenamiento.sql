-- Pase de asistencia de una sesión (#132).
--
-- Una fila por jugador del plantel en esa sesión: presente, ausente o
-- justificado, con nota opcional. Sin fila, el jugador está sin cargar.
-- No hay estado lesionado y no se anota al staff. Una sesión suspendida
-- no acepta marcas nuevas ni cambios. Salir del plantel no borra la marca:
-- la sesión sigue teniendo asistencia y el esquema no la pisa.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'sesion_entrenamiento_id_club_key'
      and conrelid = 'public.sesion_entrenamiento'::regclass
  ) then
    alter table public.sesion_entrenamiento
      add constraint sesion_entrenamiento_id_club_key unique (id, club_id);
  end if;
end;
$$;

create table if not exists public.asistencia_entrenamiento (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  sesion_id uuid not null,
  socio_id uuid not null,
  estado text not null,
  nota text,
  creado_en timestamptz not null default now(),
  constraint asistencia_entrenamiento_sesion_club_fkey
    foreign key (sesion_id, club_id)
    references public.sesion_entrenamiento (id, club_id)
    on delete cascade,
  constraint asistencia_entrenamiento_socio_club_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade,
  constraint asistencia_entrenamiento_sesion_socio_key unique (sesion_id, socio_id),
  constraint asistencia_entrenamiento_estado_check
    check (estado in ('presente', 'ausente', 'justificado')),
  constraint asistencia_entrenamiento_nota_check
    check (nota is null or char_length(btrim(nota)) between 1 and 200)
);

create index if not exists asistencia_entrenamiento_sesion_id_idx
  on public.asistencia_entrenamiento (sesion_id);

create index if not exists asistencia_entrenamiento_club_id_idx
  on public.asistencia_entrenamiento (club_id);

comment on table public.asistencia_entrenamiento is
  'Marca de asistencia de un jugador del plantel en una sesión. Sin fila, está sin cargar.';
comment on column public.asistencia_entrenamiento.estado is
  'presente, ausente o justificado. No existe lesionado.';
comment on column public.asistencia_entrenamiento.nota is
  'Opcional. Por ejemplo avisó por examen, o hizo diferenciado.';

-- El jugador tiene que estar en el plantel de esa división-año, y la sesión
-- no puede estar suspendida. Borrar la marca no mira la suspensión: la
-- cascada al borrar la sesión tiene que poder llevarse las filas.
create or replace function interno.asistencia_entrenamiento_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_suspendida boolean;
  v_division_anio uuid;
begin
  select s.suspendida, s.division_anio_id
    into v_suspendida, v_division_anio
  from public.sesion_entrenamiento s
  where s.id = new.sesion_id
    and s.club_id = new.club_id;

  if v_division_anio is null then
    raise exception 'La sesión no es de este club'
      using errcode = 'P0001';
  end if;

  if v_suspendida then
    raise exception 'No se pasa asistencia de una sesión suspendida'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.plantel_jugador p
    where p.division_anio_id = v_division_anio
      and p.club_id = new.club_id
      and p.socio_id = new.socio_id
  ) then
    raise exception 'La asistencia es solo de jugadores del plantel'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

comment on function interno.asistencia_entrenamiento_valida() is
  'Exige un jugador del plantel y una sesión que no esté suspendida.';

revoke all on function interno.asistencia_entrenamiento_valida()
  from public, anon, authenticated;

drop trigger if exists asistencia_entrenamiento_valida on public.asistencia_entrenamiento;
create trigger asistencia_entrenamiento_valida
  before insert or update of sesion_id, club_id, socio_id, estado, nota
  on public.asistencia_entrenamiento
  for each row
  execute function interno.asistencia_entrenamiento_valida();

-- ---------------------------------------------------------------------------
-- Grants y RLS. Lee y escribe el Admin del club o el Super Admin.
-- ---------------------------------------------------------------------------

revoke all on table public.asistencia_entrenamiento from public, anon, authenticated;
grant select, insert, update, delete on table public.asistencia_entrenamiento to authenticated;
grant select, insert, update, delete on table public.asistencia_entrenamiento to service_role;

alter table public.asistencia_entrenamiento enable row level security;
alter table public.asistencia_entrenamiento force row level security;

drop policy if exists asistencia_entrenamiento_select on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_select on public.asistencia_entrenamiento
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists asistencia_entrenamiento_insert on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_insert on public.asistencia_entrenamiento
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists asistencia_entrenamiento_update on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_update on public.asistencia_entrenamiento
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists asistencia_entrenamiento_delete on public.asistencia_entrenamiento;
create policy asistencia_entrenamiento_delete on public.asistencia_entrenamiento
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
