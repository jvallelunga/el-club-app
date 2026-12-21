-- RLS de las rutinas para ratos libres por posición de juego (#186).
-- Ver o gestionar una rutina de varias divisiones-año exige el permiso en cada
-- una, o a nivel club. Entre clubes no se filtra nada. Sin permiso no se lee.
-- Corre dentro de una transacción que hace rollback. No deja datos atrás.

begin;

create temporary table _t (
  clave text primary key,
  id uuid not null
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated',
  'authenticated', email, crypt('no-se-usa', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', nombre), now(), now(), '', '', '', ''
from (
  values
    ('rpos-admin@ejemplo.test', 'Admin Uno'),
    ('rpos-otro@ejemplo.test', 'Admin Otro'),
    ('rpos-m17@ejemplo.test', 'Entrenador M17'),
    ('rpos-ambas@ejemplo.test', 'Entrenador ambas'),
    ('rpos-ver@ejemplo.test', 'Solo Ver M17'),
    ('rpos-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'rpos-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'rpos-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'rpos-otro@ejemplo.test';
insert into _t select 'm17', id from public.usuario where email = 'rpos-m17@ejemplo.test';
insert into _t select 'ambas', id from public.usuario where email = 'rpos-ambas@ejemplo.test';
insert into _t select 'ver', id from public.usuario where email = 'rpos-ver@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'rpos-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('rpos-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('rpos-otro', 'Club Deportivo Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'rpos-uno';
insert into _t select 'club_otro', id from public.club where slug = 'rpos-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Rpos Rugby', 'rugby'), ('Rpos Hockey', 'hockey');
insert into _t select 'rugby', id from public.deporte where nombre = 'Rpos Rugby';
insert into _t select 'hockey', id from public.deporte where nombre = 'Rpos Hockey';

insert into public.posicion_de_juego (deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'rugby'), 'Wing', 1),
  ((select id from _t where clave = 'rugby'), 'Centro', 2),
  ((select id from _t where clave = 'rugby'), 'Apertura', 3),
  ((select id from _t where clave = 'hockey'), 'Delantero', 1);
insert into _t select 'pos_wing', id from public.posicion_de_juego
  where nombre = 'Wing' and deporte_id = (select id from _t where clave = 'rugby');
insert into _t select 'pos_centro', id from public.posicion_de_juego
  where nombre = 'Centro' and deporte_id = (select id from _t where clave = 'rugby');
insert into _t select 'pos_apertura', id from public.posicion_de_juego
  where nombre = 'Apertura' and deporte_id = (select id from _t where clave = 'rugby');
insert into _t select 'pos_delantero', id from public.posicion_de_juego
  where nombre = 'Delantero' and deporte_id = (select id from _t where clave = 'hockey');

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'hockey')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M17', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M19', 2),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'hockey'), 'Hockey', 3);
insert into _t select 'div17', id from public.division
  where nombre = 'M17' and club_id = (select id from _t where clave = 'club');
insert into _t select 'div19', id from public.division
  where nombre = 'M19' and club_id = (select id from _t where clave = 'club');
insert into _t select 'div_hockey', id from public.division
  where nombre = 'Hockey' and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div17'),
   (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div19'),
   (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div_hockey'),
   (select id from _t where clave = 'hockey'), 2026);
insert into _t select 'da17', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17') and anio = 2026;
insert into _t select 'da19', id from public.division_anio
  where division_id = (select id from _t where clave = 'div19');
insert into _t select 'da_hockey', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_hockey');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div17'),
   (select id from _t where clave = 'rugby'), 2025);
insert into _t select 'da17_2025', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17') and anio = 2025;

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Entrenador', 'Diecisiete', 'rpos-m17', '1985-01-01', 'M',
   (select id from _t where clave = 'm17')),
  ((select id from _t where clave = 'club'), 'Entrenador', 'Ambas', 'rpos-ambas', '1985-01-01', 'M',
   (select id from _t where clave = 'ambas')),
  ((select id from _t where clave = 'club'), 'Solo', 'Ver', 'rpos-ver', '1985-01-01', 'F',
   (select id from _t where clave = 'ver')),
  ((select id from _t where clave = 'club'), 'Ana', 'Perez', 'rpos-ana', '2009-01-01', 'F', null),
  ((select id from _t where clave = 'club'), 'Leo', 'Diaz', 'rpos-leo', '2007-01-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Mia', 'Ruiz', 'rpos-mia', '2009-02-02', 'F', null),
  ((select id from _t where clave = 'club'), 'Sol', 'Vega', 'rpos-sol', '2007-03-03', 'F', null);
