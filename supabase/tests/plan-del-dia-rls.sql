-- RLS del plan del día (#184).
-- Ver o gestionar un plan de varias divisiones-año exige el permiso en cada
-- una, o a nivel club. Entre clubes no se filtra nada. Sin permiso no se lee.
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
    ('plan-admin@ejemplo.test', 'Admin Uno'),
    ('plan-otro@ejemplo.test', 'Admin Otro'),
    ('plan-m17@ejemplo.test', 'Entrenador M17'),
    ('plan-ambas@ejemplo.test', 'Entrenador ambas'),
    ('plan-ver@ejemplo.test', 'Solo Ver M17'),
    ('plan-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'plan-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'plan-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'plan-otro@ejemplo.test';
insert into _t select 'm17', id from public.usuario where email = 'plan-m17@ejemplo.test';
insert into _t select 'ambas', id from public.usuario where email = 'plan-ambas@ejemplo.test';
insert into _t select 'ver', id from public.usuario where email = 'plan-ver@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'plan-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('plan-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('plan-otro', 'Club Deportivo Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'plan-uno';
insert into _t select 'club_otro', id from public.club where slug = 'plan-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Plan Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Plan Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M17', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M19', 2);
insert into _t select 'div17', id from public.division
  where nombre = 'M17' and club_id = (select id from _t where clave = 'club');
insert into _t select 'div19', id from public.division
  where nombre = 'M19' and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div17'),
   (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div19'),
   (select id from _t where clave = 'rugby'), 2026);
insert into _t select 'da17', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17');
insert into _t select 'da19', id from public.division_anio
  where division_id = (select id from _t where clave = 'div19');

insert into public.sesion_entrenamiento (
  club_id, division_anio_id, fecha, hora_inicio, hora_fin, lugar_externo, origen
)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'da17'),
   '2026-12-21', '19:00', '20:30', 'Cancha M17', 'extra'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'da19'),
   '2026-12-21', '19:00', '20:30', 'Cancha M19', 'extra');
insert into public.sesion_entrenamiento (
  club_id, division_anio_id, fecha, hora_inicio, hora_fin, lugar_externo, origen
)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'da17'),
   '2026-12-22', '19:00', '20:30', 'Cancha M17', 'extra');
insert into _t select 's17', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'da17') and fecha = '2026-12-21';
insert into _t select 's17b', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'da17') and fecha = '2026-12-22';
insert into _t select 's19', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'da19');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Entrenador', 'Diecisiete', 'plan-m17', '1985-01-01', 'M',
   (select id from _t where clave = 'm17')),
  ((select id from _t where clave = 'club'), 'Entrenador', 'Ambas', 'plan-ambas', '1985-01-01', 'M',
   (select id from _t where clave = 'ambas')),
  ((select id from _t where clave = 'club'), 'Solo', 'Ver', 'plan-ver', '1985-01-01', 'F',
   (select id from _t where clave = 'ver'));
insert into _t select 'p_m17', id from public.persona where documento = 'plan-m17';
insert into _t select 'p_ambas', id from public.persona where documento = 'plan-ambas';
insert into _t select 'p_ver', id from public.persona where documento = 'plan-ver';

insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Plan Entrenador', 'Plan de su división-año.', 'division_anio',
   array['entrenamientos.ver_plan', 'entrenamientos.gestionar_plan']::text[]),
  ((select id from _t where clave = 'club'), 'Plan Solo ver', 'Ve el plan, no arma.', 'division_anio',
   array['entrenamientos.ver_plan']::text[]);
insert into _t select 'rol_plan', id from public.rol where nombre = 'Plan Entrenador';
insert into _t select 'rol_ver', id from public.rol where nombre = 'Plan Solo ver';

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_m17'),
   (select id from _t where clave = 'rol_plan'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_plan'), (select id from _t where clave = 'da17'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ambas'),
   (select id from _t where clave = 'rol_plan'), (select id from _t where clave = 'da19'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_ver'),
   (select id from _t where clave = 'rol_ver'), (select id from _t where clave = 'da17'), '2026-01-01');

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

create or replace function pg_temp.armar_plan(p_con_m19 boolean)
returns uuid
language plpgsql
as $$
declare
  v_plan uuid;
