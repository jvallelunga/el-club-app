-- Rutinas para ratos libres por posición de juego o varias (#186, parte de #90).
--
-- Reusa `rutina_ratos_libres` y el mismo cuerpo (objetivos y filas) que el
-- grupo. `tipo` distingue grupo (#185) de posiciones. Las posiciones y las
-- divisiones se eligen en el momento: no hay grupos de posiciones.
-- `rutina_ratos_libres_division`: divisiones-año alcanzadas, del mismo deporte.
-- `rutina_ratos_libres_posicion`: posiciones de juego elegidas.
-- `rutina_ratos_libres_alcanzado`: jugadores del plantel actual a los que llega.
-- `rutina_ratos_libres_jugador_posicion`: a qué posiciones suyas corresponde.
-- No lleva fecha ni sesión. No marca un principal.
--
-- Permisos: los mismos del plan, entrenamientos.ver_plan y
-- entrenamientos.gestionar_plan, en cada división-año alcanzada o a nivel club.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

alter table public.rutina_ratos_libres
  add column if not exists tipo text not null default 'grupo';

alter table public.rutina_ratos_libres drop constraint if exists rutina_ratos_libres_tipo_check;
alter table public.rutina_ratos_libres
  add constraint rutina_ratos_libres_tipo_check
  check (tipo in ('grupo', 'posiciones'));

comment on table public.rutina_ratos_libres is
  'Rutina para ratos libres. Sin fecha y sin sesión. tipo grupo: jugadores elegidos. tipo posiciones: posiciones de juego elegidas.';

comment on column public.rutina_ratos_libres.tipo is
  'grupo: rutina de jugadores elegidos en el momento. posiciones: rutina por posición de juego o varias.';

create table if not exists public.rutina_ratos_libres_division (
  rutina_id uuid not null,
  club_id uuid not null,
  division_anio_id uuid not null,
  primary key (rutina_id, division_anio_id),
  constraint rutina_ratos_libres_division_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_division_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade
);

create index if not exists rutina_ratos_libres_division_anio_idx
  on public.rutina_ratos_libres_division (club_id, division_anio_id);

comment on table public.rutina_ratos_libres_division is
  'División-año alcanzada por una rutina por posición de juego. Todas son del mismo deporte.';

create table if not exists public.rutina_ratos_libres_posicion (
  rutina_id uuid not null,
  club_id uuid not null,
  posicion_id uuid not null references public.posicion_de_juego (id),
  primary key (rutina_id, posicion_id),
  constraint rutina_ratos_libres_posicion_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade
);

comment on table public.rutina_ratos_libres_posicion is
  'Posición de juego elegida al armar la rutina. Una o varias, de el deporte de las divisiones.';

create table if not exists public.rutina_ratos_libres_alcanzado (
  rutina_id uuid not null,
  persona_id uuid not null,
  club_id uuid not null,
  division_anio_id uuid not null,
  primary key (rutina_id, persona_id, division_anio_id),
  constraint rutina_ratos_libres_alcanzado_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_alcanzado_persona_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_alcanzado_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade
);

create index if not exists rutina_ratos_libres_alcanzado_persona_idx
  on public.rutina_ratos_libres_alcanzado (club_id, persona_id);

comment on table public.rutina_ratos_libres_alcanzado is
  'Jugador del plantel actual al que llega la rutina por posición de juego, con la división-año de ese plantel.';

create table if not exists public.rutina_ratos_libres_jugador_posicion (
  rutina_id uuid not null,
  persona_id uuid not null,
  club_id uuid not null,
  posicion_id uuid not null references public.posicion_de_juego (id),
  primary key (rutina_id, persona_id, posicion_id),
  constraint rutina_ratos_libres_jugador_posicion_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_jugador_posicion_persona_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade
);

comment on table public.rutina_ratos_libres_jugador_posicion is
  'Posiciones de juego de ese jugador a las que corresponde la rutina. Lista plana: no hay principal.';

create or replace function interno.rutina_ratos_libres_tipo_inmutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.tipo <> old.tipo then
    raise exception 'La rutina no cambia de tipo'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_tipo_inmutable() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_tipo_inmutable on public.rutina_ratos_libres;
create trigger rutina_ratos_libres_tipo_inmutable
  before update of tipo on public.rutina_ratos_libres
  for each row
  execute function interno.rutina_ratos_libres_tipo_inmutable();

create or replace function interno.rutina_ratos_libres_division_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_tipo text;
  v_anio integer;
  v_deporte uuid;
  v_archivada timestamptz;
  v_otro uuid;
begin
  select tipo into v_tipo
  from public.rutina_ratos_libres
  where id = new.rutina_id and club_id = new.club_id;
  if v_tipo is distinct from 'posiciones' then
    raise exception 'Las divisiones se eligen en una rutina por posición de juego'
      using errcode = 'P0001';
  end if;

  select da.anio, da.deporte_id, d.archivado_en
    into v_anio, v_deporte, v_archivada
  from public.division_anio da
  join public.division d on d.id = da.division_id
  where da.id = new.division_anio_id and da.club_id = new.club_id;
  if v_anio is null then
    raise exception 'La división tiene que ser del año en curso'
      using errcode = 'P0001';
  end if;
  if v_anio <> extract(year from current_date) then
    raise exception 'Las divisiones se eligen del año en curso'
      using errcode = 'P0001';
  end if;
  if v_archivada is not null then
    raise exception 'La división no puede estar archivada'
      using errcode = 'P0001';
  end if;

  select da.deporte_id into v_otro
  from public.rutina_ratos_libres_division rd
  join public.division_anio da on da.id = rd.division_anio_id
  where rd.rutina_id = new.rutina_id
    and rd.division_anio_id <> new.division_anio_id
  limit 1;
  if v_otro is not null and v_otro <> v_deporte then
    raise exception 'Las divisiones de la rutina tienen que ser del mismo deporte'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_division_valida() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_division_valida on public.rutina_ratos_libres_division;
create trigger rutina_ratos_libres_division_valida
  before insert or update on public.rutina_ratos_libres_division
  for each row
  execute function interno.rutina_ratos_libres_division_valida();

create or replace function interno.rutina_ratos_libres_posicion_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_tipo text;
  v_deporte uuid;
  v_deporte_division uuid;
begin
  select tipo into v_tipo
  from public.rutina_ratos_libres
  where id = new.rutina_id and club_id = new.club_id;
  if v_tipo is distinct from 'posiciones' then
    raise exception 'Las posiciones se eligen en una rutina por posición de juego'
      using errcode = 'P0001';
  end if;

  select deporte_id into v_deporte
  from public.posicion_de_juego
  where id = new.posicion_id;
  if v_deporte is null then
    raise exception 'Esa posición de juego no es de este deporte'
      using errcode = 'P0001';
  end if;

  select da.deporte_id into v_deporte_division
  from public.rutina_ratos_libres_division rd
  join public.division_anio da on da.id = rd.division_anio_id
  where rd.rutina_id = new.rutina_id
  limit 1;
  if v_deporte_division is not null and v_deporte_division <> v_deporte then
    raise exception 'Esa posición de juego no es de este deporte'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_posicion_valida() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_posicion_valida on public.rutina_ratos_libres_posicion;
create trigger rutina_ratos_libres_posicion_valida
  before insert or update on public.rutina_ratos_libres_posicion
  for each row
  execute function interno.rutina_ratos_libres_posicion_valida();

create or replace function interno.rutina_ratos_libres_alcanzado_valido()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_tipo text;
  v_anio integer;
  v_deporte uuid;
begin
  select tipo into v_tipo
  from public.rutina_ratos_libres
  where id = new.rutina_id and club_id = new.club_id;
  if v_tipo is distinct from 'posiciones' then
    raise exception 'El alcance por posición es de una rutina por posición de juego'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.rutina_ratos_libres_division rd
    where rd.rutina_id = new.rutina_id
      and rd.division_anio_id = new.division_anio_id
  ) then
    raise exception 'El jugador tiene que estar en una división elegida'
      using errcode = 'P0001';
  end if;

  select anio, deporte_id into v_anio, v_deporte
  from public.division_anio
  where id = new.division_anio_id and club_id = new.club_id;
  if v_anio is null or v_anio <> extract(year from current_date) then
    raise exception 'Los jugadores se eligen del plantel del año en curso'
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1
    from public.plantel_jugador p
    where p.club_id = new.club_id
      and p.persona_id = new.persona_id
      and p.division_anio_id = new.division_anio_id
  ) then
    raise exception 'El jugador tiene que estar en el plantel de esa división-año'
      using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from public.exclusion_jugador e
    where e.club_id = new.club_id
      and e.persona_id = new.persona_id
      and e.division_anio_id = new.division_anio_id
      and e.reincorporado_en is null
  ) then
    raise exception 'El jugador tiene que estar en el plantel de esa división-año'
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1
    from public.posicion_de_juego_persona p
    join public.rutina_ratos_libres_posicion rp
      on rp.posicion_id = p.posicion_id
    where p.club_id = new.club_id
      and p.persona_id = new.persona_id
      and p.deporte_id = v_deporte
      and rp.rutina_id = new.rutina_id
  ) then
    raise exception 'El jugador tiene que tener esa posición de juego en su lista'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_alcanzado_valido() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_alcanzado_valido on public.rutina_ratos_libres_alcanzado;
