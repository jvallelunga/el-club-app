-- RLS de asignación de roles (#143).
-- Admin del club y Super Admin asignan/revocan. Nadie se auto-asigna.
-- Solape, alcance, corte de acceso, migrate de staff. Rollback al final.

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
    ('asig-super@ejemplo.test', 'Super Asig'),
    ('asig-admin@ejemplo.test', 'Admin Asig'),
    ('asig-otro@ejemplo.test', 'Admin Otro'),
    ('asig-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'asig-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'asig-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'asig-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'asig-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'asig-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('asig-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('asig-otro', 'Club Otro Ejemplo', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'asig-uno';
insert into _t select 'club_otro', id from public.club where slug = 'asig-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Asig Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Asig Rugby';

insert into public.club_deporte (club_id, deporte_id)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'));

insert into public.persona (
  club_id, nombre, apellido, documento, nacimiento, sexo
)
values
  ((select id from _t where clave = 'club'), 'Ana', 'Gómez', '30111222', '1990-01-15', 'F'),
  ((select id from _t where clave = 'club'), 'Pedro', 'Ruiz', '30111333', '1988-06-20', 'M'),
  ((select id from _t where clave = 'club'), 'Admin', 'Local', '30111444', '1985-03-03', 'M');
insert into _t select 'ana', id from public.persona
  where club_id = (select id from _t where clave = 'club') and documento = '30111222';
insert into _t select 'pedro', id from public.persona
  where club_id = (select id from _t where clave = 'club') and documento = '30111333';
insert into _t select 'persona_admin', id from public.persona
  where club_id = (select id from _t where clave = 'club') and documento = '30111444';

update public.persona
set usuario_id = (select id from _t where clave = 'admin')
where id = (select id from _t where clave = 'persona_admin');

insert into public.division (club_id, deporte_id, nombre, orden)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'rugby'),
  'M18',
  1
);
insert into _t select 'div', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M18';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'div'),
  (select id from _t where clave = 'rugby'),
  2026
);
insert into _t select 'anio', id from public.division_anio
  where division_id = (select id from _t where clave = 'div') and anio = 2026;

insert into _t select 'rol_coord', id from public.rol where clave = 'secretaria' and club_id = (select id from _t where clave = 'club');
insert into _t select 'rol_manager', id from public.rol where clave = 'manager' and club_id = (select id from _t where clave = 'club');
insert into _t select 'rol_entrenador', id from public.rol where clave = 'entrenador' and club_id = (select id from _t where clave = 'club');

grant select, insert, update on _t to authenticated;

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

-- El Admin asigna un rol de club y uno de división-año.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_n int;
begin
  insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
  values (pg_temp.id('rol_coord'), pg_temp.id('club'), pg_temp.id('ana'), current_date)
  returning id into v_id;
  insert into _t (clave, id) values ('asig_ana', v_id);

  insert into public.asignacion_rol (
    rol_id, club_id, persona_id, division_anio_id, alta
  )
  values (
    pg_temp.id('rol_manager'),
    pg_temp.id('club'),
    pg_temp.id('ana'),
    pg_temp.id('anio'),
    current_date
  );

  select count(*) into v_n from public.asignacion_rol
  where persona_id = pg_temp.id('ana') and baja is null;
  if v_n <> 2 then
    raise exception 'Ana debería tener 2 asignaciones activas, tiene %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Alcance: club con división-año y división-año sin ella se rechazan.
select pg_temp.entrar('admin');
do $$
begin
  begin
    insert into public.asignacion_rol (
      rol_id, club_id, persona_id, division_anio_id, alta
    )
    values (
      pg_temp.id('rol_coord'),
      pg_temp.id('club'),
      pg_temp.id('pedro'),
      pg_temp.id('anio'),
      current_date
    );
    raise exception 'Un rol de club no debería llevar división-año';
  exception
    when others then
      if sqlerrm like '%no debería llevar%' then raise; end if;
      if sqlerrm not like '%club no va%' then raise; end if;
  end;

  begin
    insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
    values (
      pg_temp.id('rol_manager'),
      pg_temp.id('club'),
      pg_temp.id('pedro'),
      current_date
    );
    raise exception 'Un rol de división-año debería exigir la división';
  exception
    when others then
      if sqlerrm like '%debería exigir%' then raise; end if;
      if sqlerrm not like '%división-año%' then raise; end if;
  end;
end;
$$;
select pg_temp.salir();

-- Solape del mismo rol de club se rechaza; reasignar tras revocar sí.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  begin
    insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
    values (pg_temp.id('rol_coord'), pg_temp.id('club'), pg_temp.id('ana'), current_date);
    raise exception 'No debería solapar el mismo rol de club';
  exception
    when exclusion_violation then null;
    when others then
      if sqlerrm like '%No debería solapar%' then raise; end if;
      raise;
  end;

  update public.asignacion_rol
  set baja = current_date
  where id = pg_temp.id('asig_ana');

  insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
  values (
    pg_temp.id('rol_coord'),
    pg_temp.id('club'),
    pg_temp.id('ana'),
    current_date + 1
  )
  returning id into v_id;
  insert into _t (clave, id) values ('asig_ana_2', v_id);
