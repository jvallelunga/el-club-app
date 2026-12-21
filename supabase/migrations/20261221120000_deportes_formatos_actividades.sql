-- Deportes, formatos y actividades (#219).
--
-- El deporte del catálogo queda sin condición: tiene tipo de cancha y
-- formatos (el formato puede tener otro tipo de cancha). El Super Admin
-- habilita y quita los deportes de cada club. El club arma actividades
-- (nombre, condición, formato opcional) y toda división pertenece a una.
--
-- Al aplicar: cada club_deporte recibe una actividad con el nombre del
-- deporte y la condición que el club le había sumado. Las divisiones pasan
-- a esa actividad. La condición del catálogo se descarta.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Deporte: tipo de cancha; se saca la condición.
-- ---------------------------------------------------------------------------

alter table public.deporte
  add column if not exists tipo_cancha text;

alter table public.deporte drop constraint if exists deporte_tipo_cancha_check;
alter table public.deporte add constraint deporte_tipo_cancha_check
  check (
    tipo_cancha is null
    or (tipo_cancha = btrim(tipo_cancha) and char_length(tipo_cancha) between 1 and 60)
  );

comment on column public.deporte.tipo_cancha is
  'Tipo de cancha del deporte, o null si el Super Admin no lo cargó.';

-- ---------------------------------------------------------------------------
-- Formatos del deporte.
-- ---------------------------------------------------------------------------

create table if not exists public.formato_deporte (
  id uuid primary key default gen_random_uuid(),
  deporte_id uuid not null references public.deporte (id),
  nombre text not null,
  tipo_cancha text,
  orden integer not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.formato_deporte drop constraint if exists formato_deporte_nombre_check;
alter table public.formato_deporte add constraint formato_deporte_nombre_check
  check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60);

alter table public.formato_deporte drop constraint if exists formato_deporte_tipo_cancha_check;
alter table public.formato_deporte add constraint formato_deporte_tipo_cancha_check
  check (
    tipo_cancha is null
    or (tipo_cancha = btrim(tipo_cancha) and char_length(tipo_cancha) between 1 and 60)
  );

alter table public.formato_deporte drop constraint if exists formato_deporte_orden_check;
alter table public.formato_deporte add constraint formato_deporte_orden_check
  check (orden >= 1);

create unique index if not exists formato_deporte_nombre_key
  on public.formato_deporte (deporte_id, lower(nombre));

create index if not exists formato_deporte_deporte_orden_idx
  on public.formato_deporte (deporte_id, orden);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'formato_deporte_id_deporte_key'
      and conrelid = 'public.formato_deporte'::regclass
  ) then
    alter table public.formato_deporte
      add constraint formato_deporte_id_deporte_key unique (id, deporte_id);
  end if;
end;
$$;

comment on table public.formato_deporte is
  'Formato de un deporte del catálogo (p. ej. Rugby 15). tipo_cancha null = usa el del deporte.';

-- ---------------------------------------------------------------------------
-- Actividad del club.
-- ---------------------------------------------------------------------------

create table if not exists public.actividad (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  deporte_id uuid not null,
  nombre text not null,
  condicion jsonb not null default '{"conector": "Y", "items": []}'::jsonb,
  formato_id uuid,
  archivado_en timestamptz,
  creado_en timestamptz not null default now(),
  constraint actividad_club_deporte_fkey
    foreign key (club_id, deporte_id)
    references public.club_deporte (club_id, deporte_id)
    on delete cascade,
  constraint actividad_nombre_check
    check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60),
  constraint actividad_condicion_check
    check (interno.es_condicion_valida(condicion))
);

create unique index if not exists actividad_nombre_por_club_deporte_key
  on public.actividad (club_id, deporte_id, lower(nombre));

create index if not exists actividad_club_deporte_idx
  on public.actividad (club_id, deporte_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'actividad_id_club_deporte_key'
      and conrelid = 'public.actividad'::regclass
  ) then
    alter table public.actividad
      add constraint actividad_id_club_deporte_key unique (id, club_id, deporte_id);
  end if;
end;
$$;

alter table public.actividad drop constraint if exists actividad_formato_fkey;
alter table public.actividad
  add constraint actividad_formato_fkey
  foreign key (formato_id, deporte_id)
  references public.formato_deporte (id, deporte_id);

comment on table public.actividad is
  'Actividad de un deporte habilitado en el club: nombre, condición y formato opcional. Las divisiones cuelgan de ella.';
comment on column public.actividad.archivado_en is
  'Cuándo se archivó. Null = activa. Con plantel no se borra.';

-- ---------------------------------------------------------------------------
-- División: pertenece a una actividad.
-- ---------------------------------------------------------------------------

alter table public.division
  add column if not exists actividad_id uuid;

