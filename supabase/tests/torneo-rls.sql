-- RLS del torneo (#201).
-- El Admin del club crea, ve, edita y borra un torneo propio.
-- El Super Admin hace lo mismo y además arma el de una entidad externa.
-- Otro club y quien no tiene permiso no ven ni escriben.
-- Un torneo de un año anterior no se edita ni se borra.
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
    ('torneo-super@ejemplo.test', 'Super'),
    ('torneo-admin@ejemplo.test', 'Admin Uno'),
    ('torneo-otro@ejemplo.test', 'Admin Otro'),
    ('torneo-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'torneo-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'torneo-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'torneo-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'torneo-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'torneo-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('torneo-uno', 'Club Uno', '#1c1917'),
  ('torneo-otro', 'Club Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'torneo-uno';
insert into _t select 'club_otro', id from public.club where slug = 'torneo-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Torneo Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Torneo Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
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
  perform set_config('role', session_user::text, true);
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

create or replace function pg_temp.torneo_nuevo(p_club uuid, p_nombre text, p_anio integer)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into public.torneo (
    club_id, nombre, deporte_id, anio,
    puntos_ganado, puntos_empate, puntos_perdido,
    bonus_ofensivo_tipo, bonus_ofensivo_n, bonus_ofensivo_puntos,
    bonus_defensivo_margen, bonus_defensivo_puntos,
    desempate
  ) values (
    p_club, p_nombre, pg_temp.id('rugby'), p_anio,
    4, 2, 0,
    'tries', 4, 1,
    7, 1,
    array[
      'puntos_entre_igualados',
      'tries_entre_igualados',
      'diferencia_tantos_entre_igualados',
      'diferencia_tantos_tabla',
      'tantos_a_favor'
    ]
  ) returning id into v_id;
  return v_id;
end;
$$;

-- El Admin crea y ve el torneo de su club.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  v_id := pg_temp.torneo_nuevo(pg_temp.id('club'), 'Torneo del club', extract(year from now())::integer);
  insert into _t values ('propio', v_id);
  if not exists (select 1 from public.torneo where id = v_id and nombre = 'Torneo del club') then
    raise exception 'El Admin no ve el torneo que creó';
  end if;
end;
$$;

-- Quien no tiene permiso no lo ve.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.torneo where id = pg_temp.id('propio')) then
    raise exception 'Alguien sin permiso vio el torneo';
  end if;
end;
$$;

-- El Admin de otro club no lo ve ni lo edita.
select pg_temp.entrar('otro');
do $$
begin
  if exists (select 1 from public.torneo where id = pg_temp.id('propio')) then
    raise exception 'El Admin de otro club vio el torneo';
  end if;
  begin
    update public.torneo set nombre = 'Ajeno' where id = pg_temp.id('propio');
    if found then
      raise exception 'El Admin de otro club editó el torneo';
    end if;
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

-- El club no arma un torneo de entidad externa.
select pg_temp.entrar('admin');
do $$
begin
  begin
    perform pg_temp.torneo_nuevo(null, 'Externo del club', extract(year from now())::integer);
    raise exception 'El Admin creó un torneo externo';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;
end;
$$;

-- El Super Admin arma, ve y edita el torneo externo.
select pg_temp.entrar('super');
do $$
declare
  v_id uuid;
begin
  v_id := pg_temp.torneo_nuevo(null, 'Torneo de la unión', extract(year from now())::integer);
  insert into _t values ('externo', v_id);
  update public.torneo
  set bonus_ofensivo_tipo = 'diferencia', bonus_ofensivo_n = 3
  where id = v_id;
  if not exists (
    select 1 from public.torneo
    where id = v_id and bonus_ofensivo_tipo = 'diferencia' and bonus_ofensivo_n = 3
  ) then
    raise exception 'El Super Admin no pudo cambiar el bonus ofensivo';
  end if;
end;
$$;

-- El Admin del club no ve el torneo externo.
select pg_temp.entrar('admin');
do $$
begin
  if exists (select 1 from public.torneo where id = pg_temp.id('externo')) then
    raise exception 'El Admin vio un torneo externo';
  end if;
end;
$$;

-- Un torneo de un año anterior no se crea desde la app, y si ya existe no se edita ni se borra.
select pg_temp.entrar('admin');
do $$
begin
  begin
    perform pg_temp.torneo_nuevo(
      pg_temp.id('club'),
      'Torneo pasado nuevo',
      extract(year from now())::integer - 1
    );
    raise exception 'Se creó un torneo de un año anterior';
  exception
    when raise_exception then
      if sqlerrm = 'Se creó un torneo de un año anterior' then
        raise;
      end if;
  end;
end;
$$;

select pg_temp.salir();
alter table public.torneo disable trigger torneo_antes_de_guardar;
insert into public.torneo (
  club_id, nombre, deporte_id, anio,
  puntos_ganado, puntos_empate, puntos_perdido, desempate
) values (
  (select id from _t where clave = 'club'),
  'Torneo pasado',
  (select id from _t where clave = 'rugby'),
  extract(year from now())::integer - 1,
  4, 2, 0,
  array['puntos_entre_igualados']
);
insert into _t select 'pasado', id from public.torneo where nombre = 'Torneo pasado';
alter table public.torneo enable trigger torneo_antes_de_guardar;

select pg_temp.entrar('admin');
do $$
begin
  if not exists (select 1 from public.torneo where id = pg_temp.id('pasado')) then
    raise exception 'El Admin no ve el torneo del año anterior';
  end if;
  begin
    update public.torneo set nombre = 'Editado' where id = pg_temp.id('pasado');
    raise exception 'Se editó un torneo de un año anterior';
  exception
    when raise_exception then
      if sqlerrm = 'Se editó un torneo de un año anterior' then
        raise;
      end if;
  end;
  begin
    delete from public.torneo where id = pg_temp.id('pasado');
    raise exception 'Se borró un torneo de un año anterior';
  exception
    when raise_exception then
      if sqlerrm = 'Se borró un torneo de un año anterior' then
        raise;
      end if;
  end;
end;
$$;

-- El Admin borra el torneo del año en curso.
select pg_temp.entrar('admin');
do $$
begin
  delete from public.torneo where id = pg_temp.id('propio');
  if exists (select 1 from public.torneo where id = pg_temp.id('propio')) then
    raise exception 'El Admin no pudo borrar el torneo';
  end if;
end;
$$;

select pg_temp.salir();
rollback;
