-- Historial del socio y archivo (#126).
--
-- El historial es un evento fechado: alta al plantel, exclusión (con motivo),
-- reincorporación, alta y baja de puesto. Quitar del plantel no es un evento:
-- la app borra el rastro de esa participación. «En conflicto» no se guarda.
--
-- Un deporte del club o una división que ya tuvo plantel no se borra: se
-- archiva (archivado_en) y deja de usarse para armar el año en curso. El
-- historial queda. La FK del historial a la división-año es RESTRICT: borrar
-- la división no se lleva el historial. Sin jugadores, staff ni eventos, el
-- borrado de siempre sigue valiendo.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

alter table public.club_deporte
  add column if not exists archivado_en timestamptz;

comment on column public.club_deporte.archivado_en is
  'Cuándo se archivó el deporte del club. Null = activo para armar el año en curso. Con plantel no se borra la fila.';

alter table public.division
  add column if not exists archivado_en timestamptz;

comment on column public.division.archivado_en is
  'Cuándo se archivó la división. Null = activa. Con plantel no se borra: los años pasados quedan en solo lectura.';

-- El update del vínculo era solo la condición. Archivar escribe esta columna.
grant update (archivado_en) on table public.club_deporte to authenticated;

create table if not exists public.historial_socio (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  socio_id uuid not null,
  division_anio_id uuid not null,
  tipo text not null,
  nombre_deporte text not null,
  nombre_division text not null,
  anio integer not null,
  puesto text,
  motivo text,
  ocurrido_en timestamptz not null default now(),
  constraint historial_socio_tipo_check
    check (tipo in (
      'alta_plantel',
      'exclusion',
      'reincorporacion',
      'alta_puesto',
      'baja_puesto'
    )),
  constraint historial_socio_anio_check
    check (anio between 1900 and 2100),
  constraint historial_socio_puesto_check
    check (puesto is null or puesto in (
      'entrenador',
      'manager',
      'director_tecnico',
      'preparador_fisico'
    )),
  constraint historial_socio_forma_check check (
    (
      tipo in ('alta_plantel', 'reincorporacion')
      and puesto is null
      and motivo is null
    )
    or (
      tipo = 'exclusion'
      and puesto is null
      and motivo is not null
      and char_length(btrim(motivo)) > 0
      and char_length(motivo) <= 280
    )
    or (
      tipo in ('alta_puesto', 'baja_puesto')
      and puesto is not null
      and motivo is null
    )
  ),
  constraint historial_socio_nombres_check check (
    char_length(btrim(nombre_deporte)) > 0
    and char_length(btrim(nombre_division)) > 0
  ),
  constraint historial_socio_division_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete restrict,
  constraint historial_socio_socio_fkey
    foreign key (socio_id, club_id)
    references public.socio (id, club_id)
    on delete cascade
);

create index if not exists historial_socio_socio_idx
  on public.historial_socio (club_id, socio_id, ocurrido_en);

create index if not exists historial_socio_division_anio_idx
  on public.historial_socio (division_anio_id);

-- Una sola alta por participación. Quitar borra la fila y se puede volver a anotar.
create unique index if not exists historial_socio_una_alta_plantel
  on public.historial_socio (division_anio_id, socio_id)
  where tipo = 'alta_plantel';

comment on table public.historial_socio is
  'Eventos del historial del socio en una división-año. Quitar del plantel borra alta, exclusión y reincorporación. El puesto de staff deja alta y baja. No hay evento de «en conflicto». Borrar la división-año no borra estas filas (RESTRICT).';

revoke all on table public.historial_socio from public, anon, authenticated;
grant select, insert, delete on table public.historial_socio to authenticated;
grant select, insert, update, delete on table public.historial_socio to service_role;

alter table public.historial_socio enable row level security;
alter table public.historial_socio force row level security;

drop policy if exists historial_socio_select on public.historial_socio;
create policy historial_socio_select on public.historial_socio
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists historial_socio_insert on public.historial_socio;
create policy historial_socio_insert on public.historial_socio
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists historial_socio_delete on public.historial_socio;
create policy historial_socio_delete on public.historial_socio
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
