-- Pruebas de RLS del staff de una división-año (#124, antes #113).
-- No queda la tabla de asignaciones sin año. El Admin asigna y quita puestos
-- en una división-año de su club; el de otro club y alguien sin rol no.
-- El mismo puesto se puede repetir en otro año de la misma división, no en
-- el mismo. Al borrar la división se van sus años y el staff. La ficha queda.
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
    ('staff-super@ejemplo.test', 'Super'),
    ('staff-admin@ejemplo.test', 'Admin Uno'),
    ('staff-otro@ejemplo.test', 'Admin Otro'),
    ('staff-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'staff-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'staff-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'staff-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'staff-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'staff-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('staff-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('staff-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'staff-uno';
insert into _t select 'club_otro', id from public.club where slug = 'staff-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Staff Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Staff Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.socio (club_id, nombre, apellido, documento, nacimiento, sexo)
values
  ((select id from _t where clave = 'club'), 'Ana', 'López', '30111222', '1994-03-12', 'F'),
  ((select id from _t where clave = 'club_otro'), 'Eva', 'Ruiz', '40111444', '1998-01-01', 'F');
insert into _t select 'socio_ana', id from public.socio where documento = '30111222';

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M18', 1),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), 'M18', 1);
insert into _t select 'div', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M18';
insert into _t select 'div_otra', id from public.division
  where club_id = (select id from _t where clave = 'club_otro') and nombre = 'M18';

-- Años de la división, como el dueño de la tabla. El staff cuelga de acá.
insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div'),
    (select id from _t where clave = 'rugby'),
    2026
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div'),
    (select id from _t where clave = 'rugby'),
    2025
  ),
  (
    (select id from _t where clave = 'club_otro'),
    (select id from _t where clave = 'div_otra'),
    (select id from _t where clave = 'rugby'),
    2026
  );
insert into _t select 'anio', id from public.division_anio
  where division_id = (select id from _t where clave = 'div') and anio = 2026;
insert into _t select 'anio_pasado', id from public.division_anio
  where division_id = (select id from _t where clave = 'div') and anio = 2025;
insert into _t select 'anio_otro', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_otra') and anio = 2026;

grant select, insert on _t to authenticated;

do $$
begin
  if to_regclass('public.staff_division') is not null then
    raise exception 'No debería quedar la tabla de staff sin año';
  end if;
end;
$$;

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

-- El Admin crea ficha, asigna socio y ficha, edita ficha, quita una asignación.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_ficha uuid;
  v_asig uuid;
begin
  insert into public.staff_persona (
    club_id, nombre, apellido, documento, nacimiento, sexo, email, telefono
  )
  values (
    pg_temp.id('club'), 'Juan', 'Pérez', '50111222', '1980-05-10', 'M',
    'juan@club.test', '115555'
  )
  returning id into v_ficha;

  update public.staff_persona
  set telefono = '119999', email = 'juan2@club.test'
  where id = v_ficha and club_id = pg_temp.id('club');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder editar una ficha de staff';
  end if;

  insert into public.staff_division_anio (club_id, division_anio_id, puesto, socio_id)
  values (pg_temp.id('club'), pg_temp.id('anio'), 'entrenador', pg_temp.id('socio_ana'));

  -- El mismo puesto en otro año de la misma división: sí.
  insert into public.staff_division_anio (club_id, division_anio_id, puesto, socio_id)
  values (pg_temp.id('club'), pg_temp.id('anio_pasado'), 'entrenador', pg_temp.id('socio_ana'));

  insert into public.staff_division_anio (club_id, division_anio_id, puesto, staff_persona_id)
  values (pg_temp.id('club'), pg_temp.id('anio'), 'manager', v_ficha)
  returning id into v_asig;

  -- Misma persona, otro puesto: ok.
  insert into public.staff_division_anio (club_id, division_anio_id, puesto, staff_persona_id)
  values (pg_temp.id('club'), pg_temp.id('anio'), 'preparador_fisico', v_ficha);

  -- Mismo puesto + misma persona en el mismo año: no.
  begin
    insert into public.staff_division_anio (club_id, division_anio_id, puesto, staff_persona_id)
    values (pg_temp.id('club'), pg_temp.id('anio'), 'manager', v_ficha);
    raise exception 'No debería repetirse persona+puesto en la división-año';
  exception
    when unique_violation then null;
  end;

  select count(*) into v_n from public.staff_division_anio
  where division_anio_id = pg_temp.id('anio');
  if v_n <> 3 then
    raise exception 'El Admin debería leer el staff de su división-año, vio %', v_n;
  end if;

  delete from public.staff_division_anio where id = v_asig;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder quitar una asignación';
  end if;

  -- No puede tocar otro club.
  begin
    insert into public.staff_persona (
      club_id, nombre, apellido, documento, nacimiento, sexo
    )
    values (pg_temp.id('club_otro'), 'X', 'Y', '60111222', '1990-01-01', 'M');
    raise exception 'El Admin no debería crear fichas en otro club';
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

-- Admin de otro club no ve las de este.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.staff_division_anio where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver staff de este club, vio %', v_n;
  end if;
  select count(*) into v_n from public.staff_persona where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver fichas de este club, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.staff_division_anio) then
    raise exception 'Alguien sin rol no debería ver el staff de la división-año';
  end if;
  if exists (select 1 from public.staff_persona) then
    raise exception 'Alguien sin rol no debería ver staff_persona';
  end if;
end;
$$;
select pg_temp.salir();

-- Super Admin ve y escribe; cascade al borrar división.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.staff_division_anio (club_id, division_anio_id, puesto, socio_id)
  values (pg_temp.id('club'), pg_temp.id('anio'), 'director_tecnico', pg_temp.id('socio_ana'));

  select count(*) into v_n from public.staff_division_anio
  where club_id = pg_temp.id('club');
  if v_n < 2 then
    raise exception 'El Super Admin debería ver asignaciones, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Cascada: borrar la división borra sus asignaciones (como service).
do $$
declare
  v_n int;
  v_fichas int;
begin
  delete from public.division where id = (select id from _t where clave = 'div');

  select count(*) into v_n from public.staff_division_anio
  where division_anio_id in (
    (select id from _t where clave = 'anio'),
    (select id from _t where clave = 'anio_pasado')
  );
  if v_n <> 0 then
    raise exception 'Al borrar la división debería irse el staff de sus años, quedaron %', v_n;
  end if;

  -- La ficha propia sigue (no se borra con la división).
  select count(*) into v_fichas from public.staff_persona
  where club_id = (select id from _t where clave = 'club')
    and documento = '50111222';
  if v_fichas <> 1 then
    raise exception 'La ficha de staff debería seguir tras borrar la división, hay %', v_fichas;
  end if;
end;
$$;

select 'Pruebas de RLS del staff de la división-año: ok' as resultado;

rollback;
