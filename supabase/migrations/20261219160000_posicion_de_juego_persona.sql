-- Posiciones de juego de la Persona (#192 / #92).
--
-- Lista plana por Persona y deporte. Solo si alguna vez estuvo en un plantel
-- de ese deporte. El permiso nuevo es de alcance división-año; el seed lo
-- suma al DT y al Admin de Club. Entrenador, PF y Manager no lo reciben.
-- El espejo SQL conserva permisos que otras ramas de issue ya aplicaron en
-- el Supabase de desarrollo (contenidos y plan), para no invalidar roles.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Catálogo de permisos (espejo de src/dominio/catalogo-permisos.ts, más
-- códigos ya presentes en roles del Supabase de desarrollo).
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
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

do $$
declare
  v_clave text;
  v_codigo text;
  v_permisos text[];
begin
  if not interno.codigo_permiso_conocido('divisiones_anio.gestionar_posiciones_de_juego') then
    raise exception 'El catálogo SQL no reconoce divisiones_anio.gestionar_posiciones_de_juego.';
  end if;

  for v_clave, v_permisos in
    select clave, permisos
    from public.rol
    where clave in ('admin_club', 'dt')
      and not fijo
  loop
    foreach v_codigo in array v_permisos loop
      if not interno.codigo_permiso_conocido(v_codigo) then
        raise exception 'Permiso desconocido en %: %', v_clave, v_codigo;
      end if;
    end loop;
  end loop;
end $$;

update public.rol
set permisos = array(
  select distinct unnest(permisos || array['divisiones_anio.gestionar_posiciones_de_juego']::text[])
)
where clave in ('admin_club', 'dt')
  and not fijo
  and not (permisos @> array['divisiones_anio.gestionar_posiciones_de_juego']::text[]);

-- ---------------------------------------------------------------------------
-- Tabla.
-- ---------------------------------------------------------------------------

create table if not exists public.posicion_de_juego_persona (
  club_id uuid not null,
  persona_id uuid not null,
  deporte_id uuid not null references public.deporte (id),
  posicion_id uuid not null references public.posicion_de_juego (id),
  creado_en timestamptz not null default now(),
  primary key (persona_id, posicion_id),
  constraint posicion_de_juego_persona_persona_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade
);

create index if not exists posicion_de_juego_persona_club_deporte_idx
  on public.posicion_de_juego_persona (club_id, deporte_id);

comment on table public.posicion_de_juego_persona is
  'Posiciones de juego de la Persona en un deporte (#192). Lista plana; una fila por posición.';

create or replace function interno.posicion_de_juego_persona_coherente()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_deporte uuid;
begin
  select deporte_id into v_deporte
  from public.posicion_de_juego
  where id = new.posicion_id;
  if v_deporte is null or v_deporte <> new.deporte_id then
    raise exception 'Esa posición de juego no es de este deporte.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.posicion_de_juego_persona_coherente() from public, anon, authenticated;

drop trigger if exists posicion_de_juego_persona_coherente on public.posicion_de_juego_persona;
create trigger posicion_de_juego_persona_coherente
  before insert on public.posicion_de_juego_persona
  for each row
  execute function interno.posicion_de_juego_persona_coherente();

-- ---------------------------------------------------------------------------
-- Reglas de alcance.
-- ---------------------------------------------------------------------------

create or replace function interno.persona_estuvo_en_plantel_del_deporte(
  p_club_id uuid,
  p_persona_id uuid,
  p_deporte_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    exists (
      select 1
      from public.plantel_jugador pj
      join public.division_anio da on da.id = pj.division_anio_id
      where pj.club_id = p_club_id
        and pj.persona_id = p_persona_id
        and da.deporte_id = p_deporte_id
    )
    or exists (
      select 1
      from public.historial_persona h
      join public.division_anio da on da.id = h.division_anio_id
      where h.club_id = p_club_id
        and h.persona_id = p_persona_id
        and da.deporte_id = p_deporte_id
        and h.tipo in ('alta_plantel', 'reincorporacion')
    )
    or exists (
      select 1
      from public.posicion_de_juego_persona p
      where p.club_id = p_club_id
        and p.persona_id = p_persona_id
        and p.deporte_id = p_deporte_id
    );
$$;

create or replace function interno.deporte_editable_para_posiciones(
  p_club_id uuid,
  p_deporte_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    exists (
      select 1 from public.deporte d
      where d.id = p_deporte_id and d.borrado_en is null
    )
    and exists (
      select 1 from public.club_deporte cd
      where cd.club_id = p_club_id
        and cd.deporte_id = p_deporte_id
        and cd.archivado_en is null
    );
$$;

create or replace function interno.puede_gestionar_posiciones_de_persona(
  p_club_id uuid,
  p_persona_id uuid,
  p_deporte_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.persona_estuvo_en_plantel_del_deporte(p_club_id, p_persona_id, p_deporte_id)
    and interno.deporte_editable_para_posiciones(p_club_id, p_deporte_id)
    and (
      interno.tiene_permiso(
        p_club_id,
        'divisiones_anio.gestionar_posiciones_de_juego',
        null
      )
      or (
        exists (
          select 1
          from public.plantel_jugador pj
          join public.division_anio da on da.id = pj.division_anio_id
          where pj.club_id = p_club_id
            and pj.persona_id = p_persona_id
            and da.deporte_id = p_deporte_id
            and da.anio = extract(year from current_date)::integer
        )
        and exists (
          select 1
          from public.plantel_jugador pj
          join public.division_anio da on da.id = pj.division_anio_id
          where pj.club_id = p_club_id
            and pj.persona_id = p_persona_id
            and da.deporte_id = p_deporte_id
            and interno.tiene_permiso(
              p_club_id,
              'divisiones_anio.gestionar_posiciones_de_juego',
              pj.division_anio_id
            )
        )
      )
    );
$$;

create or replace function interno.puede_ver_posiciones_de_persona(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_admin_club(p_club_id)
    or interno.tiene_permiso(p_club_id, 'personas.ver', null)
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'personas.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'divisiones_anio.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'deportes.ver')
    or interno.tiene_permiso_en_algun_alcance(p_club_id, 'entrenamientos.ver');
$$;

create or replace function interno.usuario_lee_catalogo_posiciones()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
    or exists (
      select 1
      from public.persona p
      where p.usuario_id = auth.uid()
        and interno.puede_ver_posiciones_de_persona(p.club_id)
    );
$$;

revoke all on function interno.persona_estuvo_en_plantel_del_deporte(uuid, uuid, uuid) from public, anon;
grant execute on function interno.persona_estuvo_en_plantel_del_deporte(uuid, uuid, uuid) to authenticated, service_role;

revoke all on function interno.deporte_editable_para_posiciones(uuid, uuid) from public, anon;
grant execute on function interno.deporte_editable_para_posiciones(uuid, uuid) to authenticated, service_role;

revoke all on function interno.puede_gestionar_posiciones_de_persona(uuid, uuid, uuid) from public, anon;
grant execute on function interno.puede_gestionar_posiciones_de_persona(uuid, uuid, uuid) to authenticated, service_role;

revoke all on function interno.puede_ver_posiciones_de_persona(uuid) from public, anon;
grant execute on function interno.puede_ver_posiciones_de_persona(uuid) to authenticated, service_role;

revoke all on function interno.usuario_lee_catalogo_posiciones() from public, anon;
grant execute on function interno.usuario_lee_catalogo_posiciones() to authenticated, service_role;

-- El catálogo lo lee quien puede ver plantel, jugadores o la ficha.
drop policy if exists posicion_de_juego_select on public.posicion_de_juego;
create policy posicion_de_juego_select on public.posicion_de_juego
  for select
  to authenticated
  using (interno.usuario_lee_catalogo_posiciones());

-- ---------------------------------------------------------------------------
-- Grants y RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.posicion_de_juego_persona from public, anon, authenticated;
grant select, insert, delete on table public.posicion_de_juego_persona to authenticated;
grant select, insert, update, delete on table public.posicion_de_juego_persona to service_role;

alter table public.posicion_de_juego_persona enable row level security;
alter table public.posicion_de_juego_persona force row level security;

drop policy if exists posicion_de_juego_persona_select on public.posicion_de_juego_persona;
create policy posicion_de_juego_persona_select on public.posicion_de_juego_persona
  for select
  to authenticated
  using (interno.puede_ver_posiciones_de_persona(club_id));

drop policy if exists posicion_de_juego_persona_insert on public.posicion_de_juego_persona;
create policy posicion_de_juego_persona_insert on public.posicion_de_juego_persona
  for insert
  to authenticated
  with check (
    interno.puede_gestionar_posiciones_de_persona(club_id, persona_id, deporte_id)
    and exists (
      select 1
      from public.posicion_de_juego p
      where p.id = posicion_id
        and p.deporte_id = posicion_de_juego_persona.deporte_id
        and p.ofrecida
    )
  );

drop policy if exists posicion_de_juego_persona_delete on public.posicion_de_juego_persona;
create policy posicion_de_juego_persona_delete on public.posicion_de_juego_persona
  for delete
  to authenticated
  using (
    interno.puede_gestionar_posiciones_de_persona(club_id, persona_id, deporte_id)
  );
