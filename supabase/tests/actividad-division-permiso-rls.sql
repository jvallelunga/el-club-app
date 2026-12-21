-- Escritura de actividades y divisiones con deportes.crear_editar (#206).
-- Un rol de club con ese permiso, sin ser Admin del club, crea actividad y
-- división en su club y no en otro. Quien no tiene el permiso no crea.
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
    ('perm-coord@ejemplo.test', 'Coord Ejemplo'),
    ('perm-sin@ejemplo.test', 'Sin Permiso')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'perm-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'coord', id from public.usuario where email = 'perm-coord@ejemplo.test';
insert into _t select 'sin', id from public.usuario where email = 'perm-sin@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('perm-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('perm-otro', 'Club Social Ejemplo', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'perm-uno';
insert into _t select 'club_otro', id from public.club where slug = 'perm-otro';

insert into public.deporte (nombre, icono, tipo_cancha)
values ('Perm Rugby', 'rugby', 'Cancha de rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Perm Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.actividad (club_id, deporte_id, nombre)
values
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), 'Rugby ajeno');
insert into _t select 'actividad_ajena', id from public.actividad
  where club_id = (select id from _t where clave = 'club_otro') and nombre = 'Rugby ajeno';

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Coord', 'Ejemplo', 'perm-coord', '1988-01-01', 'F',
   (select id from _t where clave = 'coord')),
  ((select id from _t where clave = 'club'), 'Sin', 'Permiso', 'perm-sin', '1988-01-01', 'M',
   (select id from _t where clave = 'sin'));
insert into _t select 'p_coord', id from public.persona where documento = 'perm-coord';
insert into _t select 'p_sin', id from public.persona where documento = 'perm-sin';

insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Coord deportes', 'Crea actividades y divisiones.', 'club',
   array['deportes.ver', 'deportes.crear_editar']::text[]),
  ((select id from _t where clave = 'club'), 'Solo ver deportes', 'Ve deportes, no los arma.', 'club',
   array['deportes.ver']::text[]);
insert into _t select 'rol_coord', id from public.rol
  where club_id = (select id from _t where clave = 'club') and nombre = 'Coord deportes';
insert into _t select 'rol_ver', id from public.rol
  where club_id = (select id from _t where clave = 'club') and nombre = 'Solo ver deportes';

insert into public.asignacion_rol (club_id, persona_id, rol_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_coord'),
   (select id from _t where clave = 'rol_coord'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_sin'),
   (select id from _t where clave = 'rol_ver'), '2026-01-01');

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

-- Quien tiene deportes.crear_editar, sin ser Admin del club, crea en su club.
select pg_temp.entrar('coord');
do $$
declare
  v_actividad uuid;
begin
  if interno.es_admin_club(pg_temp.id('club')) then
    raise exception 'El coordinador no debería ser Admin del club';
  end if;
  if not interno.tiene_permiso(pg_temp.id('club'), 'deportes.crear_editar') then
    raise exception 'El coordinador debería tener deportes.crear_editar';
  end if;

  insert into public.actividad (club_id, deporte_id, nombre)
  values (pg_temp.id('club'), pg_temp.id('rugby'), 'Rugby infantil');
  select id into v_actividad from public.actividad
    where club_id = pg_temp.id('club') and nombre = 'Rugby infantil';
  if v_actividad is null then
    raise exception 'El coordinador debería crear una actividad en su club';
  end if;
  insert into _t (clave, id) values ('actividad', v_actividad);

  insert into public.division (club_id, deporte_id, actividad_id, nombre, orden)
  values (
    pg_temp.id('club'), pg_temp.id('rugby'), v_actividad, 'Los Charitos', 1
  );
  if not exists (
    select 1 from public.division
    where club_id = pg_temp.id('club') and nombre = 'Los Charitos'
  ) then
    raise exception 'El coordinador debería crear una división en su club';
  end if;
end;
$$;
select pg_temp.salir();

-- El mismo permiso no alcanza para escribir en otro club.
select pg_temp.entrar('coord');
do $$
begin
  begin
    insert into public.actividad (club_id, deporte_id, nombre)
    values (pg_temp.id('club_otro'), pg_temp.id('rugby'), 'Ajena');
    raise exception 'El coordinador no debería crear actividades en otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  begin
    insert into public.division (club_id, deporte_id, actividad_id, nombre, orden)
    values (
      pg_temp.id('club_otro'), pg_temp.id('rugby'), pg_temp.id('actividad_ajena'),
      'División ajena', 1
    );
    raise exception 'El coordinador no debería crear divisiones en otro club';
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

-- Sin deportes.crear_editar no se crea actividad ni división.
select pg_temp.entrar('sin');
do $$
begin
  if interno.tiene_permiso(pg_temp.id('club'), 'deportes.crear_editar') then
    raise exception 'Quien solo ve deportes no debería tener deportes.crear_editar';
  end if;

  begin
    insert into public.actividad (club_id, deporte_id, nombre)
    values (pg_temp.id('club'), pg_temp.id('rugby'), 'Sin permiso');
    raise exception 'Sin deportes.crear_editar no se debería crear una actividad';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  begin
    insert into public.division (club_id, deporte_id, actividad_id, nombre, orden)
    values (
      pg_temp.id('club'), pg_temp.id('rugby'), pg_temp.id('actividad'),
      'Sin permiso', 2
    );
    raise exception 'Sin deportes.crear_editar no se debería crear una división';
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

select 'Pruebas de RLS de actividades y divisiones con deportes.crear_editar: ok' as resultado;

rollback;
