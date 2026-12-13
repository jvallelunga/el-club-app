-- Sesiones del calendario de una división-año (#131).
--
-- Cada fila es un entrenamiento en una fecha: generado por un esquema
-- semanal o agregado como extra. Reprogramar o suspender no cambia el
-- esquema. Borrar el esquema no borra sesiones (ON DELETE SET NULL): la app
-- saca antes las futuras que seguían iguales. Las pasadas, las modificadas,
-- las suspendidas y —cuando exista— las que tengan asistencia quedan.
--
-- #132: todavía no hay tabla de asistencia. El plan de la app ya no pisa
-- una sesión con asistencia; este esquema no tiene esa columna.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.sesion_entrenamiento (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  division_anio_id uuid not null,
  esquema_id uuid,
  fecha_esquema date,
  fecha date not null,
  hora_inicio time not null,
  hora_fin time not null,
  instalacion_id uuid,
  nota text,
  lugar_externo text,
  origen text not null,
  suspendida boolean not null default false,
  motivo_suspension text,
  modificada boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint sesion_entrenamiento_anio_club_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint sesion_entrenamiento_esquema_fkey
    foreign key (esquema_id)
    references public.esquema_semanal (id)
    on delete set null,
  constraint sesion_entrenamiento_instalacion_fkey
    foreign key (instalacion_id)
    references public.instalacion (id)
    on delete restrict,
  constraint sesion_entrenamiento_horario_check check (hora_inicio < hora_fin),
  constraint sesion_entrenamiento_origen_check check (
    (
      origen = 'extra'
      and esquema_id is null
      and fecha_esquema is null
    )
    or (
      origen = 'esquema'
      and fecha_esquema is not null
    )
  ),
  constraint sesion_entrenamiento_lugar_xor check (
    (
      instalacion_id is not null
      and lugar_externo is null
    )
    or (
      instalacion_id is null
      and lugar_externo is not null
      and length(btrim(lugar_externo)) > 0
    )
  ),
  constraint sesion_entrenamiento_nota_check check (
    nota is null or (instalacion_id is not null and char_length(nota) <= 120)
  ),
  constraint sesion_entrenamiento_externo_largo_check check (
    lugar_externo is null or char_length(lugar_externo) <= 200
  ),
  constraint sesion_entrenamiento_motivo_check check (
    (
      not suspendida
      and motivo_suspension is null
    )
    or (
      suspendida
      and (
        motivo_suspension is null
        or char_length(btrim(motivo_suspension)) between 1 and 200
      )
    )
  )
);

create index if not exists sesion_entrenamiento_division_anio_id_idx
  on public.sesion_entrenamiento (division_anio_id);

create index if not exists sesion_entrenamiento_club_fecha_idx
  on public.sesion_entrenamiento (club_id, fecha);

create unique index if not exists sesion_entrenamiento_esquema_fecha_idx
  on public.sesion_entrenamiento (esquema_id, fecha_esquema)
  where esquema_id is not null and fecha_esquema is not null;

comment on table public.sesion_entrenamiento is
  'Entrenamiento de una división-año en una fecha. Sale de un esquema o es extra. Borrar el esquema no la borra.';
comment on column public.sesion_entrenamiento.fecha_esquema is
  'Día que el esquema generó. No cambia al reprogramar. Nulo en un extra.';
comment on column public.sesion_entrenamiento.fecha is
  'Día en que se entrena. Igual a fecha_esquema salvo que se haya reprogramado.';
comment on column public.sesion_entrenamiento.origen is
  'esquema o extra.';
comment on column public.sesion_entrenamiento.modificada is
  'True si se reprogramó o se le cambió el lugar. El esquema no la pisa.';
comment on column public.sesion_entrenamiento.motivo_suspension is
  'Opcional, solo si está suspendida. Por ejemplo lluvia o feriado.';

-- La fecha es del año de la división-año. La instalación, si hay, es del club.
create or replace function interno.sesion_entrenamiento_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into v_anio
  from public.division_anio
  where id = new.division_anio_id
    and club_id = new.club_id;
  if v_anio is null then
    raise exception 'La sesión tiene que colgar de una división-año'
      using errcode = 'P0001';
  end if;
  if extract(year from new.fecha)::integer <> v_anio
     or (
       new.fecha_esquema is not null
       and extract(year from new.fecha_esquema)::integer <> v_anio
     ) then
    raise exception 'La fecha tiene que estar dentro del año de la división'
      using errcode = 'P0001';
  end if;
  if new.instalacion_id is not null and not exists (
    select 1
    from public.instalacion i
    join public.sede s on s.id = i.sede_id
    where i.id = new.instalacion_id
      and s.club_id = new.club_id
  ) then
    raise exception 'La instalación no es del club'
      using errcode = 'P0001';
  end if;
  if new.esquema_id is not null and not exists (
    select 1
    from public.esquema_semanal e
    where e.id = new.esquema_id
      and e.club_id = new.club_id
      and e.division_anio_id = new.division_anio_id
  ) then
    raise exception 'El esquema no es de esta división-año'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

comment on function interno.sesion_entrenamiento_valida() is
  'Exige fecha dentro del año, instalación del club y, si hay esquema, que sea de esa división-año.';

revoke all on function interno.sesion_entrenamiento_valida()
  from public, anon, authenticated;

drop trigger if exists sesion_entrenamiento_valida on public.sesion_entrenamiento;
create trigger sesion_entrenamiento_valida
  before insert or update of division_anio_id, club_id, fecha, fecha_esquema, instalacion_id, esquema_id
  on public.sesion_entrenamiento
  for each row
  execute function interno.sesion_entrenamiento_valida();

-- ---------------------------------------------------------------------------
-- Grants y RLS. Lee y escribe el Admin del club o el Super Admin.
-- ---------------------------------------------------------------------------

revoke all on table public.sesion_entrenamiento from public, anon, authenticated;
grant select, insert, update, delete on table public.sesion_entrenamiento to authenticated;
grant select, insert, update, delete on table public.sesion_entrenamiento to service_role;

alter table public.sesion_entrenamiento enable row level security;
alter table public.sesion_entrenamiento force row level security;

drop policy if exists sesion_entrenamiento_select on public.sesion_entrenamiento;
create policy sesion_entrenamiento_select on public.sesion_entrenamiento
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists sesion_entrenamiento_insert on public.sesion_entrenamiento;
create policy sesion_entrenamiento_insert on public.sesion_entrenamiento
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists sesion_entrenamiento_update on public.sesion_entrenamiento;
create policy sesion_entrenamiento_update on public.sesion_entrenamiento
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists sesion_entrenamiento_delete on public.sesion_entrenamiento;
create policy sesion_entrenamiento_delete on public.sesion_entrenamiento
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
