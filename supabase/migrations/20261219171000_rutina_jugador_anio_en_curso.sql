-- Rutinas (#185): el jugador tiene que ser del plantel del año en curso.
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
  return new;
end;
$$;

revoke all on function interno.rutina_ratos_libres_jugador_valido() from public, anon, authenticated;