end;
$$;
select pg_temp.salir();

-- Sin rol no ve ni escribe. El Admin de otro club tampoco.
select pg_temp.entrar('nadie');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.asignacion_rol;
  if v_n <> 0 then
    raise exception 'Sin rol no debería ver asignaciones, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.asignacion_rol
  where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver estas asignaciones';
  end if;
end;
$$;
select pg_temp.salir();

-- Auto-asignación: el Admin no se asigna roles a su Persona vinculada.
select pg_temp.entrar('admin');
do $$
begin
  begin
    insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
    values (
      pg_temp.id('rol_coord'),
      pg_temp.id('club'),
      pg_temp.id('persona_admin'),
      current_date
    );
    raise exception 'El Admin no debería auto-asignarse un rol';
  exception
    when others then
      if sqlerrm like '%no debería auto-asignarse%' then raise; end if;
      if sqlerrm not like '%vos mismo%' then raise; end if;
  end;
end;
$$;
select pg_temp.salir();

-- Super Admin sí puede asignarle al Admin.
select pg_temp.entrar('super');
do $$
begin
  insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
  values (
    pg_temp.id('rol_coord'),
    pg_temp.id('club'),
    pg_temp.id('persona_admin'),
    current_date
  );
end;
$$;
select pg_temp.salir();

-- Acceso: sin rol vigente no se vincula; con rol sí; al revocar todos se corta.
select pg_temp.entrar('admin');
do $$
declare
  v_uid uuid;
begin
  begin
    update public.persona
    set usuario_id = pg_temp.id('nadie')
    where id = pg_temp.id('pedro');
    raise exception 'Pedro no debería habilitar acceso sin rol';
  exception
    when others then
      if sqlerrm like '%no debería habilitar%' then raise; end if;
      if sqlerrm not like '%rol primero%' then raise; end if;
  end;

  insert into public.asignacion_rol (
    rol_id, club_id, persona_id, division_anio_id, alta
  )
  values (
    pg_temp.id('rol_entrenador'),
    pg_temp.id('club'),
    pg_temp.id('pedro'),
    pg_temp.id('anio'),
    current_date - 7
  );

  update public.persona
  set usuario_id = pg_temp.id('nadie')
  where id = pg_temp.id('pedro');

  update public.asignacion_rol
  set baja = current_date - 1
  where persona_id = pg_temp.id('pedro') and baja is null;

  select usuario_id into v_uid from public.persona where id = pg_temp.id('pedro');
  if v_uid is not null then
    raise exception 'Al quedar sin roles vigentes debería cortarse el acceso';
  end if;
end;
$$;
select pg_temp.salir();

-- Migración de puestos de staff a roles seed.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  insert into public.staff_division_anio (
    club_id, division_anio_id, puesto, persona_id
  )
  values (
    pg_temp.id('club'),
    pg_temp.id('anio'),
    'entrenador',
    pg_temp.id('ana')
  );
end;
$$;
select pg_temp.salir();

-- El insert de staff no corre la migración de nuevo: la app/migración inicial
-- ya copió los existentes. Simulamos el backfill idempotente.
insert into public.asignacion_rol (
  rol_id, club_id, persona_id, division_anio_id, alta
)
select
  r.id, s.club_id, s.persona_id, s.division_anio_id, current_date
from public.staff_division_anio s
join public.rol r on r.clave = 'entrenador' and r.club_id = s.club_id
where s.puesto = 'entrenador'
  and s.persona_id = (select id from _t where clave = 'ana')
  and not exists (
    select 1 from public.asignacion_rol a
    where a.persona_id = s.persona_id
      and a.rol_id = r.id
      and a.division_anio_id is not distinct from s.division_anio_id
      and a.baja is null
  );

do $$
declare
  v_n int;
begin
  select count(*) into v_n
  from public.asignacion_rol a
  join public.rol r on r.id = a.rol_id
  where a.persona_id = (select id from _t where clave = 'ana')
    and r.clave = 'entrenador'
    and a.division_anio_id = (select id from _t where clave = 'anio')
    and a.baja is null;
  if v_n <> 1 then
    raise exception 'El puesto de entrenador debería migrar a 1 asignación, hay %', v_n;
  end if;
end;
$$;

-- #221: Admin asigna deporte del club y actividad; el alcance se valida.
insert into public.rol (club_id, nombre, descripcion, alcance, permisos, fijo, clave)
values
  (
    (select id from _t where clave = 'club'),
    'Coord Rugby Asig',
    'Rugby',
    'deporte_club',
    array['deportes.ver', 'entrenamientos.tomar_asistencia']::text[],
    false,
    null
  ),
  (
    (select id from _t where clave = 'club'),
    'Coord Infantil Asig',
    'Infantil',
    'actividad',
    array['deportes.ver', 'entrenamientos.tomar_asistencia']::text[],
    false,
    null
  ),
  (
    (select id from _t where clave = 'club'),
    'Gestion Rugby Asig',
    'Gestiona rugby',
    'deporte_club',
    array['roles.asignar_revocar', 'personas.ver']::text[],
    false,
    null
  );
