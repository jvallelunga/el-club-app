-- Jugadores de un partido del torneo (#205, parte de #68).
--
-- Solo el DT de la división-año elige. El permiso es de alcance división-año:
-- torneos.elegir_jugadores. Un permiso de club no alcanza para elegir.
-- La condición del torneo se controla al elegir. Si después deja de cumplirla,
-- el jugador sigue en el partido.
-- Un jugador no está en dos equipos del mismo torneo el mismo día.
-- Un partido en el que el club no juega no lleva jugadores.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Catálogo de permisos (espejo de src/dominio/catalogo-permisos.ts).
-- ---------------------------------------------------------------------------

create or replace function interno.codigo_permiso_conocido(p_codigo text)
returns boolean
language sql
immutable
as $$
  select p_codigo in (
    'club.ver',
    'club.editar',
    'deportes.ver',
    'deportes.crear_editar',
    'deportes.archivar',
    'personas.ver',
    'personas.crear_editar',
    'personas.gestionar_membresia',
    'divisiones_anio.ver',
    'divisiones_anio.gestionar_jugadores',
    'divisiones_anio.gestionar_staff',
    'divisiones_anio.gestionar_posiciones_de_juego',
    'entrenamientos.ver',
    'entrenamientos.gestionar_cronograma',
    'entrenamientos.tomar_asistencia',
    'entrenamientos.ver_contenidos',
    'entrenamientos.gestionar_contenidos',
    'entrenamientos.ver_plan',
    'entrenamientos.gestionar_plan',
    'lesiones.ver',
    'lesiones.gestionar',
    'torneos.ver',
    'torneos.gestionar',
    'torneos.elegir_jugadores',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

create or replace function interno.codigo_permiso_solo_club(p_codigo text)
returns boolean
language sql
immutable
as $$
  select p_codigo in (
    'club.editar',
    'deportes.crear_editar',
    'deportes.archivar',
    'personas.crear_editar',
    'personas.gestionar_membresia',
    'torneos.ver',
    'torneos.gestionar',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

update public.rol
set permisos = array(
  select distinct unnest(permisos || array['torneos.elegir_jugadores']::text[])
)
where clave in ('admin_club', 'dt')
  and not fijo
  and not (permisos @> array['torneos.elegir_jugadores']::text[]);

-- ---------------------------------------------------------------------------
-- Condición: la misma regla que cumpleCondicion en src/dominio/condicion.ts.
-- ---------------------------------------------------------------------------

create or replace function interno.cumple_chequeo(
  p_chequeo jsonb,
  p_sexo text,
  p_nacimiento date,
  p_anio integer
)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  v_edad integer := p_anio - extract(year from p_nacimiento)::integer;
  v_anio_nac integer := extract(year from p_nacimiento)::integer;
begin
  if p_chequeo->>'campo' = 'sexo' then
    return p_sexo = p_chequeo->>'valor';
  end if;
  if p_chequeo->>'campo' = 'edad' then
    return (p_chequeo->>'desde' is null or v_edad >= (p_chequeo->>'desde')::integer)
      and (p_chequeo->>'hasta' is null or v_edad <= (p_chequeo->>'hasta')::integer);
  end if;
  if p_chequeo->>'campo' = 'anio' then
    return (p_chequeo->>'desde' is null or v_anio_nac >= (p_chequeo->>'desde')::integer)
      and (p_chequeo->>'hasta' is null or v_anio_nac <= (p_chequeo->>'hasta')::integer);
  end if;
  return false;
end;
$$;

create or replace function interno.cumple_condicion(
  p_condicion jsonb,
  p_sexo text,
  p_nacimiento date,
  p_anio integer
)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  v_item jsonb;
  v_ok boolean;
  v_todos boolean := true;
  v_alguno boolean := false;
  v_vacio boolean := true;
begin
  if p_condicion is null or jsonb_array_length(coalesce(p_condicion->'items', '[]'::jsonb)) = 0 then
    return true;
  end if;
  for v_item in select * from jsonb_array_elements(p_condicion->'items') loop
    v_vacio := false;
    if v_item ? 'items' then
      v_ok := interno.cumple_condicion(v_item, p_sexo, p_nacimiento, p_anio);
    else
      v_ok := interno.cumple_chequeo(v_item, p_sexo, p_nacimiento, p_anio);
    end if;
    v_todos := v_todos and v_ok;
    v_alguno := v_alguno or v_ok;
  end loop;
  if v_vacio then
    return true;
  end if;
  if p_condicion->>'conector' = 'O' then
    return v_alguno;
  end if;
  return v_todos;
end;
$$;

-- ---------------------------------------------------------------------------
-- Quién ve el torneo para elegir jugadores.
-- ---------------------------------------------------------------------------

create or replace function interno.dt_elige_en_division(
  p_club_id uuid,
  p_division_anio_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.persona p
    join public.asignacion_rol a
      on a.persona_id = p.id
     and a.club_id = p.club_id
    join public.rol r on r.id = a.rol_id
    where p.club_id = p_club_id
      and p.usuario_id = auth.uid()
      and interno.asignacion_vigente(a.alta, a.baja)
      and r.alcance = 'division_anio'
      and a.division_anio_id = p_division_anio_id
      and 'torneos.elegir_jugadores' = any (coalesce(r.permisos, '{}'::text[]))
  );
$$;

create or replace function interno.dt_ve_torneo(p_torneo_id uuid)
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
      and i.estado = 'aceptada'
      and i.division_anio_id is not null
      and interno.dt_elige_en_division(i.club_id, i.division_anio_id)
  );
$$;

create or replace function interno.dt_ve_invitacion_del_club(
  p_torneo_id uuid,
  p_club_id uuid
)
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
      and i.club_id = p_club_id
      and i.estado = 'aceptada'
      and i.division_anio_id is not null
      and interno.dt_elige_en_division(i.club_id, i.division_anio_id)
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
        or interno.dt_ve_torneo(t.id)
      )
  );
