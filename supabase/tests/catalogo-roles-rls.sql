-- RLS del catálogo de roles (#142).
-- Solo el Super Admin lee y escribe. El Super Admin fijo no se edita ni se
-- borra. Un rol con asignaciones activas no se elimina. Corre en transacción
-- con rollback.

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
    ('rol-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'rol-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'rol-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'rol-admin@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'rol-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values ('rol-club', 'Club Atlético Ejemplo', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'rol-club';

insert into public.club_miembro (club_id, usuario_id, rol)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin');

insert into public.persona (
  club_id, nombre, apellido, documento, nacimiento, sexo
)
values (
  (select id from _t where clave = 'club'),
  'Ana', 'Gómez', '30111222', '1990-01-15', 'F'
);
insert into _t select 'persona', id from public.persona
where club_id = (select id from _t where clave = 'club') and documento = '30111222';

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

-- El seed dejó Super Admin fijo y los roles iniciales.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
  v_fijo boolean;
begin
  select count(*) into v_n from public.rol;
  if v_n < 7 then
    raise exception 'Deberían estar el Super Admin y los 6 roles seed, hay %', v_n;
  end if;

  select fijo into v_fijo from public.rol where clave = 'super_admin';
  if not v_fijo then
    raise exception 'Super Admin debería ser fijo';
  end if;
end;
$$;

-- El Super Admin crea un rol de club.
do $$
declare
  v_id uuid;
begin
  insert into public.rol (nombre, descripcion, alcance, permisos)
  values (
    'Coordinador de inferiores',
    'Visión global de las inferiores',
    'club',
    array['personas.ver', 'deportes.ver', 'divisiones_anio.ver']
  )
  returning id into v_id;
  insert into _t (clave, id) values ('coord', v_id);
end;
$$;

-- Códigos desconocidos y permisos solo-club en división-año se rechazan.
do $$
begin
  begin
    insert into public.rol (nombre, alcance, permisos)
    values ('Hack', 'club', array['club.ver', 'no.existe']);
    raise exception 'Un código fuera del catálogo no debería guardarse';
  exception
    when others then
      if sqlerrm like '%fuera del catálogo%' then raise; end if;
      if sqlerrm not like '%catálogo%' then raise; end if;
  end;

  begin
    insert into public.rol (nombre, alcance, permisos)
    values (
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

  begin
    insert into public.rol (nombre, alcance, permisos, fijo, clave)
    values ('Otro fijo', 'club', '{}'::text[], true, 'super_admin');
    raise exception 'No debería crearse otro rol fijo';
  exception
    when insufficient_privilege then null;
    when unique_violation then null;
    when others then
      if sqlerrm like '%No debería crearse%' then raise; end if;
      if sqlerrm not like '%row-level security%'
         and sqlerrm not like '%fijo%'
         and sqlerrm not like '%super_admin%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- Un Admin del club lee el catálogo para asignar, pero no lo escribe (#143).
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.rol;
  if v_n < 7 then
    raise exception 'El Admin debería ver el catálogo de roles para asignar, vio %', v_n;
  end if;

  begin
    insert into public.rol (nombre, alcance, permisos)
    values ('No debe', 'club', array['club.ver']);
    raise exception 'El Admin no debería poder crear un rol';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm like '%no debería poder crear%' then raise; end if;
      if sqlerrm not like '%row-level security%' then raise; end if;
  end;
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

select 'Pruebas de RLS catálogo roles: ok' as resultado;

rollback;