create trigger rutina_ratos_libres_alcanzado_valido
  before insert or update on public.rutina_ratos_libres_alcanzado
  for each row
  execute function interno.rutina_ratos_libres_alcanzado_valido();

create or replace function interno.rutina_ratos_libres_jugador_posicion_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (
    select 1 from public.rutina_ratos_libres_posicion rp
    where rp.rutina_id = new.rutina_id and rp.posicion_id = new.posicion_id
  ) then
    raise exception 'Esa posición de juego no fue elegida en la rutina'
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.rutina_ratos_libres_alcanzado a
    where a.rutina_id = new.rutina_id and a.persona_id = new.persona_id
  ) then
    raise exception 'Esa posición de juego corresponde a un jugador alcanzado'
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.posicion_de_juego_persona p
    where p.club_id = new.club_id
      and p.persona_id = new.persona_id
      and p.posicion_id = new.posicion_id
  ) then
    raise exception 'Esa posición de juego tiene que estar en la lista del jugador'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_jugador_posicion_valida() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_jugador_posicion_valida
  on public.rutina_ratos_libres_jugador_posicion;
create trigger rutina_ratos_libres_jugador_posicion_valida
  before insert or update on public.rutina_ratos_libres_jugador_posicion
  for each row
  execute function interno.rutina_ratos_libres_jugador_posicion_valida();

