-- Asistencia: presencia, participación y justificación (#150).
--
-- Reemplaza el enum estado (presente|ausente|justificado) de #128/#132 por
-- presencia + participacion + justificada. Migra los datos existentes y
-- agrega constraints de coherencia. La nota se conserva. RLS y permisos
-- de #144 no cambian.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Columnas nuevas (nullable hasta el backfill).
-- ---------------------------------------------------------------------------

alter table public.asistencia_entrenamiento
  add column if not exists presencia text;

alter table public.asistencia_entrenamiento
  add column if not exists participacion text;

alter table public.asistencia_entrenamiento
  add column if not exists justificada boolean;

-- ---------------------------------------------------------------------------
-- Backfill desde estado (#128): Presente→normal, Ausente→sin justificar,
-- Justificado→ausente justificado. Conserva nota.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'asistencia_entrenamiento'
      and column_name = 'estado'
  ) then
    update public.asistencia_entrenamiento
    set
      presencia = case
        when estado = 'presente' then 'presente'
        else 'ausente'
      end,
      participacion = case
        when estado = 'presente' then 'normal'
        else null
      end,
      justificada = case
        when estado = 'justificado' then true
        when estado = 'ausente' then false
        else false
      end
    where presencia is null;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- NOT NULL en presencia; drop estado y checks viejos; checks nuevos.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'asistencia_entrenamiento'
      and column_name = 'presencia'
      and is_nullable = 'YES'
  ) then
    alter table public.asistencia_entrenamiento
      alter column presencia set not null;
  end if;
end;
$$;

alter table public.asistencia_entrenamiento
  drop constraint if exists asistencia_entrenamiento_estado_check;

alter table public.asistencia_entrenamiento
  drop constraint if exists asistencia_entrenamiento_presencia_check;

alter table public.asistencia_entrenamiento
  drop constraint if exists asistencia_entrenamiento_coherencia_check;

alter table public.asistencia_entrenamiento
  add constraint asistencia_entrenamiento_presencia_check
  check (presencia in ('presente', 'ausente'));

-- CHECK trata NULL como ok: hay que forzar booleanos con IS NOT NULL /
-- COALESCE para que un Presente sin participación falle de verdad.
alter table public.asistencia_entrenamiento
  add constraint asistencia_entrenamiento_coherencia_check
  check (
    (
      presencia = 'presente'
      and participacion is not null
      and participacion in ('normal', 'diferenciado', 'no_entreno')
      and coalesce(justificada, false) = false
    )
    or (
      presencia = 'ausente'
      and participacion is null
      and justificada is not null
    )
  );

-- El trigger viejo lista `estado` en UPDATE OF: hay que dropearlo antes
-- de sacar la columna.
drop trigger if exists asistencia_entrenamiento_valida on public.asistencia_entrenamiento;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'asistencia_entrenamiento'
      and column_name = 'estado'
  ) then
    alter table public.asistencia_entrenamiento drop column estado;
  end if;
end;
$$;

comment on table public.asistencia_entrenamiento is
  'Marca de asistencia de un jugador del plantel en una sesión. Sin fila, está sin cargar.';
comment on column public.asistencia_entrenamiento.presencia is
  'presente o ausente.';
comment on column public.asistencia_entrenamiento.participacion is
  'Solo si presente: normal, diferenciado o no_entreno. Null si ausente.';
comment on column public.asistencia_entrenamiento.justificada is
  'Solo si ausente: true = justificado, false = sin justificar. En presente: false o null.';
comment on column public.asistencia_entrenamiento.nota is
  'Opcional. Válida con Presente o Ausente.';

-- ---------------------------------------------------------------------------
-- Trigger: mismas reglas (plantel + no suspendida); columnas nuevas.
-- ---------------------------------------------------------------------------

create or replace function interno.asistencia_entrenamiento_valida()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_suspendida boolean;
  v_division_anio uuid;
begin
  select s.suspendida, s.division_anio_id
    into v_suspendida, v_division_anio
  from public.sesion_entrenamiento s
  where s.id = new.sesion_id
    and s.club_id = new.club_id;

  if v_division_anio is null then
    raise exception 'La sesión no es de este club'
      using errcode = 'P0001';
  end if;

  if v_suspendida then
    raise exception 'No se pasa asistencia de una sesión suspendida'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.plantel_jugador p
    where p.division_anio_id = v_division_anio
      and p.club_id = new.club_id
      and p.persona_id = new.persona_id
  ) then
    raise exception 'La asistencia es solo de jugadores del plantel'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

comment on function interno.asistencia_entrenamiento_valida() is
  'Exige un jugador del plantel y una sesión que no esté suspendida.';

drop trigger if exists asistencia_entrenamiento_valida on public.asistencia_entrenamiento;
create trigger asistencia_entrenamiento_valida
  before insert or update of sesion_id, club_id, persona_id, presencia, participacion, justificada, nota
  on public.asistencia_entrenamiento
  for each row
  execute function interno.asistencia_entrenamiento_valida();
