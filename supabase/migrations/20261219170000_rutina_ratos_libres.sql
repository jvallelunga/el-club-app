-- Rutinas para ratos libres por grupo de jugadores (#185, parte de #90).
--
-- `rutina_ratos_libres`: rutina sin fecha y sin vínculo a una sesión.
-- `rutina_ratos_libres_objetivo` / `rutina_ratos_libres_fila`: el mismo cuerpo
-- que el plan del día. El contenido de la base es opcional.
-- `rutina_ratos_libres_jugador`: a qué jugadores se armó. No hay entidad
-- grupo: al armar otra rutina se vuelven a elegir.
--
-- Permisos: los mismos del plan del día, entrenamientos.ver_plan y
-- entrenamientos.gestionar_plan. Ver o armar una rutina exige el permiso
-- en cada división-año de los jugadores elegidos, o a nivel club.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.rutina_ratos_libres (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.club (id) on delete cascade,
  creado_en timestamptz not null default now(),
  constraint rutina_ratos_libres_id_club_key unique (id, club_id)
);

create index if not exists rutina_ratos_libres_club_idx
  on public.rutina_ratos_libres (club_id, creado_en desc);

comment on table public.rutina_ratos_libres is
  'Rutina para ratos libres. Sin fecha y sin sesión. Se arma para un grupo de jugadores elegido en el momento.';

create table if not exists public.rutina_ratos_libres_objetivo (
  id uuid primary key default gen_random_uuid(),
  rutina_id uuid not null,
  club_id uuid not null,
  orden integer not null,
  texto text not null,
  constraint rutina_ratos_libres_objetivo_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_objetivo_orden_check check (orden >= 1),
  constraint rutina_ratos_libres_objetivo_texto_check
    check (char_length(btrim(texto)) between 1 and 200),
  constraint rutina_ratos_libres_objetivo_rutina_orden_key unique (rutina_id, orden)
);

comment on table public.rutina_ratos_libres_objetivo is
  'Objetivo de la rutina, en el orden en que se muestra.';

create table if not exists public.rutina_ratos_libres_fila (
  id uuid primary key default gen_random_uuid(),
  rutina_id uuid not null,
  club_id uuid not null,
  orden integer not null,
  bloque text not null,
  minutos integer not null,
  intensidad text not null,
  objetivo text not null,
  actividad text not null,
  puntos text not null,
  contenido_id uuid,
  constraint rutina_ratos_libres_fila_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_fila_contenido_fkey
    foreign key (contenido_id, club_id)
    references public.contenido (id, club_id)
    on delete set null,
  constraint rutina_ratos_libres_fila_orden_check check (orden >= 1),
  constraint rutina_ratos_libres_fila_bloque_check
    check (char_length(btrim(bloque)) between 1 and 40),
  constraint rutina_ratos_libres_fila_minutos_check check (minutos between 1 and 300),
  constraint rutina_ratos_libres_fila_intensidad_check
    check (intensidad in ('MEDIA', 'ALTA', 'POR DIVISIÓN')),
  constraint rutina_ratos_libres_fila_objetivo_check
    check (char_length(btrim(objetivo)) between 1 and 500),
  constraint rutina_ratos_libres_fila_actividad_check
    check (char_length(btrim(actividad)) between 1 and 500),
  constraint rutina_ratos_libres_fila_puntos_check
    check (char_length(btrim(puntos)) between 1 and 500),
  constraint rutina_ratos_libres_fila_rutina_orden_key unique (rutina_id, orden)
);

create index if not exists rutina_ratos_libres_fila_contenido_idx
  on public.rutina_ratos_libres_fila (club_id, contenido_id)
  where contenido_id is not null;

comment on table public.rutina_ratos_libres_fila is
  'Fila de la rutina: bloque, minutos, intensidad, objetivo, actividad y puntos a tener en cuenta. El contenido de la base es opcional.';

create table if not exists public.rutina_ratos_libres_jugador (
  rutina_id uuid not null,
  persona_id uuid not null,
  club_id uuid not null,
  division_anio_id uuid not null,
  primary key (rutina_id, persona_id),
  constraint rutina_ratos_libres_jugador_rutina_fkey
    foreign key (rutina_id, club_id)
    references public.rutina_ratos_libres (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_jugador_persona_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade,
  constraint rutina_ratos_libres_jugador_anio_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade
);

create index if not exists rutina_ratos_libres_jugador_anio_idx
  on public.rutina_ratos_libres_jugador (club_id, division_anio_id);

comment on table public.rutina_ratos_libres_jugador is
  'Jugador para el que se armó la rutina, con la división-año de ese plantel. No es un grupo reutilizable.';

create or replace function interno.rutina_ratos_libres_inmutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.club_id <> old.club_id then
    raise exception 'La rutina no cambia de club'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_inmutable() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_inmutable on public.rutina_ratos_libres;
create trigger rutina_ratos_libres_inmutable
  before update of club_id on public.rutina_ratos_libres
  for each row
  execute function interno.rutina_ratos_libres_inmutable();

create or replace function interno.rutina_ratos_libres_jugador_valido()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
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
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_jugador_valido() from public, anon, authenticated;

drop trigger if exists rutina_ratos_libres_jugador_valido on public.rutina_ratos_libres_jugador;
create trigger rutina_ratos_libres_jugador_valido
  before insert or update on public.rutina_ratos_libres_jugador
  for each row
  execute function interno.rutina_ratos_libres_jugador_valido();

-- Ver o gestionar una rutina: el permiso en cada división-año de sus jugadores, o a nivel club.
create or replace function interno.puede_acceder_rutina(p_rutina_id uuid, p_codigo text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.rutina_ratos_libres_jugador v where v.rutina_id = p_rutina_id
  )
  and not exists (
    select 1
    from public.rutina_ratos_libres_jugador v
    join public.rutina_ratos_libres r on r.id = v.rutina_id
    where v.rutina_id = p_rutina_id
      and not interno.tiene_permiso(r.club_id, p_codigo, v.division_anio_id)
  );
$$;

revoke all on function interno.puede_acceder_rutina(uuid, text) from public, anon;
grant execute on function interno.puede_acceder_rutina(uuid, text) to authenticated, service_role;

revoke all on table public.rutina_ratos_libres from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres to service_role;

revoke all on table public.rutina_ratos_libres_objetivo from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_objetivo to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_objetivo to service_role;

revoke all on table public.rutina_ratos_libres_fila from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_fila to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_fila to service_role;

revoke all on table public.rutina_ratos_libres_jugador from public, anon, authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_jugador to authenticated;
grant select, insert, update, delete on table public.rutina_ratos_libres_jugador to service_role;

alter table public.rutina_ratos_libres enable row level security;
alter table public.rutina_ratos_libres force row level security;
alter table public.rutina_ratos_libres_objetivo enable row level security;
alter table public.rutina_ratos_libres_objetivo force row level security;
alter table public.rutina_ratos_libres_fila enable row level security;
alter table public.rutina_ratos_libres_fila force row level security;
alter table public.rutina_ratos_libres_jugador enable row level security;
alter table public.rutina_ratos_libres_jugador force row level security;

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
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists rutina_ratos_libres_insert on public.rutina_ratos_libres;
create policy rutina_ratos_libres_insert on public.rutina_ratos_libres
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_update on public.rutina_ratos_libres;
create policy rutina_ratos_libres_update on public.rutina_ratos_libres
  for update
  to authenticated
  using (interno.puede_acceder_rutina(id, 'entrenamientos.gestionar_plan'))
  with check (interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan'));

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
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists rutina_ratos_libres_objetivo_select on public.rutina_ratos_libres_objetivo;
create policy rutina_ratos_libres_objetivo_select on public.rutina_ratos_libres_objetivo
  for select
  to authenticated
  using (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_objetivo_insert on public.rutina_ratos_libres_objetivo;
create policy rutina_ratos_libres_objetivo_insert on public.rutina_ratos_libres_objetivo
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_fila_select on public.rutina_ratos_libres_fila;
create policy rutina_ratos_libres_fila_select on public.rutina_ratos_libres_fila
  for select
  to authenticated
  using (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.ver_plan')
    or interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_fila_insert on public.rutina_ratos_libres_fila;
create policy rutina_ratos_libres_fila_insert on public.rutina_ratos_libres_fila
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
  );

drop policy if exists rutina_ratos_libres_jugador_select on public.rutina_ratos_libres_jugador;
create policy rutina_ratos_libres_jugador_select on public.rutina_ratos_libres_jugador
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'entrenamientos.ver_plan', division_anio_id)
    or interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );

drop policy if exists rutina_ratos_libres_jugador_insert on public.rutina_ratos_libres_jugador;
create policy rutina_ratos_libres_jugador_insert on public.rutina_ratos_libres_jugador
  for insert
  to authenticated
  with check (
    interno.tiene_permiso(club_id, 'entrenamientos.gestionar_plan', division_anio_id)
  );
