-- Pruebas de RLS de las divisiones de un deporte del club (#111).
-- El Admin del club y el Super Admin crean, leen, editan, reordenan y borran
-- divisiones de ese club. El Admin de otro club y alguien sin rol no. Al
-- quitar el deporte del club, sus divisiones desaparecen (FK en cascada).
-- El nombre no se repite en el mismo deporte del club; en otro sí.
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
    ('div-super@ejemplo.test', 'Super'),
    ('div-admin@ejemplo.test', 'Admin Uno'),
    ('div-otro@ejemplo.test', 'Admin Otro'),
    ('div-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'div-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'div-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'div-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'div-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'div-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('div-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('div-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'div-uno';
insert into _t select 'club_otro', id from public.club where slug = 'div-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Div Rugby', 'rugby'), ('Div Hockey', 'hockey');
insert into _t select 'rugby', id from public.deporte where nombre = 'Div Rugby';
insert into _t select 'hockey', id from public.deporte where nombre = 'Div Hockey';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'hockey')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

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

-- El Admin crea dos divisiones, lee, edita, reordena y borra una.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_id uuid;
  v_orden int;
begin
  insert into public.division (club_id, deporte_id, nombre, orden, condicion)
  values (
    pg_temp.id('club'), pg_temp.id('rugby'), 'Los Charitos', 1,
    '{"conector":"Y","items":[]}'::jsonb
  )
  returning id into strict v_id;

  insert into public.division (club_id, deporte_id, nombre, orden, condicion)
  values (
    pg_temp.id('club'), pg_temp.id('rugby'), 'M18', 2,
    '{"conector":"Y","items":[{"campo":"edad","hasta":18}]}'::jsonb
  );

  select count(*) into v_n from public.division
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby');
  if v_n <> 2 then
    raise exception 'El Admin debería leer las divisiones de su deporte, vio %', v_n;
  end if;

  -- Condición vacía es válida; se puede editar nombre y condición.
  update public.division
  set nombre = 'Charitos', condicion = '{"conector":"Y","items":[{"campo":"edad","hasta":6}]}'::jsonb
  where club_id = pg_temp.id('club')
    and deporte_id = pg_temp.id('rugby')
    and nombre = 'Los Charitos';
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder editar una división';
  end if;

  -- Reordenar: intercambiar órdenes.
  update public.division set orden = 2
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby') and nombre = 'Charitos';
  update public.division set orden = 1
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby') and nombre = 'M18';
  select orden into v_orden from public.division
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby') and nombre = 'M18';
  if v_orden <> 1 then
    raise exception 'El Admin debería poder reordenar divisiones';
  end if;

  -- Nombre único en el mismo deporte del club (sin importar mayúsculas).
  begin
    insert into public.division (club_id, deporte_id, nombre, orden)
    values (pg_temp.id('club'), pg_temp.id('rugby'), 'm18', 3);
    raise exception 'No debería repetirse el nombre en el mismo deporte del club';
  exception
    when unique_violation then null;
  end;

  -- El mismo nombre en otro deporte del club sí.
  insert into public.division (club_id, deporte_id, nombre, orden)
  values (pg_temp.id('club'), pg_temp.id('hockey'), 'M18', 1);

  delete from public.division
  where club_id = pg_temp.id('club')
    and deporte_id = pg_temp.id('rugby')
    and nombre = 'Charitos';
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar una división';
  end if;

  -- No puede gestionar divisiones de otro club.
  begin
    insert into public.division (club_id, deporte_id, nombre, orden)
    values (pg_temp.id('club_otro'), pg_temp.id('rugby'), 'Ajenos', 1);
    raise exception 'El Admin no debería poder crear divisiones en otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- El Admin de otro club no lee ni borra las de este club.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.division where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver las divisiones de este club, vio %', v_n;
  end if;

  delete from public.division where club_id = pg_temp.id('club');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería poder borrar divisiones de este club';
  end if;

  -- Sí puede crear en su club, aunque el nombre exista en otro.
  insert into public.division (club_id, deporte_id, nombre, orden)
  values (pg_temp.id('club_otro'), pg_temp.id('rugby'), 'M18', 1);
end;
$$;
select pg_temp.salir();

-- Alguien sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.division) then
    raise exception 'Alguien sin rol no debería ver divisiones';
  end if;
end;
$$;
select pg_temp.salir();

-- El Super Admin ve y escribe en cualquier club; cascade al quitar el deporte.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.division (club_id, deporte_id, nombre, orden)
  values (pg_temp.id('club'), pg_temp.id('rugby'), 'Plantel', 3);

  select count(*) into v_n from public.division
  where club_id in (pg_temp.id('club'), pg_temp.id('club_otro'));
  if v_n < 2 then
    raise exception 'El Super Admin debería ver divisiones de todos los clubes, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Cascada: quitar el deporte del club borra sus divisiones (como service).
do $$
declare
  v_n int;
begin
  delete from public.club_deporte
  where club_id = (select id from _t where clave = 'club')
    and deporte_id = (select id from _t where clave = 'rugby');

  select count(*) into v_n from public.division
  where club_id = (select id from _t where clave = 'club')
    and deporte_id = (select id from _t where clave = 'rugby');
  if v_n <> 0 then
    raise exception 'Al quitar el deporte del club deberían borrarse sus divisiones, quedaron %', v_n;
  end if;

  -- Las del otro deporte del mismo club siguen.
  select count(*) into v_n from public.division
  where club_id = (select id from _t where clave = 'club')
    and deporte_id = (select id from _t where clave = 'hockey');
  if v_n <> 1 then
    raise exception 'Las divisiones de otro deporte del club deberían seguir, hay %', v_n;
  end if;
end;
$$;

select 'Pruebas de RLS de las divisiones: ok' as resultado;

rollback;
