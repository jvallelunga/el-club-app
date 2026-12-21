-- Primer ingreso por email de acceso a Persona (#143).
-- aplicar_invitaciones_al_entrar vincula la ficha; no roba emails ajenos.
-- Rollback al final.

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
    ('acc-admin@ejemplo.test', 'Admin Acc'),
    ('acc-nuevo@ejemplo.test', 'Nuevo Acceso'),
    ('acc-otro@ejemplo.test', 'Otro Usuario')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email in ('acc-admin@ejemplo.test', 'acc-otro@ejemplo.test')
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'acc-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'acc-otro@ejemplo.test';
insert into _t select 'nuevo', id from auth.users where email = 'acc-nuevo@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values ('acc-club', 'Club Acceso Email', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'acc-club';

insert into public.club_miembro (club_id, usuario_id, rol)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin');

insert into public.persona (
  club_id, nombre, apellido, documento, nacimiento, sexo, email
)
values
  (
    (select id from _t where clave = 'club'),
    'Lucía', 'Pendiente', '40111222', '1992-04-10', 'F',
    'acc-nuevo@ejemplo.test'
  ),
  (
    (select id from _t where clave = 'club'),
    'María', 'Ocupada', '40111333', '1991-08-20', 'F',
    'acc-ocupada@ejemplo.test'
  );
insert into _t select 'lucia', id from public.persona where documento = '40111222';
insert into _t select 'maria', id from public.persona where documento = '40111333';

update public.persona
set usuario_id = (select id from _t where clave = 'otro')
where id = (select id from _t where clave = 'maria');

insert into _t select 'rol_coord', id from public.rol where clave = 'secretaria' and club_id = (select id from _t where clave = 'club');

insert into public.asignacion_rol (
  club_id, persona_id, rol_id, division_anio_id, alta, baja
)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'lucia'),
    (select id from _t where clave = 'rol_coord'),
    null,
    '2026-01-01',
    null
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'maria'),
    (select id from _t where clave = 'rol_coord'),
    null,
    '2026-01-01',
    null
  );

-- 1) Primer ingreso: crea perfil y vincula la Persona pendiente.
grant select on _t to authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', (select id from _t where clave = 'nuevo'),
    'role', 'authenticated'
  )::text,
  true
);
select set_config('role', 'authenticated', true);
select public.aplicar_invitaciones_al_entrar();
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);

do $$
declare
  v_uid uuid;
  v_persona_uid uuid;
begin
  select id into v_uid from public.usuario where email = 'acc-nuevo@ejemplo.test';
  if v_uid is null or v_uid <> (select id from _t where clave = 'nuevo') then
    raise exception 'Al entrar debería crear el perfil de usuario para el email de la Persona';
  end if;

  select usuario_id into v_persona_uid
  from public.persona
  where id = (select id from _t where clave = 'lucia');
  if v_persona_uid is distinct from v_uid then
    raise exception 'Al entrar debería vincular persona.usuario_id al nuevo usuario';
  end if;
end;
$$;

-- 2) No roba un email ya vinculado a otro usuario.
update public.persona
set email = 'acc-nuevo@ejemplo.test'
where id = (select id from _t where clave = 'maria');

select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', (select id from _t where clave = 'nuevo'),
    'role', 'authenticated'
  )::text,
  true
);
select set_config('role', 'authenticated', true);
select public.aplicar_invitaciones_al_entrar();
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);

do $$
declare
  v_uid uuid;
begin
  select usuario_id into v_uid
  from public.persona
  where id = (select id from _t where clave = 'maria');
  if v_uid is distinct from (select id from _t where clave = 'otro') then
    raise exception 'No debería robar el vínculo de una Persona ya asociada a otro usuario';
  end if;
end;
$$;

-- 3) puede_solicitar_ingreso_email reconoce el email de Persona con rol.
do $$
begin
  if not public.puede_solicitar_ingreso_email('acc-nuevo@ejemplo.test') then
    raise exception 'Debería poder pedir el link con el email de una Persona con rol vigente';
  end if;
end;
$$;

select 'Pruebas de acceso Persona al entrar: ok' as resultado;

rollback;
