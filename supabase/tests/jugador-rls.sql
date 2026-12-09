-- Pruebas de RLS de los jugadores de un deporte del club (#104).
-- El Admin del club y el Super Admin anotan, leen y sacan jugadores de ese
-- club. El Admin de otro club y alguien sin rol no. Un vínculo no se edita.
-- Anotar exige que el deporte esté en el club y activo en el catálogo.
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
    ('jug-super@ejemplo.test', 'Super'),
    ('jug-admin@ejemplo.test', 'Admin Uno'),
    ('jug-otro@ejemplo.test', 'Admin Otro'),
    ('jug-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'jug-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'jug-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'jug-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'jug-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'jug-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('jug-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('jug-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'jug-uno';
insert into _t select 'club_otro', id from public.club where slug = 'jug-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Jug Rugby', 'rugby'), ('Jug Hockey', 'hockey');
insert into _t select 'rugby', id from public.deporte where nombre = 'Jug Rugby';
insert into _t select 'hockey', id from public.deporte where nombre = 'Jug Hockey';

-- Deportes del club y socios (como service/postgres, fuera de RLS de app).
insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'hockey')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.socio (club_id, nombre, apellido, documento, nacimiento, sexo)
values
  ((select id from _t where clave = 'club'), 'Ana', 'López', '30111222', '1994-03-12', 'F'),
  ((select id from _t where clave = 'club'), 'Luis', 'Gómez', '30111333', '2000-05-10', 'M'),
  ((select id from _t where clave = 'club_otro'), 'Eva', 'Ruiz', '40111444', '1998-01-01', 'F');
insert into _t select 'socio_ana', id from public.socio where documento = '30111222';
insert into _t select 'socio_luis', id from public.socio where documento = '30111333';
insert into _t select 'socio_eva', id from public.socio where documento = '40111444';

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

-- El Admin anota a dos socios en rugby, lee, saca uno y puede anotar en otro deporte.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  insert into public.jugador (club_id, deporte_id, socio_id)
  values
    (pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('socio_ana')),
    (pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('socio_luis'));

  select count(*) into v_n from public.jugador
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby');
  if v_n <> 2 then
    raise exception 'El Admin debería leer los jugadores de su deporte, vio %', v_n;
  end if;

  -- Un socio puede estar en más de un deporte.
  insert into public.jugador (club_id, deporte_id, socio_id)
  values (pg_temp.id('club'), pg_temp.id('hockey'), pg_temp.id('socio_ana'));

  delete from public.jugador
  where club_id = pg_temp.id('club')
    and deporte_id = pg_temp.id('rugby')
    and socio_id = pg_temp.id('socio_luis');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder sacar un jugador';
  end if;

  -- No se edita: un jugador se anota o se saca.
  begin
    update public.jugador set socio_id = pg_temp.id('socio_luis')
    where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby');
    raise exception 'Nadie debería poder editar un vínculo de jugador';
  exception when insufficient_privilege then null;
  end;

  -- No puede anotar en otro club.
  begin
    insert into public.jugador (club_id, deporte_id, socio_id)
    values (pg_temp.id('club_otro'), pg_temp.id('rugby'), pg_temp.id('socio_eva'));
    raise exception 'El Admin no debería poder anotar jugadores en otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  -- No puede anotar un socio de otro club (la FK lo bloquea).
  begin
    insert into public.jugador (club_id, deporte_id, socio_id)
    values (pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('socio_eva'));
    raise exception 'No debería poder anotar un socio de otro club';
  exception
    when foreign_key_violation then null;
  end;
end;
$$;
select pg_temp.salir();

-- El Admin de otro club no lee ni saca los jugadores de este club.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.jugador where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver los jugadores de este club, vio %', v_n;
  end if;

  delete from public.jugador where club_id = pg_temp.id('club');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería poder sacar jugadores de este club';
  end if;

  begin
    insert into public.jugador (club_id, deporte_id, socio_id)
    values (pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('socio_ana'));
    raise exception 'El Admin de otro club no debería poder anotar en este club';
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

-- Alguien sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.jugador) then
    raise exception 'Alguien sin rol no debería ver jugadores';
  end if;
end;
$$;
select pg_temp.salir();

-- El Super Admin ve y escribe en cualquier club; un deporte borrado no admite anotaciones nuevas.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.jugador (club_id, deporte_id, socio_id)
  values (pg_temp.id('club_otro'), pg_temp.id('rugby'), pg_temp.id('socio_eva'));

  select count(*) into v_n from public.jugador
  where club_id in (pg_temp.id('club'), pg_temp.id('club_otro'));
  if v_n < 2 then
    raise exception 'El Super Admin debería ver jugadores de todos los clubes, vio %', v_n;
  end if;

  update public.deporte set borrado_en = now() where id = pg_temp.id('hockey');

  begin
    insert into public.jugador (club_id, deporte_id, socio_id)
    values (pg_temp.id('club'), pg_temp.id('hockey'), pg_temp.id('socio_luis'));
    raise exception 'No debería poder anotarse en un deporte borrado del catálogo';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  -- Sí puede sacar de un deporte borrado.
  delete from public.jugador
  where club_id = pg_temp.id('club')
    and deporte_id = pg_temp.id('hockey')
    and socio_id = pg_temp.id('socio_ana');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'Debería poder sacar un jugador de un deporte borrado';
  end if;
end;
$$;
select pg_temp.salir();

select 'Pruebas de RLS de los jugadores: ok' as resultado;

rollback;
