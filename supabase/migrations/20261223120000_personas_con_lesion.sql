-- Personas al alcance de quien ve lesiones (#243).
--
-- Un rol con `lesiones.ver` y sin `personas.ver` ya leía las lesiones de su
-- alcance, pero no a quién pertenecen: `persona` y `plantel_jugador` exigen
-- otros permisos. Esta función le da el nombre y el plantel de esas Personas, y
-- nada más: el documento y el contacto siguen atados a `personas.ver`.

create or replace function public.personas_con_lesion(p_club_id uuid)
returns table (
  persona_id uuid,
  apellido text,
  nombre text,
  division_anio_id uuid,
  anio integer,
  deporte_id uuid,
  deporte text,
  division_id uuid,
  division text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    p.id,
    p.apellido,
    p.nombre,
    da.id,
    da.anio::integer,
    de.id,
    de.nombre,
    di.id,
    di.nombre
  from public.persona p
  left join public.plantel_jugador pj
    on pj.persona_id = p.id
   and pj.club_id = p.club_id
   and interno.tiene_permiso(p.club_id, 'lesiones.ver', pj.division_anio_id)
  left join public.division_anio da on da.id = pj.division_anio_id
  left join public.division di on di.id = da.division_id
  left join public.deporte de on de.id = da.deporte_id
  where p.club_id = p_club_id
    and exists (
      select 1
      from public.lesion l
      where l.club_id = p.club_id
        and l.persona_id = p.id
    )
    and interno.tiene_permiso_sobre_persona(p.club_id, p.id, 'lesiones.ver')
  order by p.apellido, p.nombre, p.id;
$$;

comment on function public.personas_con_lesion(uuid) is
  'Nombre y plantel de las Personas con alguna lesión al alcance de lesiones.ver, sin documento ni contacto (#243).';

revoke all on function public.personas_con_lesion(uuid) from public, anon;
grant execute on function public.personas_con_lesion(uuid) to authenticated, service_role;

-- Para abrir la ficha de lesiones, la app busca en qué plantel está la Persona.
drop policy if exists plantel_jugador_select on public.plantel_jugador;
create policy plantel_jugador_select on public.plantel_jugador
  for select
  to authenticated
  using (
    interno.tiene_permiso(club_id, 'divisiones_anio.ver', division_anio_id)
    or interno.tiene_permiso(club_id, 'lesiones.ver', division_anio_id)
  );
