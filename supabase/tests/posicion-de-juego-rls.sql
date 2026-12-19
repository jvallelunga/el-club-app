-- RLS del catálogo de posiciones de juego (#191).
-- Solo el Super Admin escribe. Super Admin y Admin de algún club leen.
-- Corre en una transacción con rollback.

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
    ('pos-super@ejemplo.test', 'Super Posiciones'),
    ('pos-admin@ejemplo.test', 'Admin Posiciones'),
    ('pos-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'pos-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'pos-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'pos-admin@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'pos-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values ('club-posiciones-91', 'Club Posiciones', '#1c1917');

insert into public.club_miembro (club_id, usuario_id, rol)
select c.id, t.id, 'admin'
from public.club c, _t t
where c.slug = 'club-posiciones-91' and t.clave = 'admin';

grant select, insert on _t to authenticated;

insert into public.deporte (nombre, icono) values ('Rugby Posiciones RLS', 'rugby');
insert into _t select 'deporte', id from public.deporte where nombre = 'Rugby Posiciones RLS';

-- Super Admin puede crear.
select set_config('request.jwt.claim.sub', (select id::text from _t where clave = 'super'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;

insert into public.posicion_de_juego (deporte_id, nombre, orden)
select id, 'Wing', 1 from _t where clave = 'deporte';

reset role;

insert into _t
select 'pos', id from public.posicion_de_juego
where nombre = 'Wing' and deporte_id = (select id from _t where clave = 'deporte');

-- Admin lee y no escribe.
select set_config('request.jwt.claim.sub', (select id::text from _t where clave = 'admin'), true);
set local role authenticated;

do $$
begin
  if not exists (select 1 from public.posicion_de_juego where id = (select id from _t where clave = 'pos')) then
    raise exception 'el admin tenía que leer la posición';
  end if;
  begin
    insert into public.posicion_de_juego (deporte_id, nombre, orden)
    select id, 'Pilar', 2 from _t where clave = 'deporte';
    raise exception 'el admin no tenía que crear una posición';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;
end $$;

reset role;

-- Quien no es admin ni super no lee.
select set_config('request.jwt.claim.sub', (select id::text from _t where clave = 'nadie'), true);
set local role authenticated;

do $$
begin
  if exists (select 1 from public.posicion_de_juego where id = (select id from _t where clave = 'pos')) then
    raise exception 'quien no es admin no tenía que leer la posición';
  end if;
end $$;

reset role;
rollback;
