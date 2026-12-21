-- RLS del club no afiliado (#228).
-- Un propuesto lo ven el club que lo creó y el Super Admin.
-- Un aprobado lo ven todos los clubes. Un descartado, solo el club que lo creó.
-- El club edita mientras está propuesto o descartado; aprobado, solo el Super Admin.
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

insert into public.deporte (nombre, icono) values ('Rival Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Rival Rugby';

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

-- El Admin crea un club no afiliado: queda propuesto.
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
  insert into public.rival_externo_deporte (rival_id, deporte_id)
  values (v_id, pg_temp.id('rugby'));
  if not exists (
    select 1 from public.rival_externo
    where id = v_id and estado = 'propuesto'
  ) then
    raise exception 'El club creado por un club no quedó propuesto';
  end if;
end;
$$;

-- El otro club no ve el propuesto.
select pg_temp.entrar('otro');
do $$
begin
  if exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'Otro club vio un club propuesto';
  end if;
end;
$$;

-- El Super Admin ve el propuesto y lo aprueba.
select pg_temp.entrar('super');
do $$
begin
  if not exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'El Super Admin no vio el propuesto';
  end if;
  update public.rival_externo set estado = 'aprobado' where id = pg_temp.id('rival');
  if not exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and estado = 'aprobado'
  ) then
    raise exception 'El Super Admin no pudo aprobar el propuesto';
  end if;
end;
$$;

-- Aprobado: el otro club lo ve y no lo edita. El club creador tampoco lo edita.
select pg_temp.entrar('otro');
do $$
begin
  if not exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'El otro club no vio el club aprobado';
  end if;
  update public.rival_externo set telefono = '223' where id = pg_temp.id('rival');
  if exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and telefono = '223'
  ) then
    raise exception 'El otro club editó un club aprobado';
  end if;
end;
$$;

select pg_temp.entrar('admin');
do $$
begin
  update public.rival_externo set telefono = '223' where id = pg_temp.id('rival');
  if exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('rival') and telefono = '223'
  ) then
    raise exception 'El club creador editó un club ya aprobado';
  end if;
end;
$$;

-- Super Admin crea uno aprobado y un propuesto para descartar.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  insert into public.rival_externo (nombre, creado_por_club_id)
  values ('Club Descarte', pg_temp.id('club'))
  returning id into v_id;
  insert into _t values ('descarte', v_id);
end;
$$;

select pg_temp.entrar('super');
do $$
begin
  perform public.descartar_club_no_afiliado(pg_temp.id('descarte'));
  if exists (select 1 from public.rival_externo where id = pg_temp.id('descarte')) then
    raise exception 'El Super Admin siguió viendo un club descartado';
  end if;
end;
$$;

select pg_temp.entrar('admin');
do $$
begin
  if not exists (select 1 from public.rival_externo where id = pg_temp.id('descarte')) then
    raise exception 'El club creador no vio el descartado';
  end if;
  update public.rival_externo set telefono = '111' where id = pg_temp.id('descarte');
  if not exists (
    select 1 from public.rival_externo
    where id = pg_temp.id('descarte') and telefono = '111'
  ) then
    raise exception 'El club creador no pudo editar el descartado';
  end if;
end;
$$;

-- El club creador no descarta: eso lo hace el Super Admin.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  insert into public.rival_externo (nombre, creado_por_club_id)
  values ('Club Sigue Propuesto', pg_temp.id('club'))
  returning id into v_id;
  begin
    perform public.descartar_club_no_afiliado(v_id);
    raise exception 'El club creador descartó un club no afiliado';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

-- Quien no gestiona torneos no ve ni escribe.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.rival_externo where id = pg_temp.id('rival')) then
    raise exception 'Alguien sin permiso vio el club no afiliado';
  end if;
  begin
    insert into public.rival_externo (nombre, creado_por_club_id)
    values ('Intruso', pg_temp.id('club'));
    raise exception 'Alguien sin permiso creó un club no afiliado';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

rollback;
