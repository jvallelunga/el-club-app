-- Invitaciones y participantes del torneo (#203, parte de #68).
--
-- El creador invita a un club, incluido el propio, con un nombre visible.
-- El club acepta anotando una división-año de ese deporte y ese año, o rechaza.
-- El rechazo queda. Una invitación pendiente se puede retirar.
-- El rival externo se suma directo, sin invitación.
-- Un equipo o un rival se saca solo si todavía no tiene partidos.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.invitacion_torneo (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneo (id) on delete cascade,
  club_id uuid not null references public.club (id) on delete cascade,
  nombre_visible text not null,
  estado text not null default 'pendiente',
  division_anio_id uuid references public.division_anio (id) on delete restrict,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.invitacion_torneo drop constraint if exists invitacion_torneo_nombre_check;
alter table public.invitacion_torneo
  add constraint invitacion_torneo_nombre_check
  check (char_length(btrim(nombre_visible)) between 1 and 80);

alter table public.invitacion_torneo drop constraint if exists invitacion_torneo_estado_check;
alter table public.invitacion_torneo
  add constraint invitacion_torneo_estado_check
  check (estado in ('pendiente', 'aceptada', 'rechazada', 'retirada'));

alter table public.invitacion_torneo drop constraint if exists invitacion_torneo_division_check;
alter table public.invitacion_torneo
  add constraint invitacion_torneo_division_check
  check (
    (estado = 'aceptada' and division_anio_id is not null)
    or (estado <> 'aceptada' and division_anio_id is null)
  );

comment on table public.invitacion_torneo is
  'Invitación a un club para presentar un equipo (#203). Aceptada, queda atada a una división-año.';

create index if not exists invitacion_torneo_torneo_idx
  on public.invitacion_torneo (torneo_id);
create index if not exists invitacion_torneo_club_idx
  on public.invitacion_torneo (club_id);

create table if not exists public.torneo_rival_externo (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneo (id) on delete cascade,
  rival_externo_id uuid not null references public.rival_externo (id) on delete restrict,
  creado_en timestamptz not null default now(),
  unique (torneo_id, rival_externo_id)
);

comment on table public.torneo_rival_externo is
  'Rival externo sumado a un torneo por su creador (#203).';

create index if not exists torneo_rival_externo_torneo_idx
  on public.torneo_rival_externo (torneo_id);

-- ---------------------------------------------------------------------------
-- Partidos: todavía no existen. Hasta #204 nadie tiene partidos.
-- ---------------------------------------------------------------------------

create or replace function interno.participante_tiene_partido(p_participante_id uuid)
returns boolean
language sql
stable
as $$
  select false;
$$;

revoke all on function interno.participante_tiene_partido(uuid) from public, anon;
grant execute on function interno.participante_tiene_partido(uuid) to authenticated, service_role;

create or replace function interno.torneo_divisiones_anio_anotadas(p_torneo_id uuid)
returns integer
language sql
stable
as $$
  select count(*)::integer
  from public.invitacion_torneo
  where torneo_id = p_torneo_id
    and estado = 'aceptada';
$$;

-- ---------------------------------------------------------------------------
-- Quién crea y quién ve el torneo.
-- ---------------------------------------------------------------------------

create or replace function interno.es_creador_del_torneo(p_torneo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.torneo t
    where t.id = p_torneo_id
      and (
        (t.club_id is not null and interno.tiene_permiso(t.club_id, 'torneos.gestionar', null))
        or (t.club_id is null and interno.es_super_admin())
      )
  );
$$;

create or replace function interno.club_ve_torneos(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.tiene_permiso(p_club_id, 'torneos.ver', null)
    or interno.tiene_permiso(p_club_id, 'torneos.gestionar', null);
$$;

create or replace function interno.club_gestiona_torneos(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select interno.tiene_permiso(p_club_id, 'torneos.gestionar', null);
$$;

create or replace function interno.ve_como_creador_del_torneo(p_torneo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.torneo t
    where t.id = p_torneo_id
      and (
        (t.club_id is not null and interno.club_ve_torneos(t.club_id))
        or (t.club_id is null and interno.es_super_admin())
      )
  );
$$;

create or replace function interno.club_invitado_ve_torneo(p_torneo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.invitacion_torneo i
    where i.torneo_id = p_torneo_id
      and interno.club_ve_torneos(i.club_id)
  );
$$;

create or replace function interno.ve_torneo(p_torneo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.torneo t
    where t.id = p_torneo_id
      and (
        interno.es_super_admin()
        or (t.club_id is not null and interno.club_ve_torneos(t.club_id))
        or interno.club_invitado_ve_torneo(t.id)
      )
  );
$$;

revoke all on function interno.ve_como_creador_del_torneo(uuid) from public, anon;
revoke all on function interno.es_creador_del_torneo(uuid) from public, anon;
grant execute on function interno.ve_como_creador_del_torneo(uuid) to authenticated, service_role;
revoke all on function interno.club_ve_torneos(uuid) from public, anon;
revoke all on function interno.club_gestiona_torneos(uuid) from public, anon;
revoke all on function interno.club_invitado_ve_torneo(uuid) from public, anon;
revoke all on function interno.ve_torneo(uuid) from public, anon;
grant execute on function interno.es_creador_del_torneo(uuid) to authenticated, service_role;
grant execute on function interno.club_ve_torneos(uuid) to authenticated, service_role;
grant execute on function interno.club_gestiona_torneos(uuid) to authenticated, service_role;
grant execute on function interno.club_invitado_ve_torneo(uuid) to authenticated, service_role;
grant execute on function interno.ve_torneo(uuid) to authenticated, service_role;

-- La política mira las columnas de la fila: un INSERT … RETURNING todavía no
-- encuentra el torneo si la función lo busca por id.
drop policy if exists torneo_select on public.torneo;
create policy torneo_select on public.torneo
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or (club_id is not null and interno.club_ve_torneos(club_id))
    or interno.club_invitado_ve_torneo(id)
  );

-- ---------------------------------------------------------------------------
-- Reglas de la invitación.
-- ---------------------------------------------------------------------------

create or replace function interno.invitacion_torneo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_torneo public.torneo%rowtype;
  v_division public.division_anio%rowtype;
  v_anio_en_curso integer := extract(year from now())::integer;
  v_creador boolean;
  v_club boolean;
begin
  new.nombre_visible := btrim(new.nombre_visible);
  new.actualizado_en := now();

  select * into strict v_torneo from public.torneo where id = new.torneo_id;
  if v_torneo.anio < v_anio_en_curso then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.club where id = new.club_id and borrado_en is null
  ) then
    raise exception 'Ese club no está en la app'
      using errcode = 'P0001';
  end if;

  v_creador := interno.es_creador_del_torneo(new.torneo_id);
  v_club := interno.club_gestiona_torneos(new.club_id);

  if tg_op = 'INSERT' then
    if not v_creador then
      raise exception 'Solo el creador invita a un club'
        using errcode = '42501';
    end if;
    new.estado := 'pendiente';
    new.division_anio_id := null;
    return new;
  end if;

  if new.torneo_id is distinct from old.torneo_id
     or new.club_id is distinct from old.club_id then
    raise exception 'La invitación no cambia de torneo ni de club'
      using errcode = 'P0001';
  end if;

  if new.nombre_visible is distinct from old.nombre_visible then
    if not (
      (v_creador and old.estado in ('pendiente', 'aceptada'))
      or (v_club and old.estado = 'aceptada')
    ) then
      raise exception 'El nombre visible lo cambian el creador y el club que aceptó'
        using errcode = '42501';
    end if;
  end if;

  if new.estado is not distinct from old.estado
     and new.division_anio_id is not distinct from old.division_anio_id then
    return new;
  end if;

  if old.estado = 'pendiente' and new.estado = 'aceptada' then
    if not v_club then
      raise exception 'Solo el club invitado acepta la invitación'
        using errcode = '42501';
    end if;
    if new.division_anio_id is null then
      raise exception 'Para aceptar hay que anotar una división-año'
        using errcode = 'P0001';
    end if;
    select * into v_division from public.division_anio where id = new.division_anio_id;
    if not found
       or v_division.club_id is distinct from new.club_id
       or v_division.deporte_id is distinct from v_torneo.deporte_id
       or v_division.anio is distinct from v_torneo.anio then
      raise exception 'La división-año tiene que ser de ese club, de ese deporte y de ese año'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  if old.estado = 'pendiente' and new.estado = 'rechazada' then
    if not v_club then
      raise exception 'Solo el club invitado rechaza la invitación'
        using errcode = '42501';
    end if;
    new.division_anio_id := null;
    return new;
  end if;

  if old.estado = 'pendiente' and new.estado = 'retirada' then
    if not v_creador then
      raise exception 'Solo el creador retira una invitación pendiente'
        using errcode = '42501';
    end if;
    new.division_anio_id := null;
    return new;
  end if;

  if old.estado = 'aceptada' and new.estado = 'pendiente' then
    if not v_creador and not v_club then
      raise exception 'El equipo lo saca el club o el creador'
        using errcode = '42501';
    end if;
    if interno.participante_tiene_partido(old.id) then
      raise exception 'No se saca un equipo que ya tiene partidos'
        using errcode = 'P0001';
    end if;
    new.division_anio_id := null;
    return new;
  end if;

  raise exception 'Esa invitación no puede pasar a ese estado'
    using errcode = 'P0001';
end;
$$;

revoke all on function interno.invitacion_torneo_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists invitacion_torneo_antes_de_guardar on public.invitacion_torneo;
create trigger invitacion_torneo_antes_de_guardar
  before insert or update on public.invitacion_torneo
  for each row
  execute function interno.invitacion_torneo_antes_de_guardar();

create or replace function interno.torneo_rival_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into strict v_anio from public.torneo where id = new.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if not interno.es_creador_del_torneo(new.torneo_id) then
    raise exception 'Solo el creador suma un rival externo'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function interno.torneo_rival_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists torneo_rival_antes_de_guardar on public.torneo_rival_externo;
create trigger torneo_rival_antes_de_guardar
  before insert on public.torneo_rival_externo
  for each row
  execute function interno.torneo_rival_antes_de_guardar();

create or replace function interno.torneo_rival_antes_de_borrar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into strict v_anio from public.torneo where id = old.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if interno.participante_tiene_partido(old.id) then
    raise exception 'No se saca un rival que ya tiene partidos'
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

revoke all on function interno.torneo_rival_antes_de_borrar() from public, anon, authenticated;

drop trigger if exists torneo_rival_antes_de_borrar on public.torneo_rival_externo;
create trigger torneo_rival_antes_de_borrar
  before delete on public.torneo_rival_externo
  for each row
  execute function interno.torneo_rival_antes_de_borrar();

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.invitacion_torneo enable row level security;
alter table public.invitacion_torneo force row level security;
alter table public.torneo_rival_externo enable row level security;
alter table public.torneo_rival_externo force row level security;

revoke all on table public.invitacion_torneo from public, anon, authenticated;
revoke all on table public.torneo_rival_externo from public, anon, authenticated;
grant select, insert, update on table public.invitacion_torneo to authenticated;
grant select, insert, update on table public.invitacion_torneo to service_role;
grant select, insert, delete on table public.torneo_rival_externo to authenticated;
grant select, insert, delete on table public.torneo_rival_externo to service_role;

drop policy if exists invitacion_torneo_select on public.invitacion_torneo;
create policy invitacion_torneo_select on public.invitacion_torneo
  for select
  to authenticated
  using (
    interno.ve_como_creador_del_torneo(torneo_id)
    or interno.club_ve_torneos(club_id)
  );

drop policy if exists invitacion_torneo_insert on public.invitacion_torneo;
create policy invitacion_torneo_insert on public.invitacion_torneo
  for insert
  to authenticated
  with check (interno.es_creador_del_torneo(torneo_id));

drop policy if exists invitacion_torneo_update on public.invitacion_torneo;
create policy invitacion_torneo_update on public.invitacion_torneo
  for update
  to authenticated
  using (
    interno.es_creador_del_torneo(torneo_id)
    or interno.club_gestiona_torneos(club_id)
  )
  with check (
    interno.es_creador_del_torneo(torneo_id)
    or interno.club_gestiona_torneos(club_id)
  );

drop policy if exists torneo_rival_select on public.torneo_rival_externo;
create policy torneo_rival_select on public.torneo_rival_externo
  for select
  to authenticated
  using (interno.ve_torneo(torneo_id));

drop policy if exists torneo_rival_insert on public.torneo_rival_externo;
create policy torneo_rival_insert on public.torneo_rival_externo
  for insert
  to authenticated
  with check (interno.es_creador_del_torneo(torneo_id));

drop policy if exists torneo_rival_delete on public.torneo_rival_externo;
create policy torneo_rival_delete on public.torneo_rival_externo
  for delete
  to authenticated
  using (interno.es_creador_del_torneo(torneo_id));

-- ---------------------------------------------------------------------------
-- Lecturas que la RLS de club y división-año no alcanza.
-- El creador ve el nombre del club y sus divisiones-año, no el plantel.
-- ---------------------------------------------------------------------------

create or replace function public.clubes_para_invitar_torneo(p_torneo_id uuid)
returns table (id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not interno.es_creador_del_torneo(p_torneo_id) then
    return;
  end if;
  return query
    select c.id, c.nombre
    from public.club c
    where c.borrado_en is null
    order by c.nombre;
end;
$$;

create or replace function public.divisiones_anio_de_club_en_torneo(
  p_torneo_id uuid,
  p_club_id uuid
)
returns table (id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_torneo public.torneo%rowtype;
begin
  if auth.uid() is null then
    return;
  end if;
  if not interno.ve_como_creador_del_torneo(p_torneo_id)
     and not (
       interno.club_ve_torneos(p_club_id)
       and exists (
         select 1 from public.invitacion_torneo i
         where i.torneo_id = p_torneo_id and i.club_id = p_club_id
       )
     ) then
    return;
  end if;
  select * into v_torneo from public.torneo t where t.id = p_torneo_id;
  if not found then
    return;
  end if;
  return query
    select da.id, d.nombre
    from public.division_anio da
    join public.division d on d.id = da.division_id
    where da.club_id = p_club_id
      and da.deporte_id = v_torneo.deporte_id
      and da.anio = v_torneo.anio
    order by d.orden, d.nombre;
end;
$$;

create or replace function public.nombres_de_clubes_del_torneo(p_torneo_id uuid)
returns table (id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not interno.ve_torneo(p_torneo_id) then
    return;
  end if;
  return query
    select distinct c.id, c.nombre
    from public.invitacion_torneo i
    join public.club c on c.id = i.club_id
    where i.torneo_id = p_torneo_id
      and (
        interno.ve_como_creador_del_torneo(p_torneo_id)
        or interno.club_ve_torneos(i.club_id)
      );
end;
$$;

create or replace function public.plantel_de_invitacion(p_invitacion_id uuid)
returns table (
  persona_id uuid,
  nombre text,
  apellido text,
  nacimiento date,
  sexo text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_inv public.invitacion_torneo%rowtype;
begin
  if auth.uid() is null then
    return;
  end if;
  select * into v_inv from public.invitacion_torneo i where i.id = p_invitacion_id;
  if not found or v_inv.estado <> 'aceptada' or v_inv.division_anio_id is null then
    return;
  end if;
  -- El plantel lo pide el panel de ese club. El creador de otro club no tiene ese permiso.
  if not interno.club_ve_torneos(v_inv.club_id) then
    return;
  end if;
  return query
    select p.id, p.nombre, p.apellido, p.nacimiento, p.sexo
    from public.plantel_jugador pj
    join public.persona p on p.id = pj.persona_id
    where pj.division_anio_id = v_inv.division_anio_id
      and pj.club_id = v_inv.club_id
    order by p.apellido, p.nombre;
end;
$$;

revoke all on function public.clubes_para_invitar_torneo(uuid) from public, anon;
revoke all on function public.divisiones_anio_de_club_en_torneo(uuid, uuid) from public, anon;
revoke all on function public.nombres_de_clubes_del_torneo(uuid) from public, anon;
revoke all on function public.plantel_de_invitacion(uuid) from public, anon;
grant execute on function public.clubes_para_invitar_torneo(uuid) to authenticated, service_role;
grant execute on function public.divisiones_anio_de_club_en_torneo(uuid, uuid) to authenticated, service_role;
grant execute on function public.nombres_de_clubes_del_torneo(uuid) to authenticated, service_role;
grant execute on function public.plantel_de_invitacion(uuid) to authenticated, service_role;
