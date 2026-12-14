-- Pruebas de RLS y coherencia del pase de asistencia (#150 / #132).
-- El Admin marca jugadores del plantel de su club. El de otro club y
-- alguien sin rol no. El Super Admin sí.
-- Presencia + participación + justificada; no hay lesionado ni staff.
-- Una sesión suspendida no acepta marcas. Salir del plantel no borra la
-- marca. Borrar la sesión sí. Permisos #144 intactos.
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
    ('asi-super@ejemplo.test', 'Super'),
    ('asi-admin@ejemplo.test', 'Admin Uno'),
    ('asi-otro@ejemplo.test', 'Admin Otro'),
    ('asi-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'asi-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'asi-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'asi-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'asi-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'asi-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('asi-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('asi-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'asi-uno';
insert into _t select 'club_otro', id from public.club where slug = 'asi-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Asi Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Asi Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M18', 1);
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

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
values
  ((select id from _t where clave = 'club'), 'Ana', 'Pérez', 'asi-ana', '2010-04-02', 'F'),
  ((select id from _t where clave = 'club'), 'Leo', 'Díaz', 'asi-leo', '2010-05-01', 'M'),
  ((select id from _t where clave = 'club'), 'Nico', 'Paz', 'asi-nico', '2010-06-01', 'M');
insert into _t select 'ana', id from public.persona where documento = 'asi-ana';
insert into _t select 'leo', id from public.persona where documento = 'asi-leo';
insert into _t select 'nico', id from public.persona where documento = 'asi-nico';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'anio'), (select id from _t where clave = 'club'), (select id from _t where clave = 'ana')),
  ((select id from _t where clave = 'anio'), (select id from _t where clave = 'club'), (select id from _t where clave = 'leo'));

insert into public.sesion_entrenamiento (
  club_id, division_anio_id, fecha, hora_inicio, hora_fin, lugar_externo, origen
)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'anio'),
    '2026-12-15', '19:00', '20:30', 'Cancha 1', 'extra'
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'anio'),
    '2026-12-17', '19:00', '20:30', 'Cancha 1', 'extra'
  );
insert into _t select 'sesion', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'anio') and fecha = '2026-12-15';
insert into _t select 'suspendida', id from public.sesion_entrenamiento
  where division_anio_id = (select id from _t where clave = 'anio') and fecha = '2026-12-17';

update public.sesion_entrenamiento
set suspendida = true, motivo_suspension = 'lluvia'
where id = (select id from _t where clave = 'suspendida');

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

-- El Admin marca, corrige, lee y borra la asistencia de su plantel.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_presencia text;
  v_participacion text;
  v_justificada boolean;
