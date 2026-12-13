-- Historial del socio y archivo (#126).
-- El Admin anota un alta en el historial de su club y no ve el de otro.
-- Archivar la división y el deporte del club no borra el historial.
-- Borrar la división con historial lo rechaza la base.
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
    ('hist-admin@ejemplo.test', 'Admin Uno'),
    ('hist-otro@ejemplo.test', 'Admin Otro'),
    ('hist-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'hist-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'hist-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'hist-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'hist-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('hist-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('hist-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'hist-uno';
insert into _t select 'club_otro', id from public.club where slug = 'hist-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Hist Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Hist Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
values (
  (select id from _t where clave = 'club'),
  'Tomi', 'Álvarez', '30111000', '2016-04-02', 'M'
);
insert into _t select 'socio', id from public.persona where documento = '30111000';

insert into public.division (club_id, deporte_id, nombre, orden)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'rugby'),
  'M18',
  1
);
insert into _t select 'division', id from public.division where nombre = 'M18' and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (division_id, club_id, deporte_id, anio)
values (
  (select id from _t where clave = 'division'),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'rugby'),
  2026
);
insert into _t select 'anio', id from public.division_anio where division_id = (select id from _t where clave = 'division');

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
  execute 'reset role';
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

-- El Admin deja el alta en el historial de su club.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  insert into public.historial_persona (
    club_id, persona_id, division_anio_id, tipo, nombre_deporte, nombre_division, anio
  ) values (
    pg_temp.id('club'), pg_temp.id('socio'), pg_temp.id('anio'),
    'alta_plantel', 'Hist Rugby', 'M18', 2026
  );

  select count(*) into v_n from public.historial_persona
  where persona_id = pg_temp.id('socio') and tipo = 'alta_plantel';
  if v_n <> 1 then
    raise exception 'El Admin debería ver el alta de su socio, vio %', v_n;
  end if;

  begin
    insert into public.historial_persona (
      club_id, persona_id, division_anio_id, tipo, nombre_deporte, nombre_division, anio, motivo
    ) values (
      pg_temp.id('club'), pg_temp.id('socio'), pg_temp.id('anio'),
      'exclusion', 'Hist Rugby', 'M18', 2026, '   '
    );
    raise exception 'Una exclusión sin motivo debería rechazarse';
  exception
    when check_violation then null;
  end;
end;
$$;
select pg_temp.salir();

-- El otro club no ve ese historial ni lo archiva.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.historial_persona;
  if v_n <> 0 then
    raise exception 'Un Admin de otro club no debería ver el historial, vio %', v_n;
  end if;

  update public.division set archivado_en = now() where id = pg_temp.id('division');
  if found then
    raise exception 'Un Admin de otro club no debería archivar la división';
  end if;
end;
$$;
select pg_temp.salir();

-- Alguien sin rol no anota historial.
select pg_temp.entrar('nadie');
do $$
begin
  begin
    insert into public.historial_persona (
      club_id, persona_id, division_anio_id, tipo, nombre_deporte, nombre_division, anio
    ) values (
      pg_temp.id('club'), pg_temp.id('socio'), pg_temp.id('anio'),
      'alta_plantel', 'Hist Rugby', 'M18', 2026
    );
    raise exception 'Alguien sin rol no debería anotar historial';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%viola%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- Archivar no borra el historial. Borrar la división, con historial, no.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  update public.division set archivado_en = now() where id = pg_temp.id('division');
  update public.club_deporte
  set archivado_en = now()
  where club_id = pg_temp.id('club') and deporte_id = pg_temp.id('rugby');

  select count(*) into v_n from public.historial_persona where persona_id = pg_temp.id('socio');
  if v_n <> 1 then
    raise exception 'Archivar debería conservar el historial, quedaron %', v_n;
  end if;

  select count(*) into v_n from public.division
  where id = pg_temp.id('division') and archivado_en is not null;
  if v_n <> 1 then
    raise exception 'La división debería quedar archivada';
  end if;

  begin
    delete from public.division where id = pg_temp.id('division');
    raise exception 'Borrar una división con historial debería rechazarse';
  exception
    when foreign_key_violation then null;
  end;

  select count(*) into v_n from public.historial_persona where persona_id = pg_temp.id('socio');
  if v_n <> 1 then
    raise exception 'El historial debería seguir después del borrado rechazado, quedaron %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

select 'Pruebas de historial y archivo: ok' as resultado;

rollback;
