-- RLS del rival externo (#202).
-- La lista es compartida: otro club ve el rival y no lo edita.
-- Quien no gestiona torneos no escribe. Solo el Super Admin vincula un club.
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
    ('rival-super@ejemplo.test', 'Super'),
    ('rival-admin@ejemplo.test', 'Admin Uno'),
    ('rival-otro@ejemplo.test', 'Admin Otro'),
    ('rival-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'rival-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'rival-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'rival-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'rival-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'rival-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('rival-uno', 'Club Uno', '#1c1917'),
  ('rival-otro', 'Club Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'rival-uno';
insert into _t select 'club_otro', id from public.club where slug = 'rival-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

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

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

-- El Admin crea un rival solo con el nombre.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  insert into public.rival_externo (nombre, creado_por_club_id)
  values ('Once Unidos', pg_temp.id('club'))
  returning id into v_id;
  insert into _t values ('rival', v_id);
  insert into public.rival_externo_sede (rival_id, nombre, direccion, maps_url)
  values (v_id, 'Predio', 'Ruta 226', 'https://maps.google.com/?q=predio');
end;
$$;

-- El Admin de otro club ve el rival y no lo edita.
select pg_temp.entrar('otro');
do $$
begin
  if not exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'El otro club no vio el rival compartido';
  end if;
  update public.rival_externo set telefono = '223' where id = pg_temp.id('rival');
  if exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and telefono = '223'
  ) then
    raise exception 'El otro club editó un rival que no cargó';
  end if;
end;
$$;

-- El club que lo cargó sí lo edita.
select pg_temp.entrar('admin');
do $$
begin
  update public.rival_externo set telefono = '223' where id = pg_temp.id('rival');
  if not exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and telefono = '223'
  ) then
    raise exception 'El club que cargó el rival no pudo editarlo';
  end if;
end;
$$;

-- Quien no gestiona torneos no ve ni escribe.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'Alguien sin permiso vio el rival';
  end if;
  begin
    insert into public.rival_externo (nombre, creado_por_club_id)
    values ('Intruso', pg_temp.id('club'));
    raise exception 'Alguien sin permiso creó un rival';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

-- El Admin no vincula el rival a un club.
select pg_temp.entrar('admin');
do $$
begin
  begin
    update public.rival_externo
    set club_id = pg_temp.id('club')
    where id = pg_temp.id('rival');
    raise exception 'El Admin vinculó el rival a un club';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

-- El Super Admin sí lo vincula.
select pg_temp.entrar('super');
do $$
begin
  update public.rival_externo
  set club_id = pg_temp.id('club')
  where id = pg_temp.id('rival');
  if not exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and club_id = pg_temp.id('club')
  ) then
    raise exception 'El Super Admin no pudo vincular el rival';
  end if;
end;
$$;

rollback;
