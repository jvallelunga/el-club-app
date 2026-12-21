-- RLS de permisos efectivos (#144).
-- Entrenador de M17 toma asistencia en M17 y no en M19 ni sedes.
-- Admin histórico conserva sedes. Multi-club no filtra entre clubes.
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
    ('pe-admin@ejemplo.test', 'Admin'),
    ('pe-entrenador@ejemplo.test', 'Entrenador'),
    ('pe-otro@ejemplo.test', 'Admin Otro')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'pe-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'pe-admin@ejemplo.test';
insert into _t select 'entrenador', id from public.usuario where email = 'pe-entrenador@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'pe-otro@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('pe-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('pe-otro', 'Club Otro Ejemplo', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'pe-uno';
insert into _t select 'club_otro', id from public.club where slug = 'pe-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('PE Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'PE Rugby';

insert into public.club_deporte (club_id, deporte_id)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M17', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M19', 2);
insert into _t select 'div_m17', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M17';
insert into _t select 'div_m19', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M19';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div_m17'), (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div_m19'), (select id from _t where clave = 'rugby'), 2026);
insert into _t select 'da_m17', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_m17') and anio = 2026;
insert into _t select 'da_m19', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_m19') and anio = 2026;

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Entrenador', 'Local', 'pe-ent', '1985-01-01', 'M',
   (select id from _t where clave = 'entrenador'));
insert into _t select 'persona_ent', id from public.persona where documento = 'pe-ent';

insert into _t select 'rol_entrenador', id from public.rol where clave = 'entrenador' and club_id = (select id from _t where clave = 'club');

insert into public.asignacion_rol (
  club_id, persona_id, rol_id, division_anio_id, alta, baja
)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'persona_ent'),
  (select id from _t where clave = 'rol_entrenador'),
  (select id from _t where clave = 'da_m17'),
  '2026-01-01',
  null
);

insert into public.sede (club_id, nombre)
values ((select id from _t where clave = 'club'), 'Predio Ejemplo');
insert into _t select 'sede', id from public.sede
  where club_id = (select id from _t where clave = 'club') and nombre = 'Predio Ejemplo';

insert into public.sesion_entrenamiento (
  club_id, division_anio_id, fecha, hora_inicio, hora_fin, lugar_externo, origen
)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'da_m17'),
    '2026-03-10', '18:00', '19:30', 'Cancha 1', 'extra'
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'da_m19'),
    '2026-03-10', '18:00', '19:30', 'Cancha 2', 'extra'
  );
insert into _t select 'ses_m17', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'da_m17');
insert into _t select 'ses_m19', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'da_m19');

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

create or replace function pg_temp.id_de(p_clave text)
returns uuid
language sql
stable
as $$
  select id from _t where clave = p_clave;
$$;

-- Admin ve sedes
select pg_temp.entrar('admin');
do $$
begin
  if not exists (
    select 1 from public.sede where id = pg_temp.id_de('sede')
  ) then
    raise exception 'Admin debería ver sedes';
  end if;
end $$;
select pg_temp.salir();

-- Entrenador no ve sedes; ve sesión M17 y no M19
select pg_temp.entrar('entrenador');
do $$
begin
  if exists (
    select 1 from public.sede where id = pg_temp.id_de('sede')
  ) then
    raise exception 'Entrenador no debería ver sedes';
  end if;
  if not exists (
    select 1 from public.sesion_entrenamiento where id = pg_temp.id_de('ses_m17')
  ) then
    raise exception 'Entrenador debería ver sesión M17';
  end if;
  if exists (
    select 1 from public.sesion_entrenamiento where id = pg_temp.id_de('ses_m19')
  ) then
    raise exception 'Entrenador no debería ver sesión M19';
  end if;
  if not interno.tiene_permiso(
    pg_temp.id_de('club'),
    'entrenamientos.tomar_asistencia',
    pg_temp.id_de('da_m17')
  ) then
    raise exception 'Entrenador debería poder tomar asistencia en M17';
  end if;
  if interno.tiene_permiso(
    pg_temp.id_de('club'),
    'entrenamientos.tomar_asistencia',
    pg_temp.id_de('da_m19')
  ) then
    raise exception 'Entrenador no debería tomar asistencia en M19';
  end if;
  if interno.tiene_permiso(
    pg_temp.id_de('club'),
    'club.editar',
    null
  ) then
    raise exception 'Entrenador no debería editar sedes';
  end if;
end $$;
select pg_temp.salir();

-- Admin de otro club no ve el club ejemplo
select pg_temp.entrar('otro');
do $$
begin
  if exists (
    select 1 from public.sede where id = pg_temp.id_de('sede')
  ) then
    raise exception 'Admin de otro club no debería ver sedes del club ejemplo';
  end if;
end $$;
select pg_temp.salir();

do $$ begin raise notice 'Pruebas de RLS permisos efectivos: ok'; end $$;

rollback;
