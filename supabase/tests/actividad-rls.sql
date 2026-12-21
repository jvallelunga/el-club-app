-- Pruebas de RLS de actividades, formatos y el modelo nuevo (#219).
-- El Admin crea actividades solo en su club. El Super Admin carga formatos.
-- Toda división queda en una actividad. Archivar la actividad archiva sus
-- divisiones.
-- Corre dentro de una transacción que hace rollback.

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
    ('act-super@ejemplo.test', 'Super'),
    ('act-admin@ejemplo.test', 'Admin Uno'),
    ('act-otro@ejemplo.test', 'Admin Otro')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'act-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'act-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'act-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'act-otro@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values ('act-uno', 'Club Uno', '#1c1917'), ('act-otro', 'Club Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'act-uno';
insert into _t select 'club_otro', id from public.club where slug = 'act-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono, tipo_cancha)
values ('Act Rugby', 'rugby', 'Cancha de rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Act Rugby';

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

insert into public.club_deporte (club_id, deporte_id)
values (pg_temp.id('club'), pg_temp.id('rugby'));

-- El deporte ya no tiene columna condicion.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'deporte' and column_name = 'condicion'
  ) then
    raise exception 'El deporte no debería tener condición';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'club_deporte' and column_name = 'condicion'
  ) then
    raise exception 'El deporte del club no debería tener condición';
  end if;
end;
$$;

select pg_temp.entrar('super');
do $$
declare
  v_id uuid;
begin
  insert into public.formato_deporte (deporte_id, nombre, tipo_cancha, orden)
  values (pg_temp.id('rugby'), 'Rugby 7', 'Cancha de rugby 7', 1)
  returning id into v_id;
  insert into _t (clave, id) values ('formato', v_id);
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('admin');
do $$
begin
  begin
    insert into public.formato_deporte (deporte_id, nombre, orden)
    values (pg_temp.id('rugby'), 'Rugby 15', 2);
    raise exception 'El Admin no debería crear formatos del catálogo';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  insert into public.actividad (club_id, deporte_id, nombre, formato_id)
  values (pg_temp.id('club'), pg_temp.id('rugby'), 'Infantil', pg_temp.id('formato'));
  insert into _t (clave, id)
  select 'actividad', id from public.actividad where nombre = 'Infantil';

  insert into public.division (club_id, deporte_id, actividad_id, nombre, orden)
  values (
    pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('actividad'), 'Los Charitos', 1
  );

  if (select actividad_id from public.division where nombre = 'Los Charitos')
     is distinct from pg_temp.id('actividad') then
    raise exception 'La división debería pertenecer a la actividad';
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('otro');
do $$
begin
  begin
    insert into public.actividad (club_id, deporte_id, nombre)
    values (pg_temp.id('club'), pg_temp.id('rugby'), 'Ajena');
    raise exception 'El Admin de otro club no debería crear actividades acá';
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

-- Archivar la actividad archiva sus divisiones.
update public.actividad set archivado_en = now() where id = pg_temp.id('actividad');
do $$
begin
  if (select archivado_en from public.division where nombre = 'Los Charitos') is null then
    raise exception 'Al archivar la actividad se tenían que archivar sus divisiones';
  end if;
end;
$$;

select 'Pruebas de RLS de actividades y formatos: ok' as resultado;

rollback;
