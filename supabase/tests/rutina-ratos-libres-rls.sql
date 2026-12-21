-- RLS de las rutinas para ratos libres (#185).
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
    ('rutina-admin@ejemplo.test', 'Admin Uno'),
    ('rutina-otro@ejemplo.test', 'Admin Otro'),
    ('rutina-m17@ejemplo.test', 'Entrenador M17'),
    ('rutina-ambas@ejemplo.test', 'Entrenador ambas'),
    ('rutina-ver@ejemplo.test', 'Solo Ver M17'),
    ('rutina-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'rutina-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'rutina-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'rutina-otro@ejemplo.test';
insert into _t select 'm17', id from public.usuario where email = 'rutina-m17@ejemplo.test';
insert into _t select 'ambas', id from public.usuario where email = 'rutina-ambas@ejemplo.test';
insert into _t select 'ver', id from public.usuario where email = 'rutina-ver@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'rutina-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('rutina-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('rutina-otro', 'Club Deportivo Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'rutina-uno';
insert into _t select 'club_otro', id from public.club where slug = 'rutina-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Rutina Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Rutina Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M17', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M19', 2);
insert into _t select 'div17', id from public.division
  where nombre = 'M17' and club_id = (select id from _t where clave = 'club');
insert into _t select 'div19', id from public.division
  where nombre = 'M19' and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div17'),
   (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div19'),
   (select id from _t where clave = 'rugby'), 2026);
insert into _t select 'da17', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17') and anio = 2026;
insert into _t select 'da19', id from public.division_anio
  where division_id = (select id from _t where clave = 'div19');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div17'),
   (select id from _t where clave = 'rugby'), 2025);
insert into _t select 'da17_2025', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17') and anio = 2025;

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Entrenador', 'Diecisiete', 'rutina-m17', '1985-01-01', 'M',
   (select id from _t where clave = 'm17')),
  ((select id from _t where clave = 'club'), 'Entrenador', 'Ambas', 'rutina-ambas', '1985-01-01', 'M',
   (select id from _t where clave = 'ambas')),
  ((select id from _t where clave = 'club'), 'Solo', 'Ver', 'rutina-ver', '1985-01-01', 'F',
   (select id from _t where clave = 'ver')),
  ((select id from _t where clave = 'club'), 'Ana', 'Perez', 'rutina-ana', '2009-01-01', 'F', null),
  ((select id from _t where clave = 'club'), 'Leo', 'Diaz', 'rutina-leo', '2007-01-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Mia', 'Ruiz', 'rutina-mia', '2009-02-02', 'F', null);
insert into _t select 'p_m17', id from public.persona where documento = 'rutina-m17';
insert into _t select 'p_ambas', id from public.persona where documento = 'rutina-ambas';
insert into _t select 'p_ver', id from public.persona where documento = 'rutina-ver';
insert into _t select 'p_ana', id from public.persona where documento = 'rutina-ana';
insert into _t select 'p_leo', id from public.persona where documento = 'rutina-leo';
insert into _t select 'p_mia', id from public.persona where documento = 'rutina-mia';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'da17'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_ana')),
  ((select id from _t where clave = 'da17'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_mia')),
  ((select id from _t where clave = 'da19'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_leo')),
  ((select id from _t where clave = 'da17_2025'), (select id from _t where clave = 'club'),
   (select id from _t where clave = 'p_ana'));

-- Mia sigue anotada en el plantel, con exclusión activa de este año.
insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
values (
  (select id from _t where clave = 'da17'),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'p_mia'),
  'Se fue del club'
);

-- Ana arrastra la exclusión de 2025 y está en el plantel de 2026.
insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
values (
  (select id from _t where clave = 'da17_2025'),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'p_ana'),
  'No quiso jugar'
);

insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Rutina Entrenador', 'Plan de su división-año.', 'division_anio',
   array['entrenamientos.ver_plan', 'entrenamientos.gestionar_plan']::text[]),
  ((select id from _t where clave = 'club'), 'Rutina Solo ver', 'Ve el plan, no arma.', 'division_anio',
   array['entrenamientos.ver_plan']::text[]);
insert into _t select 'rol_rutina', id from public.rol where nombre = 'Rutina Entrenador';
insert into _t select 'rol_ver', id from public.rol where nombre = 'Rutina Solo ver';

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_m17'),
   (select id from _t where clave = 'rol_rutina'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_rutina'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_rutina'), (select id from _t where clave = 'da19'), '2026-01-01'),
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

create or replace function pg_temp.armar_rutina(p_con_m19 boolean)
returns uuid
language plpgsql
as $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id)
  values (pg_temp.id('club'))
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_objetivo (rutina_id, club_id, orden, texto)
  values (v_rutina, pg_temp.id('club'), 1, 'Mejorar el pase');
  insert into public.rutina_ratos_libres_fila (
    rutina_id, club_id, orden, bloque, minutos, intensidad, objetivo, actividad, puntos
  ) values (
    v_rutina, pg_temp.id('club'), 1, 'HÁBITOS', 15, 'MEDIA',
    'Pasar con precisión', 'Pases cortos', 'Mirar al receptor'
  );
  insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('da17'));
  if p_con_m19 then
    insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_leo'), pg_temp.id('club'), pg_temp.id('da19'));
  end if;
  return v_rutina;