begin
  insert into public.asistencia_entrenamiento (
    club_id, sesion_id, persona_id, presencia, participacion, justificada, nota
  )
  values
    (
      pg_temp.id('club'), pg_temp.id('sesion'), pg_temp.id('ana'),
      'presente', 'diferenciado', false, 'hizo diferenciado'
    ),
    (
      pg_temp.id('club'), pg_temp.id('sesion'), pg_temp.id('leo'),
      'ausente', null, true, 'avisó por examen'
    );

  update public.asistencia_entrenamiento
  set presencia = 'ausente', participacion = null, justificada = false, nota = null
  where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('leo');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder corregir una marca, tocó %', v_n;
  end if;

  select count(*) into v_n from public.asistencia_entrenamiento
  where sesion_id = pg_temp.id('sesion');
  if v_n <> 2 then
    raise exception 'El Admin debería leer sus marcas, vio %', v_n;
  end if;

  select presencia, participacion, justificada
    into v_presencia, v_participacion, v_justificada
  from public.asistencia_entrenamiento
  where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('ana');
  if v_presencia <> 'presente' or v_participacion <> 'diferenciado' or v_justificada is distinct from false then
    raise exception 'La marca de Ana debería quedar presente/diferenciado';
  end if;

  -- Presente sin participación.
  begin
    update public.asistencia_entrenamiento
    set participacion = null
    where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('ana');
    raise exception 'No debería aceptar Presente sin participación';
  exception
    when check_violation then null;
  end;

  -- Presente justificado.
  begin
    update public.asistencia_entrenamiento
    set justificada = true
    where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('ana');
    raise exception 'No debería aceptar Presente justificado';
  exception
    when check_violation then null;
  end;

  -- Ausente con participación.
  begin
    update public.asistencia_entrenamiento
    set presencia = 'ausente', participacion = 'normal', justificada = false
    where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('ana');
    raise exception 'No debería aceptar Ausente con participación';
  exception
    when check_violation then null;
  end;

  -- Lesionado / presencia inválida.
  begin
    update public.asistencia_entrenamiento
    set presencia = 'lesionado'
    where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('ana');
    raise exception 'No debería aceptar presencia lesionado';
  exception
    when check_violation then null;
  end;

  -- Quien no está en el plantel (aunque sea socio) no entra. El staff tampoco:
  -- la fila es de un socio del plantel.
  begin
    insert into public.asistencia_entrenamiento (
      club_id, sesion_id, persona_id, presencia, participacion, justificada
    )
    values (
      pg_temp.id('club'), pg_temp.id('sesion'), pg_temp.id('nico'),
      'presente', 'normal', false
    );
    raise exception 'No debería anotar a quien no está en el plantel';
  exception
    when others then
      if sqlerrm not like '%solo de jugadores del plantel%' then
        raise;
      end if;
  end;

  -- Sesión suspendida: no se pasa.
  begin
    insert into public.asistencia_entrenamiento (
      club_id, sesion_id, persona_id, presencia, participacion, justificada
    )
    values (
      pg_temp.id('club'), pg_temp.id('suspendida'), pg_temp.id('ana'),
      'presente', 'normal', false
    );
    raise exception 'No debería pasar asistencia de una sesión suspendida';
  exception
    when others then
      if sqlerrm not like '%sesión suspendida%' then
        raise;
      end if;
  end;

  delete from public.asistencia_entrenamiento
  where sesion_id = pg_temp.id('sesion') and persona_id = pg_temp.id('leo');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar una marca, borró %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Admin de otro club no ve las marcas.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.asistencia_entrenamiento
  where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver la asistencia, vio %', v_n;
  end if;

  begin
    insert into public.asistencia_entrenamiento (
      club_id, sesion_id, persona_id, presencia, participacion, justificada
    )
    values (
      pg_temp.id('club'), pg_temp.id('sesion'), pg_temp.id('ana'),
      'ausente', null, false
    );
    raise exception 'El Admin de otro club no debería marcar';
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

-- Sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.asistencia_entrenamiento) then
    raise exception 'Alguien sin rol no debería ver la asistencia';
  end if;
end;
$$;
select pg_temp.salir();

-- Super Admin escribe.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.asistencia_entrenamiento (
    club_id, sesion_id, persona_id, presencia, participacion, justificada
  )
  values (
    pg_temp.id('club'), pg_temp.id('sesion'), pg_temp.id('leo'),
    'presente', 'normal', false
  );
  select count(*) into v_n from public.asistencia_entrenamiento
  where sesion_id = pg_temp.id('sesion');
  if v_n < 2 then
    raise exception 'El Super Admin debería ver las marcas, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Salir del plantel deja la marca. Borrar la sesión se la lleva.
do $$
declare
  v_n int;
begin
  delete from public.plantel_jugador
  where division_anio_id = (select id from _t where clave = 'anio')
    and persona_id = (select id from _t where clave = 'ana');

  select count(*) into v_n from public.asistencia_entrenamiento
  where persona_id = (select id from _t where clave = 'ana');
  if v_n <> 1 then
    raise exception 'Salir del plantel no debería borrar la marca, quedaron %', v_n;
  end if;

  delete from public.sesion_entrenamiento where id = (select id from _t where clave = 'sesion');
  select count(*) into v_n from public.asistencia_entrenamiento
  where sesion_id = (select id from _t where clave = 'sesion');
  if v_n <> 0 then
    raise exception 'Borrar la sesión debería llevarse la asistencia, quedaron %', v_n;
  end if;

  delete from public.division where id = (select id from _t where clave = 'div');
  select count(*) into v_n from public.asistencia_entrenamiento
  where club_id = (select id from _t where clave = 'club');
  if v_n <> 0 then
    raise exception 'Borrar la división debería llevarse la asistencia, quedaron %', v_n;
  end if;
end;
$$;

select 'Pruebas de RLS de asistencia: ok' as resultado;

rollback;
