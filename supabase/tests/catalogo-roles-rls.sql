-- RLS de los roles de cada club (#220).
-- El Admin del club y el Super Admin crean, editan y borran, incluido
-- Admin de Club. Quien solo tiene acceso no escribe. Super Admin fijo no
-- se edita ni se borra. Corre en transacción con rollback.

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
    ('rol-super@ejemplo.test', 'Super Roles'),
    ('rol-admin@ejemplo.test', 'Admin Roles'),
    ('rol-acceso@ejemplo.test', 'Acceso Roles'),
    ('rol-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'rol-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'rol-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'rol-admin@ejemplo.test';
insert into _t select 'acceso', id from public.usuario where email = 'rol-acceso@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'rol-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('rol-club', 'Club Atlético Ejemplo', '#1c1917'),
  ('rol-otro', 'Club Otro Ejemplo', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'rol-club';
insert into _t select 'club_otro', id from public.club where slug = 'rol-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin');

insert into public.persona (
  club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id
)
values
  (
    (select id from _t where clave = 'club'),
    'Ana', 'Gómez', '30111222', '1990-01-15', 'F',
    null
  ),
  (
    (select id from _t where clave = 'club'),
    'Luis', 'Acceso', '30111333', '1991-02-20', 'M',
    (select id from _t where clave = 'acceso')
  );
insert into _t select 'persona', id from public.persona
where club_id = (select id from _t where clave = 'club') and documento = '30111222';
insert into _t select 'persona_acceso', id from public.persona
where club_id = (select id from _t where clave = 'club') and documento = '30111333';

-- Quien solo gestiona accesos: Secretaría seed, sin ser Admin.
insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
values (
  (select id from public.rol
    where clave = 'secretaria'
      and club_id = (select id from _t where clave = 'club')),
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'persona_acceso'),
  current_date
);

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

-- Cada club arranca con los seis roles seed, sin asignaciones de esos roles
-- salvo la de Secretaría de prueba. No quedan roles globales anteriores.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
  v_fijo boolean;
  v_asig int;
begin
  select count(*) into v_n
  from public.rol
  where club_id = (select id from _t where clave = 'club')
    and clave in ('admin_club', 'secretaria', 'entrenador', 'dt', 'manager', 'pf');
  if v_n <> 6 then
    raise exception 'El club debería tener los 6 roles seed, hay %', v_n;
  end if;

  select count(*) into v_n
  from public.rol
  where club_id = (select id from _t where clave = 'club_otro')
    and clave in ('admin_club', 'secretaria', 'entrenador', 'dt', 'manager', 'pf');
  if v_n <> 6 then
    raise exception 'El otro club también debería tener los 6 roles seed, hay %', v_n;
  end if;

  select count(*) into v_n from public.rol where not fijo and club_id is null;
  if v_n <> 0 then
    raise exception 'No deberían quedar roles globales anteriores, hay %', v_n;
  end if;

  select fijo into v_fijo from public.rol where clave = 'super_admin';
  if not v_fijo then
    raise exception 'Super Admin debería ser fijo';
  end if;

  select count(*) into v_asig
  from public.asignacion_rol a
  join public.rol r on r.id = a.rol_id
  where r.club_id = (select id from _t where clave = 'club_otro');
  if v_asig <> 0 then
    raise exception 'El seed no debería dejar asignaciones, hay %', v_asig;
  end if;
end;
$$;

-- El Super Admin crea un rol de club, también de nivel deporte y actividad
-- con permisos solo-club.
do $$
declare
  v_id uuid;
begin
  insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
  values (
    (select id from _t where clave = 'club'),
    'Coordinador de inferiores',
    'Visión global de las inferiores',
    'club',
    array['personas.ver', 'deportes.ver', 'divisiones_anio.ver']
  )
  returning id into v_id;
  insert into _t (clave, id) values ('coord', v_id);

  insert into public.rol (club_id, nombre, alcance, permisos)
  values (
    (select id from _t where clave = 'club'),
    'Coordinador de rugby',
    'deporte_club',
    array['deportes.ver', 'torneos.gestionar']
  );

  insert into public.rol (club_id, nombre, alcance, permisos)
  values (
    (select id from _t where clave = 'club'),
    'Coordinador infantil',
    'actividad',
    array['deportes.ver', 'club.editar']
  );
end;
$$;

-- Códigos desconocidos y permisos solo-club en división-año se rechazan.
do $$
begin
  begin
    insert into public.rol (club_id, nombre, alcance, permisos)
    values (
      (select id from _t where clave = 'club'),
      'Hack',
      'club',
      array['club.ver', 'no.existe']
    );
    raise exception 'Un código fuera del catálogo no debería guardarse';
  exception
    when others then
      if sqlerrm like '%fuera del catálogo%' then raise; end if;
      if sqlerrm not like '%catálogo%' then raise; end if;
  end;

  begin
    insert into public.rol (club_id, nombre, alcance, permisos)
    values (
      (select id from _t where clave = 'club'),
      'Hack división',
      'division_anio',
      array['entrenamientos.tomar_asistencia', 'club.editar']
    );
    raise exception 'Un permiso solo-club no debería entrar en división-año';
  exception
    when others then
      if sqlerrm like '%no debería entrar%' then raise; end if;
      if sqlerrm not like '%división-año%' and sqlerrm not like '%nivel club%' then
        raise;
      end if;
  end;
end;
$$;

-- Super Admin fijo: no se edita ni se borra (RLS + trigger).
do $$
declare
  v_n int;
begin
  update public.rol set nombre = 'Hack' where clave = 'super_admin';
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'No debería editarse el Super Admin fijo';
  end if;

  delete from public.rol where clave = 'super_admin';
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'No debería borrarse el Super Admin fijo';
  end if;

  select count(*) into v_n from public.rol where clave = 'super_admin';
  if v_n <> 1 then
    raise exception 'El Super Admin fijo debería seguir existiendo';
  end if;
end;
$$;
select pg_temp.salir();

-- El Admin del club crea, edita y borra roles de su club, incluido Admin de Club.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_admin uuid;
begin
  insert into public.rol (club_id, nombre, alcance, permisos)
  values (
    (select id from _t where clave = 'club'),
    'Kinesiólogo',
    'club',
    array['lesiones.ver', 'lesiones.gestionar']
  );

  select id into v_admin
  from public.rol
  where clave = 'admin_club'
    and club_id = (select id from _t where clave = 'club');

  update public.rol
  set nombre = 'Admin del club'
  where id = v_admin;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder editar Admin de Club';
  end if;

  delete from public.rol where id = v_admin;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar Admin de Club';
  end if;

  begin
    insert into public.rol (club_id, nombre, alcance, permisos)
    values (
      (select id from _t where clave = 'club_otro'),
      'No debe',
      'club',
      array['club.ver']
    );
    raise exception 'El Admin no debería crear roles de otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm like '%no debería crear%' then raise; end if;
      if sqlerrm not like '%row-level security%' then raise; end if;
  end;
end;
$$;
select pg_temp.salir();

-- Quien solo tiene acceso (gestionar accesos) no crea ni cambia roles.
select pg_temp.entrar('acceso');
do $$
declare
  v_n int;
begin
  begin
    insert into public.rol (club_id, nombre, alcance, permisos)
    values (
      (select id from _t where clave = 'club'),
      'No debe acceso',
      'club',
      array['club.ver']
    );
    raise exception 'Quien solo gestiona accesos no debería crear un rol';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm like '%no debería crear%' then raise; end if;
      if sqlerrm not like '%row-level security%' then raise; end if;
  end;

  update public.rol
  set nombre = 'Hack secretaria'
  where clave = 'secretaria'
    and club_id = (select id from _t where clave = 'club');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'Quien solo gestiona accesos no debería editar un rol';
  end if;
end;
$$;
select pg_temp.salir();

-- Sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.rol;
  if v_n <> 0 then
    raise exception 'Sin rol no debería ver roles, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Con asignación activa no se borra el rol; al revocar sí.
select pg_temp.entrar('super');
do $$
declare
  v_rol uuid := (select id from _t where clave = 'coord');
  v_n int;
begin
  insert into public.asignacion_rol (rol_id, club_id, persona_id, alta)
  values (
    v_rol,
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'persona'),
    current_date
  );

  begin
    delete from public.rol where id = v_rol;
    raise exception 'No debería borrarse un rol con asignación activa';
  exception
    when others then
      if sqlerrm like '%No debería borrarse%' then raise; end if;
      if sqlerrm not like '%asignación activa%' and sqlerrm not like '%asignaciones activas%' then
        raise;
      end if;
  end;

  update public.asignacion_rol
  set baja = current_date
  where rol_id = v_rol and baja is null;

  delete from public.rol where id = v_rol;
  select count(*) into v_n from public.rol where id = v_rol;
  if v_n <> 0 then
    raise exception 'Con la asignación revocada debería poderse borrar el rol';
  end if;
end;
$$;
select pg_temp.salir();

select 'Pruebas de RLS roles de cada club: ok' as resultado;

rollback;