$$;

drop policy if exists torneo_select on public.torneo;
create policy torneo_select on public.torneo
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or (club_id is not null and interno.club_ve_torneos(club_id))
    or interno.club_invitado_ve_torneo(id)
    or interno.dt_ve_torneo(id)
  );

drop policy if exists invitacion_torneo_select on public.invitacion_torneo;
create policy invitacion_torneo_select on public.invitacion_torneo
  for select
  to authenticated
  using (
    interno.ve_como_creador_del_torneo(torneo_id)
    or interno.club_ve_torneos(club_id)
    or interno.dt_ve_invitacion_del_club(torneo_id, club_id)
  );

-- El DT lee el rol que tiene asignado, para resolver sus permisos.
drop policy if exists rol_select on public.rol;
create policy rol_select on public.rol
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
    or exists (
      select 1
      from public.club c
      where interno.tiene_permiso(c.id, 'roles.ver')
         or interno.tiene_permiso_en_algun_alcance(c.id, 'divisiones_anio.gestionar_staff')
    )
    or exists (
      select 1
      from public.asignacion_rol a
      join public.persona p on p.id = a.persona_id and p.club_id = a.club_id
      where a.rol_id = rol.id
        and p.usuario_id = auth.uid()
    )
  );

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
       (
         interno.club_ve_torneos(p_club_id)
         or interno.dt_ve_invitacion_del_club(p_torneo_id, p_club_id)
       )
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
        or interno.dt_ve_invitacion_del_club(p_torneo_id, i.club_id)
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
  if not (
    interno.club_ve_torneos(v_inv.club_id)
    or interno.dt_ve_invitacion_del_club(v_inv.torneo_id, v_inv.club_id)
  ) then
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

-- ---------------------------------------------------------------------------
-- Tabla.
-- ---------------------------------------------------------------------------

create table if not exists public.jugador_partido_torneo (
  partido_id uuid not null references public.partido_torneo (id) on delete cascade,
  invitacion_id uuid not null references public.invitacion_torneo (id) on delete cascade,
  persona_id uuid not null references public.persona (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (partido_id, invitacion_id, persona_id)
);

comment on table public.jugador_partido_torneo is
  'Jugador elegido por el DT para un equipo de un partido del torneo (#205).';

create index if not exists jugador_partido_torneo_persona_idx
  on public.jugador_partido_torneo (persona_id);

create or replace function interno.jugador_partido_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_partido public.partido_torneo%rowtype;
  v_inv public.invitacion_torneo%rowtype;
  v_torneo public.torneo%rowtype;
begin
  select * into v_partido from public.partido_torneo where id = new.partido_id;
  if not found then
    raise exception 'No está ese partido.';
  end if;
  select * into v_inv from public.invitacion_torneo where id = new.invitacion_id;
  if not found or v_inv.estado <> 'aceptada' or v_inv.division_anio_id is null then
    raise exception 'Ese equipo no juega este torneo.';
  end if;
  if v_inv.torneo_id <> v_partido.torneo_id then
    raise exception 'Ese equipo no es de este torneo.';
  end if;
  if new.invitacion_id <> v_partido.local_id and new.invitacion_id <> v_partido.visitante_id then
    raise exception 'Ese equipo no juega este partido.';
  end if;
  if not exists (
    select 1 from public.persona p
    where p.id = new.persona_id and p.club_id = v_inv.club_id
  ) then
    raise exception 'Ese jugador no es del club.';
  end if;
  perform pg_advisory_xact_lock(
    hashtextextended(
      v_partido.torneo_id::text || ':' || new.persona_id::text || ':' || v_partido.fecha::text,
      205
    )
  );
  select * into v_torneo from public.torneo where id = v_partido.torneo_id;
  if v_torneo.anio < extract(year from now())::integer then
    raise exception 'Ese torneo ya no se edita.';
  end if;
  if not exists (
    select 1
    from public.plantel_jugador pj
    join public.division_anio da on da.id = pj.division_anio_id
    where pj.persona_id = new.persona_id
      and pj.club_id = v_inv.club_id
      and da.deporte_id = v_torneo.deporte_id
      and da.anio = v_torneo.anio
  ) then
    raise exception 'Ese jugador no está en el plantel del deporte este año.';
  end if;
  if not exists (
    select 1
    from public.persona p
    where p.id = new.persona_id
      and interno.cumple_condicion(v_torneo.condicion, p.sexo, p.nacimiento, v_torneo.anio)
  ) then
    raise exception 'Ese jugador no cumple la condición del torneo.';
  end if;
  if exists (
    select 1
    from public.jugador_partido_torneo j
    join public.partido_torneo p on p.id = j.partido_id
    where p.torneo_id = v_partido.torneo_id
      and p.fecha = v_partido.fecha
      and j.persona_id = new.persona_id
      and j.invitacion_id <> new.invitacion_id
  ) then
    raise exception 'Ese jugador ya está en otro equipo ese día.';
  end if;
  return new;
end;
$$;

revoke all on function interno.jugador_partido_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists jugador_partido_antes_de_guardar on public.jugador_partido_torneo;
create trigger jugador_partido_antes_de_guardar
  before insert on public.jugador_partido_torneo
  for each row
  execute function interno.jugador_partido_antes_de_guardar();

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.jugador_partido_torneo enable row level security;
alter table public.jugador_partido_torneo force row level security;

revoke all on table public.jugador_partido_torneo from public, anon, authenticated;
grant select, insert, delete on table public.jugador_partido_torneo to authenticated, service_role;

drop policy if exists jugador_partido_torneo_select on public.jugador_partido_torneo;
create policy jugador_partido_torneo_select on public.jugador_partido_torneo
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.partido_torneo p
      where p.id = partido_id
        and interno.ve_torneo(p.torneo_id)
    )
  );