-- ---------------------------------------------------------------------------
-- Backfill (solo si todavía está la condición del club o hay divisiones
-- sin actividad).
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'club_deporte'
      and column_name = 'condicion'
  ) then
    insert into public.actividad (club_id, deporte_id, nombre, condicion)
    select cd.club_id, cd.deporte_id, d.nombre, cd.condicion
    from public.club_deporte cd
    join public.deporte d on d.id = cd.deporte_id
    where not exists (
      select 1
      from public.actividad a
      where a.club_id = cd.club_id
        and a.deporte_id = cd.deporte_id
        and lower(a.nombre) = lower(d.nombre)
    );
  else
    insert into public.actividad (club_id, deporte_id, nombre, condicion)
    select cd.club_id, cd.deporte_id, d.nombre, '{"conector": "Y", "items": []}'::jsonb
    from public.club_deporte cd
    join public.deporte d on d.id = cd.deporte_id
    where exists (
      select 1 from public.division dv
      where dv.club_id = cd.club_id
        and dv.deporte_id = cd.deporte_id
        and dv.actividad_id is null
    )
    and not exists (
      select 1
      from public.actividad a
      where a.club_id = cd.club_id
        and a.deporte_id = cd.deporte_id
    );
  end if;
end;
$$;

update public.division dv
set actividad_id = a.id
from public.actividad a
join public.deporte d on d.id = a.deporte_id
where dv.actividad_id is null
  and a.club_id = dv.club_id
  and a.deporte_id = dv.deporte_id
  and lower(a.nombre) = lower(d.nombre);

update public.division dv
set actividad_id = a.id
from public.actividad a
where dv.actividad_id is null
  and a.club_id = dv.club_id
  and a.deporte_id = dv.deporte_id
  and a.id = (
    select a2.id
    from public.actividad a2
    where a2.club_id = dv.club_id
      and a2.deporte_id = dv.deporte_id
    order by a2.creado_en, a2.id
    limit 1
  );

do $$
begin
  if exists (
    select 1 from public.division where actividad_id is null
  ) then
    raise exception 'Quedaron divisiones sin actividad';
  end if;
end;
$$;

alter table public.division alter column actividad_id set not null;

alter table public.division drop constraint if exists division_actividad_fkey;
alter table public.division
  add constraint division_actividad_fkey
  foreign key (actividad_id, club_id, deporte_id)
  references public.actividad (id, club_id, deporte_id)
  on delete cascade;

drop index if exists public.division_nombre_por_club_deporte_key;
create unique index if not exists division_nombre_por_actividad_key
  on public.division (actividad_id, lower(nombre));

create index if not exists division_actividad_orden_idx
  on public.division (actividad_id, orden);

comment on column public.division.actividad_id is
  'Actividad a la que pertenece la división. Toda división tiene una.';

-- Si un insert viejo no trae actividad, se usa o se crea la del nombre del deporte.
create or replace function interno.division_completa_actividad()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_nombre text;
begin
  if new.actividad_id is not null then
    return new;
  end if;

  select d.nombre into v_nombre from public.deporte d where d.id = new.deporte_id;

  select a.id into new.actividad_id
  from public.actividad a
  where a.club_id = new.club_id
    and a.deporte_id = new.deporte_id
    and a.archivado_en is null
  order by (lower(a.nombre) = lower(coalesce(v_nombre, ''))) desc, a.creado_en, a.id
  limit 1;

  if new.actividad_id is null then
    insert into public.actividad (club_id, deporte_id, nombre)
    values (new.club_id, new.deporte_id, coalesce(v_nombre, 'Actividad'))
    returning id into new.actividad_id;
  end if;

  return new;
end;
$$;

drop trigger if exists division_completa_actividad on public.division;
create trigger division_completa_actividad
  before insert on public.division
  for each row
  execute function interno.division_completa_actividad();

-- Al archivar una actividad se archivan sus divisiones.
create or replace function interno.actividad_arrastra_archivo()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.archivado_en is not null and old.archivado_en is null then
    update public.division
    set archivado_en = new.archivado_en
    where actividad_id = new.id
      and archivado_en is null;
  end if;
  return new;
end;
$$;

drop trigger if exists actividad_arrastra_archivo on public.actividad;
create trigger actividad_arrastra_archivo
  after update of archivado_en on public.actividad
  for each row
  execute function interno.actividad_arrastra_archivo();

-- ---------------------------------------------------------------------------
-- Sacar condiciones viejas.
-- ---------------------------------------------------------------------------

alter table public.deporte drop constraint if exists deporte_condicion_check;
alter table public.deporte drop column if exists condicion;

alter table public.club_deporte drop constraint if exists club_deporte_condicion_check;
alter table public.club_deporte drop column if exists condicion;

comment on table public.club_deporte is
  'Los deportes que el Super Admin habilitó en cada club. Quitar uno borra la fila si nunca tuvo plantel; si ya tuvo, se archiva.';

-- ---------------------------------------------------------------------------
-- Grants y RLS: formatos.
-- ---------------------------------------------------------------------------

revoke all on table public.formato_deporte from public, anon, authenticated;
grant select, insert, update, delete on table public.formato_deporte to authenticated;
grant select, insert, update, delete on table public.formato_deporte to service_role;

alter table public.formato_deporte enable row level security;
alter table public.formato_deporte force row level security;