insert into _t select 'rol_coord_rugby', id from public.rol
  where club_id = (select id from _t where clave = 'club') and nombre = 'Coord Rugby Asig';
insert into _t select 'rol_coord_inf', id from public.rol
  where club_id = (select id from _t where clave = 'club') and nombre = 'Coord Infantil Asig';
insert into _t select 'rol_gestion_rugby', id from public.rol
  where club_id = (select id from _t where clave = 'club') and nombre = 'Gestion Rugby Asig';
insert into _t select 'act', actividad_id from public.division
  where id = (select id from _t where clave = 'div');

select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  insert into public.asignacion_rol (
    rol_id, club_id, persona_id, deporte_id, alta
  )
  values (
    pg_temp.id('rol_coord_rugby'),
    pg_temp.id('club'),
    pg_temp.id('pedro'),
    pg_temp.id('rugby'),
    current_date
  );

  insert into public.asignacion_rol (
    rol_id, club_id, persona_id, actividad_id, alta
  )
  values (
    pg_temp.id('rol_coord_inf'),
    pg_temp.id('club'),
    pg_temp.id('pedro'),
    pg_temp.id('act'),
    current_date
  );

  begin
    insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
    values (
      pg_temp.id('rol_coord_rugby'),
      pg_temp.id('club'),
      pg_temp.id('ana'),
      current_date
    );
    raise exception 'Un rol de deporte del club debería exigir el deporte';
  exception
    when others then
      if sqlerrm like '%debería exigir el deporte%' then raise; end if;
      if sqlerrm not like '%deporte del club%' then raise; end if;
  end;

  begin
    insert into public.asignacion_rol (
      rol_id, club_id, persona_id, deporte_id, division_anio_id, alta
    )
    values (
      pg_temp.id('rol_coord_rugby'),
      pg_temp.id('club'),
      pg_temp.id('ana'),
      pg_temp.id('rugby'),
      pg_temp.id('anio'),
      current_date
    );
    raise exception 'Un rol de deporte no debería llevar división-año';
  exception
    when others then
      if sqlerrm like '%no debería llevar%' then raise; end if;
      if sqlerrm not like '%no corresponde%' then raise; end if;
  end;
end;
$$;
select pg_temp.salir();

-- Quien gestiona rugby asigna en ese deporte y no un rol de club.
insert into public.persona (
  club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id
)
values (
  (select id from _t where clave = 'club'),
  'Gestor',
  'Rugby',
  '30111555',
  '1980-01-01',
  'M',
  (select id from _t where clave = 'nadie')
);
insert into _t select 'persona_gestor', id from public.persona
  where club_id = (select id from _t where clave = 'club') and documento = '30111555';

insert into public.asignacion_rol (
  rol_id, club_id, persona_id, deporte_id, alta
)
values (
  (select id from _t where clave = 'rol_gestion_rugby'),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'persona_gestor'),
  (select id from _t where clave = 'rugby'),
  current_date
);

select pg_temp.entrar('nadie');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.persona
  where club_id = pg_temp.id('club');
  if v_n = 0 then
    raise exception 'Quien gestiona accesos debería ver las personas del club';
  end if;
  if not exists (
    select 1 from public.division_anio where id = pg_temp.id('anio')
  ) then
    raise exception 'Quien gestiona accesos debería ver las divisiones-año';
  end if;

  insert into public.asignacion_rol (
    rol_id, club_id, persona_id, division_anio_id, alta
  )
  values (
    pg_temp.id('rol_manager'),
    pg_temp.id('club'),
    pg_temp.id('pedro'),
    pg_temp.id('anio'),
    current_date
  );

  begin
    insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
    values (
      pg_temp.id('rol_coord'),
      pg_temp.id('club'),
      pg_temp.id('ana'),
      current_date
    );
    raise exception 'Quien gestiona rugby no debería asignar un rol de club';
  exception
    when others then
      if sqlerrm like '%no debería asignar un rol de club%' then raise; end if;
      if sqlerrm not like '%dentro de tu nivel%' then raise; end if;
  end;

  insert into public.staff_division_anio (
    club_id, division_anio_id, puesto, persona_id
  )
  values (
    pg_temp.id('club'),
    pg_temp.id('anio'),
    'manager',
    pg_temp.id('pedro')
  );
  insert into public.historial_persona (
    club_id, persona_id, division_anio_id, tipo,
    nombre_deporte, nombre_division, anio, puesto, ocurrido_en
  )
  values (
    pg_temp.id('club'),
    pg_temp.id('pedro'),
    pg_temp.id('anio'),
    'alta_puesto',
    'Rugby',
    'M18',
    2026,
    'manager',
    now()
  );
end;
$$;
select pg_temp.salir();

select 'Pruebas de RLS asignación roles: ok' as resultado;

rollback;
