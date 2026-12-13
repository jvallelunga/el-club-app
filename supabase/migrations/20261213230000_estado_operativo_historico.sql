-- Badge operativo en fechas pasadas (#146, parte de #129).
-- Una lesión que hoy tiene el alta sigue dando badge en las fechas en que estaba
-- activa (fecha_inicio <= fecha < fecha_alta_real). El estado de ese día se
-- reconstruye de lesion_evolucion: último cambio a reposo_total/diferenciado hasta
-- esa fecha; si todos son posteriores (lesión cargada con inicio pasado), el primero;
-- sin evolución, el estado actual. Espejo de estadoDeLesionEnFecha (src/dominio/lesiones.ts).
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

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
    x.persona_id,
    case
      when bool_or(x.estado_en_fecha = 'reposo_total') then 'reposo_total'
      else 'diferenciado'
    end as estado
  from (
    select
      l.persona_id,
      l.club_id,
      coalesce(
        (select e.estado_nuevo
           from public.lesion_evolucion e
          where e.lesion_id = l.id
            and e.estado_nuevo in ('reposo_total', 'diferenciado')
            and (e.fecha_hora at time zone 'UTC')::date <= p_fecha
          order by e.fecha_hora desc, e.id desc
          limit 1),
        (select e.estado_nuevo
           from public.lesion_evolucion e
          where e.lesion_id = l.id
            and e.estado_nuevo in ('reposo_total', 'diferenciado')
          order by e.fecha_hora asc, e.id asc
          limit 1),
        case when l.estado <> 'alta' then l.estado end
      ) as estado_en_fecha
    from public.lesion l
    where l.club_id = p_club_id
      and l.persona_id = any (p_persona_ids)
      and l.fecha_inicio <= p_fecha
      and (l.fecha_alta_real is null or p_fecha < l.fecha_alta_real)
      and (
        interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'divisiones_anio.ver')
        or interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'entrenamientos.ver')
        or interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'lesiones.ver')
      )
  ) x
  where x.estado_en_fecha is not null
  group by x.persona_id;
$$;

revoke all on function public.estado_operativo_personas(uuid, uuid[], date) from public, anon;
grant execute on function public.estado_operativo_personas(uuid, uuid[], date)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Evolución con solo lesiones.gestionar (#147): agregar una nota, cambiar el
-- estado o dar el alta no exige lesiones.ver. Como el UPDATE necesita leer la
-- fila (RLS de select = lesiones.ver), la lectura de la lesión para gestionarla y
-- el guardado de la evolución pasan por funciones que verifican lesiones.gestionar.
-- ---------------------------------------------------------------------------

create or replace function public.lesion_para_gestion(p_club_id uuid, p_lesion_id uuid)
returns setof public.lesion
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select l.*
  from public.lesion l
  where l.id = p_lesion_id
    and l.club_id = p_club_id
    and interno.tiene_permiso_sobre_persona(l.club_id, l.persona_id, 'lesiones.gestionar');
$$;

create or replace function public.guardar_evolucion_lesion(
  p_club_id uuid,
  p_lesion_id uuid,
  p_fecha_hora timestamptz,
  p_estado_anterior text,
  p_estado_nuevo text,
  p_fecha_alta_real date,
  p_nota text
)
returns void
language plpgsql
volatile
security definer
set search_path = pg_catalog, public
as $$
declare
  v_persona uuid;
begin
  select l.persona_id into v_persona
  from public.lesion l
  where l.id = p_lesion_id and l.club_id = p_club_id;

  if v_persona is null
     or not interno.tiene_permiso_sobre_persona(p_club_id, v_persona, 'lesiones.gestionar') then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;

  if p_estado_nuevo is not null then
    update public.lesion
       set estado = p_estado_nuevo,
           fecha_alta_real = p_fecha_alta_real
     where id = p_lesion_id and club_id = p_club_id;
  end if;

  insert into public.lesion_evolucion (
    club_id, lesion_id, persona_id, fecha_hora, autor_id, estado_anterior, estado_nuevo, nota
  )
  values (
    p_club_id, p_lesion_id, v_persona, p_fecha_hora, auth.uid(),
    p_estado_anterior, p_estado_nuevo, p_nota
  );
end;
$$;

revoke all on function public.lesion_para_gestion(uuid, uuid) from public, anon;
grant execute on function public.lesion_para_gestion(uuid, uuid) to authenticated, service_role;
revoke all on function public.guardar_evolucion_lesion(uuid, uuid, timestamptz, text, text, date, text)
  from public, anon;
grant execute on function public.guardar_evolucion_lesion(uuid, uuid, timestamptz, text, text, date, text)
  to authenticated, service_role;
