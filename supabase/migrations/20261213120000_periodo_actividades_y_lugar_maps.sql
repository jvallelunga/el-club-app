-- #136: inicio/fin de actividades en la división-año; lugar externo con Maps.
--
-- El período deja de vivir en el esquema semanal: pasa a division_anio
-- (opcional; sin configurar vale 1/1–31/12). Los esquemas existentes aportan
-- min(inicio) y max(fin) a su división-año. El lugar externo suma un link
-- opcional de Google Maps (nombre sigue en lugar_externo).
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- 1. Período en la división-año
-- ---------------------------------------------------------------------------

alter table public.division_anio
  add column if not exists inicio_actividades date,
  add column if not exists fin_actividades date;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'division_anio_periodo_check'
      and conrelid = 'public.division_anio'::regclass
  ) then
    alter table public.division_anio
      add constraint division_anio_periodo_check check (
        (
          inicio_actividades is null
          and fin_actividades is null
        )
        or (
          inicio_actividades is not null
          and fin_actividades is not null
          and inicio_actividades <= fin_actividades
          and extract(year from inicio_actividades)::integer = anio
          and extract(year from fin_actividades)::integer = anio
        )
      );
  end if;
end $$;

comment on column public.division_anio.inicio_actividades is
  'Inicio propio de actividades. Null con fin_actividades null = año calendario completo.';
comment on column public.division_anio.fin_actividades is
  'Fin propio de actividades. Null con inicio_actividades null = año calendario completo.';

-- Datos: min/max de los esquemas de cada división-año.
-- Solo si las columnas viejas todavía existen (reaplicar la migración no falla).
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'esquema_semanal'
      and column_name = 'inicio'
  ) then
    update public.division_anio da
    set
      inicio_actividades = x.inicio,
      fin_actividades = x.fin
    from (
      select
        division_anio_id,
        min(inicio) as inicio,
        max(fin) as fin
      from public.esquema_semanal
      group by division_anio_id
    ) x
    where da.id = x.division_anio_id
      and da.inicio_actividades is null
      and da.fin_actividades is null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Maps URL en esquema y sesión
-- ---------------------------------------------------------------------------

alter table public.esquema_semanal
  add column if not exists lugar_externo_maps_url text;

alter table public.sesion_entrenamiento
  add column if not exists lugar_externo_maps_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'esquema_semanal_maps_url_check'
      and conrelid = 'public.esquema_semanal'::regclass
  ) then
    alter table public.esquema_semanal
      add constraint esquema_semanal_maps_url_check check (
        lugar_externo_maps_url is null
        or (
          lugar_externo is not null
          and char_length(lugar_externo_maps_url) <= 500
        )
      );
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'sesion_entrenamiento_maps_url_check'
      and conrelid = 'public.sesion_entrenamiento'::regclass
  ) then
    alter table public.sesion_entrenamiento
      add constraint sesion_entrenamiento_maps_url_check check (
        lugar_externo_maps_url is null
        or (
          lugar_externo is not null
          and char_length(lugar_externo_maps_url) <= 500
        )
      );
  end if;
end $$;

comment on column public.esquema_semanal.lugar_externo_maps_url is
  'Link opcional de Google Maps del lugar externo. Solo con lugar_externo.';
comment on column public.sesion_entrenamiento.lugar_externo_maps_url is
  'Link opcional de Google Maps del lugar externo. Solo con lugar_externo.';

-- ---------------------------------------------------------------------------
-- 3. Quitar fechas del esquema semanal
-- ---------------------------------------------------------------------------

drop trigger if exists esquema_semanal_valido on public.esquema_semanal;

alter table public.esquema_semanal
  drop constraint if exists esquema_semanal_fechas_check;

alter table public.esquema_semanal
  drop column if exists inicio,
  drop column if exists fin;

create or replace function interno.esquema_semanal_valido()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (
    select 1
    from public.division_anio
    where id = new.division_anio_id
      and club_id = new.club_id
  ) then
    raise exception 'El esquema tiene que colgar de una división-año'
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
  return new;
end;
$$;

comment on function interno.esquema_semanal_valido() is
  'Exige que el esquema cuelgue de una división-año del club y, si hay instalación, que sea de una sede de ese club.';

create trigger esquema_semanal_valido
  before insert or update of division_anio_id, club_id, instalacion_id
  on public.esquema_semanal
  for each row
  execute function interno.esquema_semanal_valido();

comment on table public.esquema_semanal is
  'Bloque recurrente de una división-año: días, horario y lugar. El período es de la división-año.';
comment on table public.division_anio is
  'Instancia de una división en un año calendario. Nace vacía al elegir el año. Tiene un inicio y fin de actividades opcional; sin configurar, vale el año completo.';

-- El período se edita con UPDATE. Hasta #136 solo había select/insert/delete.
grant update on table public.division_anio to authenticated;

drop policy if exists division_anio_update on public.division_anio;
create policy division_anio_update on public.division_anio
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));
