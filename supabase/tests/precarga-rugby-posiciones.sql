-- Precarga de posiciones de juego para Rugby y «Rugby …» (#92).
-- No toca un deporte que solo contiene rugby en el medio, ni uno borrado.
-- Si ya hay posiciones, suma las que faltan sin repetir nombres.
-- Una segunda aplicación no inserta nada. Rollback al final.

begin;

insert into public.deporte (nombre, icono) values
  ('Rugby', 'rugby'),
  ('Rugby Masculino', 'rugby'),
  ('Rugby Femenino', 'rugby'),
  ('Mini Rugby', 'rugby'),
  ('Hockey', 'hockey');

insert into public.deporte (nombre, icono, borrado_en)
values ('Rugby Borrado Precarga', 'rugby', now());

insert into public.posicion_de_juego (deporte_id, nombre, orden)
select id, 'Scrum', 1 from public.deporte where nombre = 'Rugby Femenino';

insert into public.posicion_de_juego (deporte_id, nombre, orden)
select id, 'Pilar', 1 from public.deporte where nombre = 'Rugby Masculino';

\i supabase/migrations/20261219190000_precarga_rugby_por_nombre.sql

do $$
declare
  v_nombres text[];
  v_n int;
begin
  select array_agg(p.nombre order by p.orden)
    into v_nombres
  from public.posicion_de_juego p
  join public.deporte d on d.id = p.deporte_id
  where d.nombre = 'Rugby';
  if v_nombres is distinct from array[
    'Pilar', 'Hooker', 'Segunda línea', 'Ala', 'Octavo',
    'Medio scrum', 'Apertura', 'Centro', 'Wing', 'Fullback'
  ] then
    raise exception 'Rugby tenía que quedar con las diez posiciones en orden, quedó %', v_nombres;
  end if;

  select array_agg(p.nombre order by p.orden)
    into v_nombres
  from public.posicion_de_juego p
  join public.deporte d on d.id = p.deporte_id
  where d.nombre = 'Rugby Masculino';
  if v_nombres is distinct from array[
    'Pilar', 'Hooker', 'Segunda línea', 'Ala', 'Octavo',
    'Medio scrum', 'Apertura', 'Centro', 'Wing', 'Fullback'
  ] then
    raise exception 'Rugby Masculino tenía que conservar Pilar y sumar el resto, quedó %', v_nombres;
  end if;

  select array_agg(p.nombre order by p.orden)
    into v_nombres
  from public.posicion_de_juego p
  join public.deporte d on d.id = p.deporte_id
  where d.nombre = 'Rugby Femenino';
  if v_nombres is distinct from array[
    'Scrum', 'Pilar', 'Hooker', 'Segunda línea', 'Ala', 'Octavo',
    'Medio scrum', 'Apertura', 'Centro', 'Wing', 'Fullback'
  ] then
    raise exception 'Rugby Femenino tenía que conservar Scrum y agregar las diez, quedó %', v_nombres;
  end if;

  select count(*) into v_n
  from public.posicion_de_juego p
  join public.deporte d on d.id = p.deporte_id
  where d.nombre in ('Mini Rugby', 'Hockey', 'Rugby Borrado Precarga');
  if v_n <> 0 then
    raise exception 'Mini Rugby, Hockey o el rugby borrado no tenían que precargarse';
  end if;
end $$;

\i supabase/migrations/20261219190000_precarga_rugby_por_nombre.sql

do $$
declare
  v_n int;
begin
  select count(*) into v_n
  from public.posicion_de_juego p
  join public.deporte d on d.id = p.deporte_id
  where d.nombre in ('Rugby', 'Rugby Masculino', 'Rugby Femenino');
  if v_n <> 31 then
    raise exception 'la segunda aplicación no tenía que insertar de nuevo, hay %', v_n;
  end if;
end $$;

rollback;
