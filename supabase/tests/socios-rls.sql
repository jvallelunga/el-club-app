-- Pruebas de RLS de los socios del club (#55, #109).
-- El Admin del club y el Super Admin cargan, leen, editan y borran los socios
-- de ese club. El Admin de otro club y alguien sin rol no.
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
    ('soc-super@ejemplo.test', 'Super'),
    ('soc-admin@ejemplo.test', 'Admin Uno'),
    ('soc-otro@ejemplo.test', 'Admin Otro'),
    ('soc-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'soc-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'soc-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'soc-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'soc-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'soc-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('soc-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('soc-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'soc-uno';
insert into _t select 'club_otro', id from public.club where slug = 'soc-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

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

-- El Admin carga un socio, lo lee, lo edita y lo borra. No puede cargarlo en otro club.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_n int;
  v_nombre text;
begin
  insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
  values (pg_temp.id('club'), 'Ana', 'López', '30111222', '1994-03-12', 'F')
  returning id into v_id;

  select count(*) into v_n from public.persona where club_id = pg_temp.id('club');
  if v_n <> 1 then
    raise exception 'El Admin debería leer los socios de su club, vio %', v_n;
  end if;

  update public.persona set nombre = 'Ana María' where id = v_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder editar un socio de su club';
  end if;
  select nombre into v_nombre from public.persona where id = v_id;
  if v_nombre <> 'Ana María' then
    raise exception 'El Admin debería ver el nombre editado, vio %', v_nombre;
  end if;

  delete from public.persona where id = v_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar un socio de su club';
  end if;

  begin
    insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
    values (pg_temp.id('club_otro'), 'Ana', 'López', '30111222', '1994-03-12', 'F');
    raise exception 'El Admin no debería poder cargar socios en otro club';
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

-- El documento no se repite dentro del club.
select pg_temp.entrar('admin');
do $$
begin
  insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
  values (pg_temp.id('club'), 'Ana', 'López', '30111222', '1994-03-12', 'F');
  begin
    insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
    values (pg_temp.id('club'), 'Otro', 'Nombre', '30111222', '1990-01-01', 'M');
    raise exception 'El club no debería aceptar dos socios con el mismo documento';
  exception when unique_violation then null;
  end;
end;
$$;
select pg_temp.salir();

-- El Admin de otro club no lee, no edita, no borra y no carga socios de este club.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.persona where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver los socios de este club, vio %', v_n;
  end if;

  update public.persona set nombre = 'Hack' where club_id = pg_temp.id('club');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería poder editar socios de este club';
  end if;

  delete from public.persona where club_id = pg_temp.id('club');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería poder borrar socios de este club';
  end if;

  begin
    insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
    values (pg_temp.id('club'), 'Luis', 'Pérez', '27888999', '1988-05-02', 'M');
    raise exception 'El Admin de otro club no debería poder cargar socios en este club';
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

-- Alguien sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.persona) then
    raise exception 'Alguien sin rol no debería ver socios';
  end if;
end;
$$;
select pg_temp.salir();

-- El Super Admin ve y escribe los socios de cualquier club.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
  values (pg_temp.id('club_otro'), 'Inés', 'Pereyra', '25666777', '1985-11-20', 'F');

  select count(*) into v_n from public.persona
  where club_id in (pg_temp.id('club'), pg_temp.id('club_otro'));
  if v_n <> 2 then
    raise exception 'El Super Admin debería ver los socios de todos los clubes, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Las fotos viven en el bucket privado. El Admin las lee, sube, actualiza y
-- borra en la carpeta de su club. El de otro club y alguien sin rol, no.
grant select, insert, update, delete on storage.objects to authenticated;

select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_ruta text := pg_temp.id('club')::text || '/ana.jpg';
begin
  insert into storage.objects (bucket_id, name)
  values ('fotos-socios', v_ruta);

  select count(*) into v_n
  from storage.objects
  where bucket_id = 'fotos-socios' and name = v_ruta;
  if v_n <> 1 then
    raise exception 'El Admin debería leer la foto de un socio de su club, vio %', v_n;
  end if;

  update storage.objects
  set metadata = '{"x":1}'::jsonb
  where bucket_id = 'fotos-socios' and name = v_ruta;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder actualizar la foto de un socio de su club';
  end if;

  begin
    insert into storage.objects (bucket_id, name)
    values ('fotos-socios', pg_temp.id('club_otro')::text || '/ana.jpg');
    raise exception 'El Admin no debería subir fotos en la carpeta de otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;

  begin
    insert into storage.objects (bucket_id, name)
    values ('fotos-socios', 'sin-club/ana.jpg');
    raise exception 'Una foto sin la carpeta del club no debería subirse';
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

select pg_temp.entrar('otro');
do $$
declare
  v_n int;
  v_ruta text := pg_temp.id('club')::text || '/ana.jpg';
begin
  select count(*) into v_n
  from storage.objects
  where bucket_id = 'fotos-socios' and name = v_ruta;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver esa foto, vio %', v_n;
  end if;

  delete from storage.objects
  where bucket_id = 'fotos-socios' and name = v_ruta;
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería poder borrar esa foto';
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'fotos-socios') then
    raise exception 'Alguien sin rol no debería ver fotos de socios';
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  select count(*) into v_n
  from storage.objects
  where bucket_id = 'fotos-socios'
    and name = pg_temp.id('club')::text || '/ana.jpg';
  if v_n <> 1 then
    raise exception 'El Super Admin debería ver la foto, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  delete from storage.objects
  where bucket_id = 'fotos-socios'
    and name = pg_temp.id('club')::text || '/ana.jpg';
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar la foto de un socio de su club';
  end if;
end;
$$;
select pg_temp.salir();


-- #165: la membresía de Socio ya no forma parte del modelo.
do $$
begin
  if to_regclass('public.membresia_socio') is not null then
    raise exception 'La tabla membresia_socio debería haber sido eliminada';
  end if;
  if to_regclass('public.persona') is null then
    raise exception 'La tabla persona debe seguir existiendo';
  end if;
  if to_regclass('public.historial_persona') is null then
    raise exception 'La tabla historial_persona debe seguir existiendo';
  end if;
  if to_regclass('public.plantel_jugador') is null then
    raise exception 'La tabla plantel_jugador debe seguir existiendo';
  end if;
  if to_regclass('public.staff_division_anio') is null then
    raise exception 'La tabla staff_division_anio debe seguir existiendo';
  end if;
  if to_regclass('public.asignacion_rol') is null then
    raise exception 'La tabla asignacion_rol debe seguir existiendo';
  end if;
  if to_regclass('public.lesion') is null then
    raise exception 'La tabla lesion debe seguir existiendo';
  end if;
  if to_regclass('public.asistencia_entrenamiento') is null then
    raise exception 'La tabla asistencia_entrenamiento debe seguir existiendo';
  end if;
end;
$$;

select 'Pruebas de RLS de los socios: ok' as resultado;

rollback;
