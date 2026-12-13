-- Historial de lesiones de la Persona (#146, parte de #129).
--
-- `lesion`: una lesión de una Persona del club. Una Persona puede tener varias
-- activas a la vez (no hay restricción de solapamiento). Estados: reposo_total,
-- diferenciado y alta (cerrada). Con alta, `fecha_alta_real` es obligatoria y
-- no puede ser anterior al inicio; sin alta, es nula.
-- `lesion_evolucion`: línea de tiempo de solo agregado (no se edita ni se borra
-- desde la app: sin grants de update/delete).
--
-- Permisos nuevos del catálogo (#67): lesiones.ver y lesiones.gestionar,
-- asignables a roles de club o de división-año. El alcance por división-año se
-- resuelve por el plantel donde la Persona juega (interno.tiene_permiso_sobre_persona).
-- Sin lesiones.ver no se lee nada de la lesión. El badge operativo sale de
-- public.estado_operativo_personas, que no expone diagnóstico.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Espejo SQL del catálogo (src/dominio/catalogo-permisos.ts).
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
    'entrenamientos.ver',
    'entrenamientos.gestionar_cronograma',
    'entrenamientos.tomar_asistencia',
    'lesiones.ver',
    'lesiones.gestionar',
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

-- Los permisos de lesiones no son solo-club: la lista no cambia.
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
    'roles.ver',
    'roles.asignar_revocar',
    'roles.habilitar_acceso'
  );
$$;

-- El rol seed «Admin del club» tiene todo el catálogo. No se crean roles nuevos:
-- el Super Admin arma los suyos (kinesiólogo, médico, PF…) con estos permisos.
update public.rol
set permisos = array(
  select distinct unnest(permisos || array['lesiones.ver', 'lesiones.gestionar']::text[])
)
where clave = 'admin_club'
  and not fijo
  and not (permisos @> array['lesiones.ver', 'lesiones.gestionar']::text[]);

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.lesion (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  persona_id uuid not null,
  fecha_inicio date not null,
  estado text not null,
  zona_cuerpo text not null,
  descripcion text not null,
  lateralidad text,
  origen text,
  severidad text,
  fecha_estimada_alta date,
  fecha_alta_real date,
  notas text,
  creado_en timestamptz not null default now(),
  constraint lesion_persona_club_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade,
  constraint lesion_id_persona_club_key unique (id, persona_id, club_id),
  constraint lesion_estado_check
    check (estado in ('reposo_total', 'diferenciado', 'alta')),
  constraint lesion_zona_cuerpo_check
    check (zona_cuerpo in (
      'cabeza_cuello', 'hombro', 'brazo_codo_muneca_mano', 'espalda_lumbar',
      'cadera_ingle', 'muslo', 'rodilla', 'pierna_gemelo', 'tobillo', 'pie', 'otra'
    )),
  constraint lesion_descripcion_check
    check (char_length(btrim(descripcion)) between 1 and 200),
  constraint lesion_lateralidad_check
    check (lateralidad is null or lateralidad in ('izquierda', 'derecha', 'bilateral', 'no_aplica')),
  constraint lesion_origen_check
    check (origen is null or origen in ('entrenamiento', 'partido', 'fuera_del_club')),
  constraint lesion_severidad_check
    check (severidad is null or severidad in ('leve', 'moderada', 'grave')),
  constraint lesion_notas_check
    check (notas is null or char_length(btrim(notas)) between 1 and 1000),
  constraint lesion_estimada_check
    check (fecha_estimada_alta is null or fecha_estimada_alta >= fecha_inicio),
  constraint lesion_alta_real_check
    check (
      (estado = 'alta' and fecha_alta_real is not null and fecha_alta_real >= fecha_inicio)
      or (estado <> 'alta' and fecha_alta_real is null)
    )
);

create index if not exists lesion_persona_idx on public.lesion (club_id, persona_id);

comment on table public.lesion is
  'Lesión de una Persona del club. Puede haber varias activas a la vez. Historial de la Persona, aparte de la asistencia.';
comment on column public.lesion.estado is
  'reposo_total, diferenciado (carga reducida) o alta (alta médica, lesión cerrada).';
comment on column public.lesion.fecha_alta_real is
  'Solo con estado alta; no anterior a fecha_inicio. La lesión cubre fechas < fecha_alta_real.';

create table if not exists public.lesion_evolucion (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  lesion_id uuid not null,
  persona_id uuid not null,
  fecha_hora timestamptz not null default now(),
  autor_id uuid references public.usuario (id) on delete set null,
  estado_anterior text,
  estado_nuevo text,
  nota text,
  constraint lesion_evolucion_lesion_fkey
    foreign key (lesion_id, persona_id, club_id)
    references public.lesion (id, persona_id, club_id)
    on delete cascade,
  constraint lesion_evolucion_estado_anterior_check
    check (estado_anterior is null or estado_anterior in ('reposo_total', 'diferenciado', 'alta')),
  constraint lesion_evolucion_estado_nuevo_check
    check (estado_nuevo is null or estado_nuevo in ('reposo_total', 'diferenciado', 'alta')),
  constraint lesion_evolucion_nota_check
    check (nota is null or char_length(btrim(nota)) between 1 and 1000),
  constraint lesion_evolucion_algo_check
    check (estado_nuevo is not null or nota is not null)
);

create index if not exists lesion_evolucion_lesion_idx
  on public.lesion_evolucion (lesion_id, fecha_hora);

comment on table public.lesion_evolucion is
  'Línea de tiempo de solo agregado de una lesión: entrada inicial, cambios de estado y notas.';

-- ---------------------------------------------------------------------------
-- Alcance de un permiso sobre una Persona: a nivel club, o en alguna
-- división-año donde la Persona está en el plantel.
-- ---------------------------------------------------------------------------

create or replace function interno.tiene_permiso_sobre_persona(
  p_club_id uuid,
  p_persona_id uuid,
  p_codigo text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.tiene_permiso(p_club_id, p_codigo, null)
    or exists (
      select 1
      from public.plantel_jugador pj
      where pj.club_id = p_club_id
        and pj.persona_id = p_persona_id
        and interno.tiene_permiso(p_club_id, p_codigo, pj.division_anio_id)
    );
$$;

comment on function interno.tiene_permiso_sobre_persona(uuid, uuid, text) is
  'True si el permiso aplica a todo el club o a una división-año del plantel de la Persona (#146).';

revoke all on function interno.tiene_permiso_sobre_persona(uuid, uuid, text) from public, anon;
grant execute on function interno.tiene_permiso_sobre_persona(uuid, uuid, text)
  to authenticated, service_role;

-- La Persona no puede cambiar de club ni de dueña.
create or replace function interno.lesion_inmutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.club_id <> old.club_id or new.persona_id <> old.persona_id then
    raise exception 'La lesión no cambia de persona'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function interno.lesion_inmutable() from public, anon, authenticated;

drop trigger if exists lesion_inmutable on public.lesion;
create trigger lesion_inmutable
  before update of club_id, persona_id on public.lesion
  for each row
  execute function interno.lesion_inmutable();

-- ---------------------------------------------------------------------------
-- Grants y RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.lesion from public, anon, authenticated;
grant select, insert, update on table public.lesion to authenticated;
grant select, insert, update, delete on table public.lesion to service_role;

revoke all on table public.lesion_evolucion from public, anon, authenticated;
grant select, insert on table public.lesion_evolucion to authenticated;
grant select, insert, update, delete on table public.lesion_evolucion to service_role;

alter table public.lesion enable row level security;
alter table public.lesion force row level security;
alter table public.lesion_evolucion enable row level security;
alter table public.lesion_evolucion force row level security;

drop policy if exists lesion_select on public.lesion;
create policy lesion_select on public.lesion
  for select
  to authenticated
  using (interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.ver'));

drop policy if exists lesion_insert on public.lesion;
create policy lesion_insert on public.lesion
  for insert
  to authenticated
  with check (interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.gestionar'));

drop policy if exists lesion_update on public.lesion;
create policy lesion_update on public.lesion
  for update
  to authenticated
  using (interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.gestionar'))
  with check (interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.gestionar'));

drop policy if exists lesion_evolucion_select on public.lesion_evolucion;
create policy lesion_evolucion_select on public.lesion_evolucion
  for select
  to authenticated
  using (interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.ver'));

drop policy if exists lesion_evolucion_insert on public.lesion_evolucion;
create policy lesion_evolucion_insert on public.lesion_evolucion
  for insert
  to authenticated
  with check (
    interno.tiene_permiso_sobre_persona(club_id, persona_id, 'lesiones.gestionar')
    and autor_id = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- Estado operativo por fecha (badge). Lo puede consultar quien accede al
-- plantel (divisiones_anio.ver) o a la asistencia (entrenamientos.ver) de la
-- Persona, sin lesiones.ver: devuelve solo el estado, nunca diagnóstico.
-- reposo_total gana sobre diferenciado; las lesiones en alta no aportan.
-- Una lesión cubre la fecha si fecha_inicio <= fecha y (fecha_alta_real es
-- nula o fecha < fecha_alta_real).
-- ---------------------------------------------------------------------------

create or replace function public.estado_operativo_personas(
  p_club_id uuid,
  p_persona_ids uuid[],
  p_fecha date default current_date
)
returns table (persona_id uuid, estado text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    l.persona_id,
    case
      when bool_or(l.estado = 'reposo_total') then 'reposo_total'
      else 'diferenciado'
    end as estado
  from public.lesion l
  where l.club_id = p_club_id
    and l.persona_id = any (p_persona_ids)
    and l.estado in ('reposo_total', 'diferenciado')
    and l.fecha_inicio <= p_fecha
    and (l.fecha_alta_real is null or p_fecha < l.fecha_alta_real)
    and (
      interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'divisiones_anio.ver')
      or interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'entrenamientos.ver')
      or interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'lesiones.ver')
    )
  group by l.persona_id;
$$;

comment on function public.estado_operativo_personas(uuid, uuid[], date) is
  'Badge operativo (reposo_total o diferenciado) por Persona en una fecha, sin diagnóstico (#146).';

revoke all on function public.estado_operativo_personas(uuid, uuid[], date) from public, anon;
grant execute on function public.estado_operativo_personas(uuid, uuid[], date)
  to authenticated, service_role;
