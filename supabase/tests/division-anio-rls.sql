-- Pruebas de RLS de división-año y del plantel vacío (#120).
-- El Admin materializa un año de su división, lo lee y no puede el de otro
-- club. El año es único por división. Al borrar la división se van sus años
-- y el plantel. El plantel se puede leer (para candidatos) pero authenticated
-- no puede insertar: el alta no está concedida.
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
    ('danio-super@ejemplo.test', 'Super'),
    ('danio-admin@ejemplo.test', 'Admin Uno'),
    ('danio-otro@ejemplo.test', 'Admin Otro'),
    ('danio-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'danio-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'danio-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'danio-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'danio-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'danio-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('danio-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('danio-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'danio-uno';
insert into _t select 'club_otro', id from public.club where slug = 'danio-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Danio Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Danio Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.socio (club_id, nombre, apellido, documento, nacimiento, sexo)
values (
  (select id from _t where clave = 'club'),
  'Tomi', 'Álvarez', '30111222', '2016-04-02', 'M'
);
insert into _t select 'socio', id from public.socio where documento = '30111222';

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
  perform set_config('role', 'postgres', true);
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

-- Divisiones de base, como el dueño de la tabla. No escribimos _t como authenticated.
insert into public.division (club_id, deporte_id, nombre, orden)
values
  (pg_temp.id('club'), pg_temp.id('rugby'), 'Los Charitos', 1),
  (pg_temp.id('club_otro'), pg_temp.id('rugby'), 'Ajenos', 1);
insert into _t select 'division', id from public.division where nombre = 'Los Charitos';
insert into _t select 'div_otro', id from public.division where nombre = 'Ajenos';

-- El Admin materializa el año en curso y uno pasado, los lee, y no repite el año.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_n int;
begin
  insert into public.division_anio (division_id, club_id, deporte_id, anio)
  values (pg_temp.id('division'), pg_temp.id('club'), pg_temp.id('rugby'), 2026)
  returning id into strict v_id;

  insert into public.division_anio (division_id, club_id, deporte_id, anio)
  values (pg_temp.id('division'), pg_temp.id('club'), pg_temp.id('rugby'), 2025);

  select count(*) into v_n from public.division_anio
  where division_id = pg_temp.id('division');
  if v_n <> 2 then
    raise exception 'El Admin debería leer los años de su división, vio %', v_n;
  end if;

  begin
    insert into public.division_anio (division_id, club_id, deporte_id, anio)
    values (pg_temp.id('division'), pg_temp.id('club'), pg_temp.id('rugby'), 2026);
    raise exception 'No debería repetirse el año en la misma división';
  exception
    when unique_violation then null;
  end;

  begin
    insert into public.division_anio (division_id, club_id, deporte_id, anio)
    values (pg_temp.id('division'), pg_temp.id('club'), pg_temp.id('rugby'), 1800);
    raise exception 'Un año fuera de 1900–2100 no debería guardarse';
  exception
    when check_violation then null;
  end;

  -- No materializa una división de otro club.
  begin
    insert into public.division_anio (division_id, club_id, deporte_id, anio)
    values (pg_temp.id('div_otro'), pg_temp.id('club_otro'), pg_temp.id('rugby'), 2026);
    raise exception 'El Admin no debería crear una división-año en otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%viola%' then
        raise;
      end if;
  end;

  -- El plantel se lee (vacío) y no se puede anotar desde authenticated.
  select count(*) into v_n from public.plantel_jugador
  where division_anio_id = v_id;
  if v_n <> 0 then
    raise exception 'El plantel debería nacer vacío, hay %', v_n;
  end if;

  begin
    insert into public.plantel_jugador (division_anio_id, club_id, socio_id)
    values (v_id, pg_temp.id('club'), pg_temp.id('socio'));
    raise exception 'Authenticated no debería poder anotar al plantel';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.salir();
insert into _t
select 'anio', id from public.division_anio
where division_id = pg_temp.id('division') and anio = 2026;

-- Como dueño de la tabla se puede dejar a alguien en el plantel, y el Admin lo ve.
insert into public.plantel_jugador (division_anio_id, club_id, socio_id)
values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'));

select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.plantel_jugador
  where division_anio_id = pg_temp.id('anio') and socio_id = pg_temp.id('socio');
  if v_n <> 1 then
    raise exception 'El Admin debería ver quién está en el plantel de su club, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- El Admin de otro club no lee años ni plantel de este club.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.division_anio where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver estas división-año, vio %', v_n;
  end if;

  select count(*) into v_n from public.plantel_jugador where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver este plantel, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Alguien sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.division_anio) then
    raise exception 'Alguien sin rol no debería ver división-año';
  end if;
  if exists (select 1 from public.plantel_jugador) then
    raise exception 'Alguien sin rol no debería ver planteles';
  end if;
end;
$$;
select pg_temp.salir();

-- El Super Admin materializa en cualquier club.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.division_anio (division_id, club_id, deporte_id, anio)
  values (pg_temp.id('div_otro'), pg_temp.id('club_otro'), pg_temp.id('rugby'), 2026);

  select count(*) into v_n from public.division_anio
  where club_id in (pg_temp.id('club'), pg_temp.id('club_otro'));
  if v_n < 3 then
    raise exception 'El Super Admin debería ver división-año de todos los clubes, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Borrar la división se lleva sus años y el plantel (cascada, como el Admin).
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  delete from public.division where id = pg_temp.id('division');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar su división';
  end if;

  select count(*) into v_n from public.division_anio
  where division_id = pg_temp.id('division');
  if v_n <> 0 then
    raise exception 'Al borrar la división deberían irse sus años, quedaron %', v_n;
  end if;

  select count(*) into v_n from public.plantel_jugador
  where division_anio_id = pg_temp.id('anio');
  if v_n <> 0 then
    raise exception 'Al borrar la división debería irse el plantel, quedaron %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

select 'Pruebas de RLS de división-año: ok' as resultado;

rollback;