insert into _t select 'p_m17', id from public.persona where documento = 'rpos-m17';
insert into _t select 'p_ambas', id from public.persona where documento = 'rpos-ambas';
insert into _t select 'p_ver', id from public.persona where documento = 'rpos-ver';
insert into _t select 'p_ana', id from public.persona where documento = 'rpos-ana';
insert into _t select 'p_leo', id from public.persona where documento = 'rpos-leo';
insert into _t select 'p_mia', id from public.persona where documento = 'rpos-mia';
insert into _t select 'p_sol', id from public.persona where documento = 'rpos-sol';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'da17'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_ana')),
  ((select id from _t where clave = 'da17'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_mia')),
  ((select id from _t where clave = 'da19'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_leo')),
  ((select id from _t where clave = 'da19'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_sol')),
  ((select id from _t where clave = 'da17_2025'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_ana'));

insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ana'),
   (select id from _t where clave = 'rugby'), (select id from _t where clave = 'pos_wing')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ana'),
   (select id from _t where clave = 'rugby'), (select id from _t where clave = 'pos_centro')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_leo'),
   (select id from _t where clave = 'rugby'), (select id from _t where clave = 'pos_wing')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_mia'),
   (select id from _t where clave = 'rugby'), (select id from _t where clave = 'pos_apertura'));

-- Mia sigue anotada en el plantel, con exclusión activa de este año.
insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
values (
  (select id from _t where clave = 'da17'),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'p_mia'),
  'Se fue del club'
);

insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Rpos Entrenador', 'Plan de su división-año.', 'division_anio',
   array['entrenamientos.ver_plan', 'entrenamientos.gestionar_plan']::text[]),
  ((select id from _t where clave = 'club'), 'Rpos Solo ver', 'Ve el plan, no arma.', 'division_anio',
   array['entrenamientos.ver_plan']::text[]);
insert into _t select 'rol_rpos', id from public.rol where nombre = 'Rpos Entrenador';
insert into _t select 'rol_ver', id from public.rol where nombre = 'Rpos Solo ver';

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_m17'),
   (select id from _t where clave = 'rol_rpos'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_rpos'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_rpos'), (select id from _t where clave = 'da19'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ver'),
   (select id from _t where clave = 'rol_ver'), (select id from _t where clave = 'da17'), '2026-01-01');

grant select, insert on _t to authenticated;

create or replace function pg_temp.entrar(p_clave text)
returns void
language plpgsql
as $$
declare
  v_id uuid;
begin
  select id into strict v_id from _t where clave = p_clave;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_id::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated')::text,
    true
  );
end;
$$;

create or replace function pg_temp.salir()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', session_user::text, true);
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

create or replace function pg_temp.armar_rutina_posicion(p_con_m19 boolean)
returns uuid
language plpgsql
as $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_objetivo (rutina_id, club_id, orden, texto)
  values (v_rutina, pg_temp.id('club'), 1, 'Mejorar el pase');
  insert into public.rutina_ratos_libres_fila (
    rutina_id, club_id, orden, bloque, minutos, intensidad, objetivo, actividad, puntos
  ) values (
    v_rutina, pg_temp.id('club'), 1, 'HÁBITOS', 15, 'MEDIA',
    'Pasar con precisión', 'Pases cortos', 'Mirar al receptor'
  );
  insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('da17'));
  insert into public.rutina_ratos_libres_posicion (rutina_id, club_id, posicion_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('pos_wing'));
  insert into public.rutina_ratos_libres_alcanzado (rutina_id, persona_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('da17'));
  insert into public.rutina_ratos_libres_jugador_posicion (rutina_id, persona_id, club_id, posicion_id)
  values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('pos_wing'));
  if p_con_m19 then
    insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('club'), pg_temp.id('da19'));
    insert into public.rutina_ratos_libres_alcanzado (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_leo'), pg_temp.id('club'), pg_temp.id('da19'));
    insert into public.rutina_ratos_libres_jugador_posicion (rutina_id, persona_id, club_id, posicion_id)
    values (v_rutina, pg_temp.id('p_leo'), pg_temp.id('club'), pg_temp.id('pos_wing'));
  end if;
  return v_rutina;
end;
$$;

-- El Admin arma una rutina de Wing para M17 y M19.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  v_rutina := pg_temp.armar_rutina_posicion(true);
  insert into _t values ('rutina_ambas', v_rutina);
  select count(*) into v_n from public.rutina_ratos_libres where id = v_rutina;
  if v_n <> 1 then
    raise exception 'El Admin debería ver la rutina, vio %', v_n;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rutina_ratos_libres'
      and column_name in ('fecha', 'sesion_id')
  ) then
    raise exception 'La rutina no lleva fecha ni sesión';
  end if;
  select count(*) into v_n
  from public.rutina_ratos_libres_jugador_posicion
  where rutina_id = v_rutina and persona_id = pg_temp.id('p_ana')
    and posicion_id = pg_temp.id('pos_wing');
  if v_n <> 1 then
    raise exception 'Debería quedar a qué posición de Ana corresponde, vio %', v_n;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rutina_ratos_libres_jugador_posicion'
      and column_name in ('principal', 'es_principal')
  ) then
    raise exception 'No se marca un principal';
  end if;
end $$;
select pg_temp.salir();

grant select on _t to authenticated;