drop policy if exists jugador_partido_torneo_insert on public.jugador_partido_torneo;
create policy jugador_partido_torneo_insert on public.jugador_partido_torneo
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.invitacion_torneo i
      where i.id = invitacion_id
        and i.division_anio_id is not null
        and interno.dt_elige_en_division(i.club_id, i.division_anio_id)
    )
  );

drop policy if exists jugador_partido_torneo_delete on public.jugador_partido_torneo;
create policy jugador_partido_torneo_delete on public.jugador_partido_torneo
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.invitacion_torneo i
      join public.partido_torneo p on p.id = partido_id
      join public.torneo t on t.id = p.torneo_id
      where i.id = invitacion_id
        and i.division_anio_id is not null
        and t.anio >= extract(year from now())::integer
        and interno.dt_elige_en_division(i.club_id, i.division_anio_id)
    )
  );

-- ---------------------------------------------------------------------------
-- El club o el DT leen el plantel del deporte, también el de otras divisiones.
-- ---------------------------------------------------------------------------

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
  v_condicion_deporte jsonb;
  v_condicion_club jsonb;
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
  select d.condicion into v_condicion_deporte from public.deporte d where d.id = v_torneo.deporte_id;
  select cd.condicion into v_condicion_club
  from public.club_deporte cd
  where cd.club_id = v_inv.club_id and cd.deporte_id = v_torneo.deporte_id;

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
          interno.cumple_condicion(coalesce(v_condicion_deporte, '{"conector":"Y","items":[]}'::jsonb), pe.sexo, pe.nacimiento, v_torneo.anio)
          and interno.cumple_condicion(coalesce(v_condicion_club, '{"conector":"Y","items":[]}'::jsonb), pe.sexo, pe.nacimiento, v_torneo.anio)
          and interno.cumple_condicion(d.condicion, pe.sexo, pe.nacimiento, v_torneo.anio)
        )
      )
    from public.plantel_jugador pj
    join public.division_anio da on da.id = pj.division_anio_id
    join public.division d on d.id = da.division_id
    join public.persona pe on pe.id = pj.persona_id
    where pj.club_id = v_inv.club_id
      and da.deporte_id = v_torneo.deporte_id
      and da.anio = v_torneo.anio
    group by pe.id, pe.nombre, pe.apellido, pe.nacimiento, pe.sexo
    order by pe.apellido, pe.nombre;
end;
$$;

revoke all on function public.jugadores_del_deporte_para_partido(uuid, uuid) from public, anon;
grant execute on function public.jugadores_del_deporte_para_partido(uuid, uuid) to authenticated, service_role;

revoke all on function interno.cumple_chequeo(jsonb, text, date, integer) from public, anon, authenticated;
revoke all on function interno.cumple_condicion(jsonb, text, date, integer) from public, anon, authenticated;

revoke all on function interno.dt_elige_en_division(uuid, uuid) from public, anon;
revoke all on function interno.dt_ve_torneo(uuid) from public, anon;
revoke all on function interno.dt_ve_invitacion_del_club(uuid, uuid) from public, anon;
grant execute on function interno.dt_elige_en_division(uuid, uuid) to authenticated, service_role;
grant execute on function interno.dt_ve_torneo(uuid) to authenticated, service_role;
grant execute on function interno.dt_ve_invitacion_del_club(uuid, uuid) to authenticated, service_role;