drop policy if exists formato_deporte_select on public.formato_deporte;
create policy formato_deporte_select on public.formato_deporte
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
    or exists (
      select 1 from public.club c
      where interno.lee_estructura_deportiva_del_club(c.id)
    )
  );

drop policy if exists formato_deporte_insert on public.formato_deporte;
create policy formato_deporte_insert on public.formato_deporte
  for insert
  to authenticated
  with check (interno.es_super_admin());

drop policy if exists formato_deporte_update on public.formato_deporte;
create policy formato_deporte_update on public.formato_deporte
  for update
  to authenticated
  using (interno.es_super_admin())
  with check (interno.es_super_admin());

drop policy if exists formato_deporte_delete on public.formato_deporte;
create policy formato_deporte_delete on public.formato_deporte
  for delete
  to authenticated
  using (interno.es_super_admin());

-- ---------------------------------------------------------------------------
-- Grants y RLS: actividades. El Admin del club las arma.
-- ---------------------------------------------------------------------------

revoke all on table public.actividad from public, anon, authenticated;
grant select, insert, update, delete on table public.actividad to authenticated;
grant select, insert, update, delete on table public.actividad to service_role;

alter table public.actividad enable row level security;
alter table public.actividad force row level security;

drop policy if exists actividad_select on public.actividad;
create policy actividad_select on public.actividad
  for select
  to authenticated
  using (
    interno.es_admin_club(club_id)
    or interno.lee_estructura_deportiva_del_club(club_id)
  );

drop policy if exists actividad_insert on public.actividad;
create policy actividad_insert on public.actividad
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists actividad_update on public.actividad;
create policy actividad_update on public.actividad
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists actividad_delete on public.actividad;
create policy actividad_delete on public.actividad
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

-- ---------------------------------------------------------------------------
-- club_deporte: habilita y quita solo el Super Admin.
-- ---------------------------------------------------------------------------

revoke all on table public.club_deporte from public, anon, authenticated;
grant select, insert, delete on table public.club_deporte to authenticated;
grant update (archivado_en) on table public.club_deporte to authenticated;
grant select, insert, update, delete on table public.club_deporte to service_role;

drop policy if exists club_deporte_insert on public.club_deporte;
create policy club_deporte_insert on public.club_deporte
  for insert
  to authenticated
  with check (interno.es_super_admin() and interno.es_deporte_activo(deporte_id));

drop policy if exists club_deporte_delete on public.club_deporte;
create policy club_deporte_delete on public.club_deporte
  for delete
  to authenticated
  using (interno.es_super_admin());

drop policy if exists club_deporte_update on public.club_deporte;
create policy club_deporte_update on public.club_deporte
  for update
  to authenticated
  using (interno.es_super_admin())
  with check (interno.es_super_admin());

-- El plantel del deporte en un partido marca conflicto con actividad + división.
create or replace function public.jugadores_del_deporte_para_partido(
  p_partido_id uuid,
  p_invitacion_id uuid
)
returns table (
  persona_id uuid,
  nombre text,
  apellido text,
  nacimiento date,
  sexo text,
  division_anio_ids uuid[],
  division_nombres text[],
  en_conflicto boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_partido public.partido_torneo%rowtype;
  v_inv public.invitacion_torneo%rowtype;
  v_torneo public.torneo%rowtype;
begin
  if auth.uid() is null then
    return;
  end if;
  select * into v_partido from public.partido_torneo where id = p_partido_id;
  if not found then
    return;
  end if;
  select * into v_inv from public.invitacion_torneo where id = p_invitacion_id;
  if not found or v_inv.torneo_id <> v_partido.torneo_id or v_inv.division_anio_id is null then
    return;
  end if;
  if p_invitacion_id <> v_partido.local_id and p_invitacion_id <> v_partido.visitante_id then
    return;
  end if;
  if not (
    interno.club_ve_torneos(v_inv.club_id)
    or interno.dt_ve_invitacion_del_club(v_partido.torneo_id, v_inv.club_id)
  ) then
    return;
  end if;
  select * into v_torneo from public.torneo where id = v_partido.torneo_id;

  return query
    select
      pe.id,
      pe.nombre,
      pe.apellido,
      pe.nacimiento,
      pe.sexo,
      array_agg(da.id order by d.nombre),
      array_agg(d.nombre order by d.nombre),
      bool_or(
        not (
          interno.cumple_condicion(a.condicion, pe.sexo, pe.nacimiento, v_torneo.anio)
          and interno.cumple_condicion(d.condicion, pe.sexo, pe.nacimiento, v_torneo.anio)
        )
      )
    from public.plantel_jugador pj
    join public.division_anio da on da.id = pj.division_anio_id
    join public.division d on d.id = da.division_id
    join public.actividad a on a.id = d.actividad_id
    join public.persona pe on pe.id = pj.persona_id
    where pj.club_id = v_inv.club_id
      and da.deporte_id = v_torneo.deporte_id
      and da.anio = v_torneo.anio
    group by pe.id, pe.nombre, pe.apellido, pe.nacimiento, pe.sexo
    order by pe.apellido, pe.nombre;
end;
$$;