select pg_temp.entrar('ambas');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres where id = pg_temp.id('rutina_ambas');
  if v_n <> 1 then
    raise exception 'Quien tiene el permiso en M17 y M19 debería ver la rutina, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('m17');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres where id = pg_temp.id('rutina_ambas');
  if v_n <> 0 then
    raise exception 'Sin permiso en M19 no debería ver la rutina conjunta, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('ver');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres where id = pg_temp.id('rutina_ambas');
  if v_n <> 0 then
    raise exception 'Solo ver M17 no alcanza para la rutina conjunta, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres where tipo = 'posiciones';
  if v_n <> 0 then
    raise exception 'Otro club no debería ver rutinas, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('nadie');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres;
  if v_n <> 0 then
    raise exception 'Sin rol no debería ver rutinas, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('m17');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  v_rutina := pg_temp.armar_rutina_posicion(false);

  select count(*) into v_n from public.rutina_ratos_libres where id = v_rutina;
  if v_n <> 1 then
    raise exception 'El entrenador de M17 debería ver su rutina, vio %', v_n;
  end if;

  begin
    insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('club'), pg_temp.id('da19'));
    raise exception 'No debería sumar M19 sin permiso en esa división-año';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

-- Un excluido de este año no entra.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('da17'));
  insert into public.rutina_ratos_libres_posicion (rutina_id, club_id, posicion_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('pos_apertura'));
  begin
    insert into public.rutina_ratos_libres_alcanzado (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_mia'), pg_temp.id('club'), pg_temp.id('da17'));
    raise exception 'No debería alcanzar a un jugador excluido';
  exception
    when others then
      if sqlerrm not like '%plantel%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Quien no tiene esa posición no entra.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('da19'));
  insert into public.rutina_ratos_libres_posicion (rutina_id, club_id, posicion_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('pos_wing'));
  begin
    insert into public.rutina_ratos_libres_alcanzado (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_sol'), pg_temp.id('club'), pg_temp.id('da19'));
    raise exception 'No debería alcanzar a quien no tiene esa posición de juego';
  exception
    when others then
      if sqlerrm not like '%posición de juego%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Un jugador de un año pasado no entra.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  begin
    insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('club'), pg_temp.id('da17_2025'));
    raise exception 'No debería armar la rutina con una división de un año pasado';
  exception
    when others then
      if sqlerrm not like '%año en curso%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Divisiones de otro deporte no entran.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('da17'));
  begin
    insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('club'), pg_temp.id('da_hockey'));
    raise exception 'No debería mezclar deportes en la misma rutina';
  exception
    when others then
      if sqlerrm not like '%deporte%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Una posición de otro deporte no entra.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id, tipo)
  values (pg_temp.id('club'), 'posiciones')
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_division (rutina_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('club'), pg_temp.id('da17'));
  begin
    insert into public.rutina_ratos_libres_posicion (rutina_id, club_id, posicion_id)
    values (v_rutina, pg_temp.id('club'), pg_temp.id('pos_delantero'));
    raise exception 'No debería guardar una posición de otro deporte';
  exception
    when others then
      if sqlerrm not like '%deporte%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

select pg_temp.entrar('ver');
do $$
begin
  begin
    insert into public.rutina_ratos_libres (club_id, tipo)
    values (pg_temp.id('club'), 'posiciones');
    raise exception 'Solo ver no debería crear una rutina';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

-- Quien no gestiona M19 no puede sumar posiciones ni coincidencias a la rutina conjunta.
select pg_temp.entrar('m17');
do $$
begin
  begin
    insert into public.rutina_ratos_libres_posicion (rutina_id, club_id, posicion_id)
    values (pg_temp.id('rutina_ambas'), pg_temp.id('club'), pg_temp.id('pos_centro'));
    raise exception 'Sin permiso en M19 no debería sumar una posición a la rutina conjunta';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
  begin
    insert into public.rutina_ratos_libres_jugador_posicion (rutina_id, persona_id, club_id, posicion_id)
    values (
      pg_temp.id('rutina_ambas'),
      pg_temp.id('p_ana'),
      pg_temp.id('club'),
      pg_temp.id('pos_wing')
    );
    raise exception 'Sin permiso en M19 no debería sumar una coincidencia a la rutina conjunta';
  exception
    when unique_violation then
      raise exception 'Sin permiso en M19 debería frenar por RLS, no por unicidad';
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

-- El mismo jugador en dos divisiones: una fila de coincidencia por posición.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
  values (pg_temp.id('da19'), pg_temp.id('club'), pg_temp.id('p_ana'));

  v_rutina := pg_temp.armar_rutina_posicion(true);
  insert into public.rutina_ratos_libres_alcanzado (rutina_id, persona_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('da19'));
  select count(*) into v_n
  from public.rutina_ratos_libres_jugador_posicion
  where rutina_id = v_rutina and persona_id = pg_temp.id('p_ana')
    and posicion_id = pg_temp.id('pos_wing');
  if v_n <> 1 then
    raise exception 'La coincidencia de Ana tiene que quedar una sola vez, vio %', v_n;
  end if;
  delete from public.rutina_ratos_libres where id = v_rutina;
  delete from public.plantel_jugador
  where division_anio_id = pg_temp.id('da19')
    and persona_id = pg_temp.id('p_ana');
end $$;
select pg_temp.salir();

select 'ok: rutina-por-posicion-de-juego-rls';

rollback;