create or replace function interno.puede_acceder_rutina(p_rutina_id uuid, p_codigo text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case
    when exists (
      select 1 from public.rutina_ratos_libres r
      where r.id = p_rutina_id and r.tipo = 'posiciones'
    ) then
      exists (
        select 1 from public.rutina_ratos_libres_division d
        where d.rutina_id = p_rutina_id
      )
      and not exists (
        select 1
        from public.rutina_ratos_libres_division d
        join public.rutina_ratos_libres r on r.id = d.rutina_id
        where d.rutina_id = p_rutina_id
          and not interno.tiene_permiso(r.club_id, p_codigo, d.division_anio_id)
      )
    else
      exists (
        select 1 from public.rutina_ratos_libres_jugador v where v.rutina_id = p_rutina_id
      )
      and not exists (
        select 1
        from public.rutina_ratos_libres_jugador v
        join public.rutina_ratos_libres r on r.id = v.rutina_id
        where v.rutina_id = p_rutina_id
          and not interno.tiene_permiso(r.club_id, p_codigo, v.division_anio_id)
      )
  end;
$$;

revoke all on function interno.puede_acceder_rutina(uuid, text) from public, anon;
grant execute on function interno.puede_acceder_rutina(uuid, text) to authenticated, service_role;

revoke all on table public.rutina_ratos_libres_division from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_division to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_division to service_role;

revoke all on table public.rutina_ratos_libres_posicion from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_posicion to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_posicion to service_role;

revoke all on table public.rutina_ratos_libres_alcanzado from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_alcanzado to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_alcanzado to service_role;

revoke all on table public.rutina_ratos_libres_jugador_posicion from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_jugador_posicion to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_jugador_posicion to service_role;

alter table public.rutina_ratos_libres_division enable row level security;
alter table public.rutina_ratos_libres_division force row level security;
alter table public.rutina_ratos_libres_posicion enable row level security;
alter table public.rutina_ratos_libres_posicion force row level security;
alter table public.rutina_ratos_libres_alcanzado enable row level security;
alter table public.rutina_ratos_libres_alcanzado force row level security;
alter table public.rutina_ratos_libres_jugador_posicion enable row level security;
alter table public.rutina_ratos_libres_jugador_posicion force row level security;

drop policy if exists rutina_ratos_libres_select on public.rutina_ratos_libres;
create policy rutina_ratos_libres_select on public.rutina_ratos_libres
  for select
  to authenticated
  using (
    interno.puede_acceder_rutina(id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_rutina(id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.rutina_ratos_libres_jugador v
        where v.rutina_id = rutina_ratos_libres.id
      )
      and not exists (
        select 1 from public.rutina_ratos_libres_division d
        where d.rutina_id = rutina_ratos_libres.id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists rutina_ratos_libres_delete on public.rutina_ratos_libres;
create policy rutina_ratos_libres_delete on public.rutina_ratos_libres
  for delete
  to authenticated
  using (
    interno.puede_acceder_rutina(id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.rutina_ratos_libres_jugador v
        where v.rutina_id = rutina_ratos_libres.id
      )
      and not exists (
        select 1 from public.rutina_ratos_libres_division d
        where d.rutina_id = rutina_ratos_libres.id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists rutina_ratos_libres_division_select on public.rutina_ratos_libres_division;
create policy rutina_ratos_libres_division_select on public.rutina_ratos_libres_division
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver_plan', division_anio_id)
    or interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists rutina_ratos_libres_division_insert on public.rutina_ratos_libres_division;
create policy rutina_ratos_libres_division_insert on public.rutina_ratos_libres_division
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists rutina_ratos_libres_posicion_select on public.rutina_ratos_libres_posicion;
create policy rutina_ratos_libres_posicion_select on public.rutina_ratos_libres_posicion
  for select
  to authenticated
  using (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_posicion_insert on public.rutina_ratos_libres_posicion;
create policy rutina_ratos_libres_posicion_insert on public.rutina_ratos_libres_posicion
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_alcanzado_select on public.rutina_ratos_libres_alcanzado;
create policy rutina_ratos_libres_alcanzado_select on public.rutina_ratos_libres_alcanzado
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver_plan', division_anio_id)
    or interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists rutina_ratos_libres_alcanzado_insert on public.rutina_ratos_libres_alcanzado;
create policy rutina_ratos_libres_alcanzado_insert on public.rutina_ratos_libres_alcanzado
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists rutina_ratos_libres_jugador_posicion_select
  on public.rutina_ratos_libres_jugador_posicion;
create policy rutina_ratos_libres_jugador_posicion_select
  on public.rutina_ratos_libres_jugador_posicion
  for select
  to authenticated
  using (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_jugador_posicion_insert
  on public.rutina_ratos_libres_jugador_posicion;
create policy rutina_ratos_libres_jugador_posicion_insert
  on public.rutina_ratos_libres_jugador_posicion
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );
