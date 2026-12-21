-- RLS de la base de contenidos del club (#183).
-- Ver y gestionar alcanzan con el permiso en algún alcance. Entre clubes no
-- se filtra nada. Sin permiso no se lee. Quien sube queda atado a auth.uid().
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
    ('con-admin@ejemplo.test', 'Admin Uno'),
    ('con-otro@ejemplo.test', 'Admin Otro'),
    ('con-ent@ejemplo.test', 'Entrenador M18'),
    ('con-pf@ejemplo.test', 'PF M18'),
    ('con-ver@ejemplo.test', 'Solo Ver'),
    ('con-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'con-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'con-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'con-otro@ejemplo.test';
insert into _t select 'ent', id from public.usuario where email = 'con-ent@ejemplo.test';
insert into _t select 'pf', id from public.usuario where email = 'con-pf@ejemplo.test';
insert into _t select 'ver', id from public.usuario where email = 'con-ver@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'con-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('con-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('con-otro', 'Club Deportivo Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'con-uno';
insert into _t select 'club_otro', id from public.club where slug = 'con-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Con Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Con Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M18', 1);
insert into _t select 'div18', id from public.division where nombre = 'M18'
  and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div18'),
   (select id from _t where clave = 'rugby'), 2026);
insert into _t select 'da18', id from public.division_anio
  where division_id = (select id from _t where clave = 'div18');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Entrenador', 'Dieciocho', 'con-ent', '1985-01-01', 'M',
   (select id from _t where clave = 'ent')),
  ((select id from _t where clave = 'club'), 'Pf', 'Dieciocho', 'con-pf', '1985-01-01', 'M',
   (select id from _t where clave = 'pf')),
  ((select id from _t where clave = 'club'), 'Solo', 'Ver', 'con-ver', '1985-01-01', 'F',
   (select id from _t where clave = 'ver'));
insert into _t select 'p_ent', id from public.persona where documento = 'con-ent';
insert into _t select 'p_pf', id from public.persona where documento = 'con-pf';
insert into _t select 'p_ver', id from public.persona where documento = 'con-ver';

insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Con Entrenador contenidos', 'Contenidos de su división-año.', 'division_anio',
   array['entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos']::text[]),
  ((select id from _t where clave = 'club'), 'Con PF contenidos', 'Contenidos de su división-año.', 'division_anio',
   array['entrenamientos.ver_contenidos', 'entrenamientos.gestionar_contenidos']::text[]),
  ((select id from _t where clave = 'club'), 'Con Solo ver', 'Ve la base, no carga.', 'division_anio',
   array['entrenamientos.ver_contenidos']::text[]);
insert into _t select 'rol_ent', id from public.rol where nombre = 'Con Entrenador contenidos';
insert into _t select 'rol_pf', id from public.rol where nombre = 'Con PF contenidos';
insert into _t select 'rol_ver', id from public.rol where nombre = 'Con Solo ver';

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ent'),
   (select id from _t where clave = 'rol_ent'), (select id from _t where clave = 'da18'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_pf'),
   (select id from _t where clave = 'rol_pf'), (select id from _t where clave = 'da18'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ver'),
   (select id from _t where clave = 'rol_ver'), (select id from _t where clave = 'da18'), '2026-01-01');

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

-- El Admin carga un contenido y un tag.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_tag uuid;
begin
  insert into public.contenido (
    club_id, link, titulo, descripcion, plataforma, subido_por_usuario_id
  ) values (
    pg_temp.id('club'),
    'https://www.instagram.com/reel/AbCdEfGhIjK/',
    'Pase corto',
    'Trabajo de manos',
    'instagram',
    pg_temp.id('admin')
  ) returning id into v_id;
  insert into _t values ('c_admin', v_id);

  insert into public.contenido_tag (club_id, nombre)
  values (pg_temp.id('club'), 'pase')
  returning id into v_tag;
  insert into _t values ('tag_pase', v_tag);

  insert into public.contenido_tag_asignado (contenido_id, tag_id, club_id)
  values (v_id, v_tag, pg_temp.id('club'));
end $$;
select pg_temp.salir();

-- El Entrenador, con el permiso en su división-año, ve y carga en la base del club.
select pg_temp.entrar('ent');
do $$
declare
  v_n int;
  v_id uuid;
begin
  select count(*) into v_n from public.contenido where club_id = pg_temp.id('club');
  if v_n <> 1 then
    raise exception 'El Entrenador debería ver el contenido del club, vio %', v_n;
  end if;

  insert into public.contenido (
    club_id, link, titulo, plataforma, subido_por_usuario_id
  ) values (
    pg_temp.id('club'),
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'Tackle',
    'youtube',
    pg_temp.id('ent')
  ) returning id into v_id;
  insert into _t values ('c_ent', v_id);

  insert into public.contenido_tag (club_id, nombre)
  values (pg_temp.id('club'), 'tacle');
end $$;
select pg_temp.salir();

-- El PF también ve y carga.
select pg_temp.entrar('pf');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.contenido where club_id = pg_temp.id('club');
  if v_n <> 2 then
    raise exception 'El PF debería ver los contenidos del club, vio %', v_n;
  end if;
  insert into public.contenido (
    club_id, link, titulo, plataforma, subido_por_usuario_id
  ) values (
    pg_temp.id('club'),
    'https://www.tiktok.com/@club/video/7123456789012345678',
    'Velocidad',
    'tiktok',
    pg_temp.id('pf')
  );
end $$;
select pg_temp.salir();

-- Quien solo ve, lee y no escribe.
select pg_temp.entrar('ver');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.contenido where club_id = pg_temp.id('club');
  if v_n <> 3 then
    raise exception 'Quien solo ve debería leer la base, vio %', v_n;
  end if;
  begin
    insert into public.contenido (
      club_id, link, titulo, plataforma, subido_por_usuario_id
    ) values (
      pg_temp.id('club'),
      'https://vimeo.com/1',
      'No',
      'otra',
      pg_temp.id('ver')
    );
    raise exception 'Quien solo ve no debería cargar contenidos';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- Sin rol no ve ni escribe.
select pg_temp.entrar('nadie');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.contenido;
  if v_n <> 0 then raise exception 'Sin rol no debería ver contenidos'; end if;
  begin
    insert into public.contenido (
      club_id, link, titulo, plataforma, subido_por_usuario_id
    ) values (
      pg_temp.id('club'),
      'https://vimeo.com/2',
      'No',
      'otra',
      pg_temp.id('nadie')
    );
    raise exception 'Sin rol no debería cargar contenidos';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- El Admin de otro club no ve ni escribe en este.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.contenido;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver contenidos, vio %', v_n;
  end if;
  select count(*) into v_n from public.contenido_tag;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver tags';
  end if;
  begin
    insert into public.contenido (
      club_id, link, titulo, plataforma, subido_por_usuario_id
    ) values (
      pg_temp.id('club'),
      'https://vimeo.com/3',
      'No',
      'otra',
      pg_temp.id('otro')
    );
    raise exception 'El Admin de otro club no debería escribir en este club';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- No se puede atribuir el alta a otra persona.
select pg_temp.entrar('ent');
do $$
begin
  begin
    insert into public.contenido (
      club_id, link, titulo, plataforma, subido_por_usuario_id
    ) values (
      pg_temp.id('club'),
      'https://vimeo.com/4',
      'Ajeno',
      'otra',
      pg_temp.id('admin')
    );
    raise exception 'No debería poder cargar a nombre de otro';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

do $$
begin
  if not interno.codigo_permiso_conocido('entrenamientos.ver_contenidos')
     or not interno.codigo_permiso_conocido('entrenamientos.gestionar_contenidos') then
    raise exception 'Los permisos de contenidos deberían estar en el catálogo SQL';
  end if;
  if interno.codigo_permiso_solo_club('entrenamientos.ver_contenidos')
     or interno.codigo_permiso_solo_club('entrenamientos.gestionar_contenidos') then
    raise exception 'Los permisos de contenidos no son solo-club';
  end if;
end $$;

select 'ok: contenido-club-rls';

rollback;
