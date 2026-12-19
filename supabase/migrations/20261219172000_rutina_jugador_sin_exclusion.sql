-- Rutinas (#185): el jugador tiene que estar en el plantel actual, sin
-- exclusión activa de esa división-año. La exclusión vive en
-- exclusion_jugador, aparte del plantel. El arrastre del año anterior no
-- saca a quien ya está en este plantel (reincorporado o sumado).
--
-- La lectura de exclusion_jugador es solo del Admin. El trigger es
-- security definer. Quien arma la rutina consulta las exclusiones activas
-- por RPC, con gestionar_plan o ver la división-año.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create or replace function interno.rutina_ratos_libres_jugador_valido()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into v_anio
  from public.division_anio
  where id = new.division_anio_id and club_id = new.club_id;
  if v_anio is null then
    raise exception 'El jugador tiene que estar en el plantel de esa división-año'
      using errcode = 'P0001';
  end if;
  if v_anio <> extract(year from current_date) then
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
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_jugador_valido() from public, anon, authenticated;

create or replace function public.exclusiones_activas_de_divisiones(
  p_club_id uuid,
  p_division_anio_ids uuid[]
)
returns table (division_anio_id uuid, persona_id uuid)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select e.division_anio_id, e.persona_id
  from public.exclusion_jugador e
  where e.club_id = p_club_id
    and e.division_anio_id = any (p_division_anio_ids)
    and e.reincorporado_en is null
    and (
      interno.tiene_permiso(e.club_id, 'entrenamientos.gestionar_plan', e.division_anio_id)
      or interno.tiene_permiso(e.club_id, 'divisiones_anio.ver', e.division_anio_id)
    );
$$;

revoke all on function public.exclusiones_activas_de_divisiones(uuid, uuid[]) from public, anon;
grant execute on function public.exclusiones_activas_de_divisiones(uuid, uuid[])
  to authenticated, service_role;