end;
$$;

-- El Admin arma una rutina de Ana (M17) y Leo (M19).
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  v_rutina := pg_temp.armar_rutina(true);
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
end $$;
select pg_temp.salir();

grant select on _t to authenticated;

-- El entrenador de ambas divisiones ve la rutina conjunta.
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

-- El entrenador solo de M17 no ve la rutina conjunta.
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

-- Quien solo ve M17 tampoco ve la rutina conjunta.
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

-- El Admin del otro club no ve nada.
select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rutina_ratos_libres;
  if v_n <> 0 then
    raise exception 'Otro club no debería ver rutinas, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- Sin rol no ve.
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

-- El entrenador de M17 arma una rutina solo de Ana.
select pg_temp.entrar('m17');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  v_rutina := pg_temp.armar_rutina(false);

  select count(*) into v_n from public.rutina_ratos_libres where id = v_rutina;
  if v_n <> 1 then
    raise exception 'El entrenador de M17 debería ver su rutina, vio %', v_n;
  end if;

  begin
    insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_leo'), pg_temp.id('club'), pg_temp.id('da19'));
    raise exception 'No debería sumar un jugador de M19 sin permiso en esa división-año';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

-- Un excluido de este año no entra, aunque siga una fila en el plantel.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id)
  values (pg_temp.id('club'))
  returning id into v_rutina;
  begin
    insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_mia'), pg_temp.id('club'), pg_temp.id('da17'));
    raise exception 'No debería armar la rutina con un jugador excluido';
  exception
    when others then
      if sqlerrm not like '%plantel%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Quien arrastra la exclusión del año anterior y está en este plantel sí entra.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
  v_n integer;
begin
  insert into public.rutina_ratos_libres (club_id)
  values (pg_temp.id('club'))
  returning id into v_rutina;
  insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
  values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('da17'));
  select count(*) into v_n
  from public.rutina_ratos_libres_jugador
  where rutina_id = v_rutina and persona_id = pg_temp.id('p_ana');
  if v_n <> 1 then
    raise exception 'Quien arrastra y está en el plantel actual debería entrar, vio %', v_n;
  end if;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Un jugador de un año pasado no entra en la rutina.
select pg_temp.entrar('admin');
do $$
declare
  v_rutina uuid;
begin
  insert into public.rutina_ratos_libres (club_id)
  values (pg_temp.id('club'))
  returning id into v_rutina;
  begin
    insert into public.rutina_ratos_libres_jugador (rutina_id, persona_id, club_id, division_anio_id)
    values (v_rutina, pg_temp.id('p_ana'), pg_temp.id('club'), pg_temp.id('da17_2025'));
    raise exception 'No debería armar la rutina con el plantel de un año pasado';
  exception
    when others then
      if sqlerrm not like '%año en curso%' then
        raise;
      end if;
  end;
  delete from public.rutina_ratos_libres where id = v_rutina;
end $$;
select pg_temp.salir();

-- Quien solo ve no arma.
select pg_temp.entrar('ver');
do $$
begin
  begin
    insert into public.rutina_ratos_libres (club_id)
    values (pg_temp.id('club'));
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

select 'ok: rutina-ratos-libres-rls';

rollback;