begin
  insert into public.plan_del_dia (club_id, fecha)
  values (pg_temp.id('club'), '2026-12-21')
  returning id into v_plan;
  insert into public.plan_del_dia_objetivo (plan_id, club_id, orden, texto)
  values (v_plan, pg_temp.id('club'), 1, 'Salir jugando');
  insert into public.plan_del_dia_fila (
    plan_id, club_id, orden, bloque, minutos, intensidad, objetivo, actividad, puntos
  ) values (
    v_plan, pg_temp.id('club'), 1, 'JUEGO', 20, 'MEDIA',
    'Ocupar el espacio', 'Juego reducido', 'Mirar al compañero'
  );
  insert into public.plan_del_dia_sesion (plan_id, sesion_id, club_id, division_anio_id)
  values (v_plan, pg_temp.id('s17'), pg_temp.id('club'), pg_temp.id('da17'));
  if p_con_m19 then
    insert into public.plan_del_dia_sesion (plan_id, sesion_id, club_id, division_anio_id)
    values (v_plan, pg_temp.id('s19'), pg_temp.id('club'), pg_temp.id('da19'));
  end if;
  return v_plan;
end;
$$;

-- El Admin arma un plan de M17 y M19.
select pg_temp.entrar('admin');
do $$
declare
  v_plan uuid;
  v_n integer;
begin
  v_plan := pg_temp.armar_plan(true);
  insert into _t values ('plan_ambas', v_plan);
  select count(*) into v_n from public.plan_del_dia where id = v_plan;
  if v_n <> 1 then
    raise exception 'El Admin debería ver el plan, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

grant select on _t to authenticated;

-- El entrenador de ambas divisiones ve el plan conjunto.
select pg_temp.entrar('ambas');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plan_del_dia where id = pg_temp.id('plan_ambas');
  if v_n <> 1 then
    raise exception 'Quien tiene el permiso en M17 y M19 debería ver el plan, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- El entrenador solo de M17 no ve el plan conjunto.
select pg_temp.entrar('m17');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plan_del_dia where id = pg_temp.id('plan_ambas');
  if v_n <> 0 then
    raise exception 'Sin permiso en M19 no debería ver el plan conjunto, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- Quien solo ve M17 tampoco ve el plan conjunto.
select pg_temp.entrar('ver');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plan_del_dia where id = pg_temp.id('plan_ambas');
  if v_n <> 0 then
    raise exception 'Solo ver M17 no alcanza para el plan conjunto, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- El Admin del otro club no ve nada.
select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plan_del_dia;
  if v_n <> 0 then
    raise exception 'Otro club no debería ver planes, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- Sin rol no ve.
select pg_temp.entrar('nadie');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plan_del_dia;
  if v_n <> 0 then
    raise exception 'Sin rol no debería ver planes, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

-- El entrenador de M17 arma un plan solo de M17.
select pg_temp.entrar('m17');
do $$
declare
  v_plan uuid;
  v_n integer;
begin
  -- La sesión de M17 ya está tomada por el plan conjunto.
  begin
    v_plan := pg_temp.armar_plan(false);
    raise exception 'No debería vincular una sesión que ya tiene plan';
  exception
    when unique_violation then null;
  end;

  insert into public.plan_del_dia (club_id, fecha)
  values (pg_temp.id('club'), '2026-12-22')
  returning id into v_plan;

  insert into public.plan_del_dia_sesion (plan_id, sesion_id, club_id, division_anio_id)
  values (v_plan, pg_temp.id('s17b'), pg_temp.id('club'), pg_temp.id('da17'));

  select count(*) into v_n from public.plan_del_dia where id = v_plan;
  if v_n <> 1 then
    raise exception 'El entrenador de M17 debería ver su plan, vio %', v_n;
  end if;

  begin
    insert into public.plan_del_dia_sesion (plan_id, sesion_id, club_id, division_anio_id)
    values (v_plan, pg_temp.id('s19'), pg_temp.id('club'), pg_temp.id('da19'));
    raise exception 'No debería vincular M19 sin permiso en esa división-año';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%fecha del plan%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

-- Quien solo ve no arma.
select pg_temp.entrar('ver');
do $$
begin
  begin
    insert into public.plan_del_dia (club_id, fecha)
    values (pg_temp.id('club'), '2026-12-23');
    raise exception 'Solo ver no debería crear un plan';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;
select pg_temp.salir();

do $$
begin
  if not interno.codigo_permiso_conocido('entrenamientos.ver_plan')
     or not interno.codigo_permiso_conocido('entrenamientos.gestionar_plan') then
    raise exception 'Los permisos del plan deberían estar en el catálogo SQL';
  end if;
  if interno.codigo_permiso_solo_club('entrenamientos.ver_plan')
     or interno.codigo_permiso_solo_club('entrenamientos.gestionar_plan') then
    raise exception 'Los permisos del plan no son solo-club';
  end if;
end $$;

select 'ok: plan-del-dia-rls';

rollback;
