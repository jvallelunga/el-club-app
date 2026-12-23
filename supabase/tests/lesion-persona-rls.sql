-- RLS de lesiones de la Persona (#146).
-- Admin y rol de club (lesiones.ver/gestionar) alcanzan todo el club. Un rol de
-- división-año solo las Personas de su plantel. Sin lesiones.ver no se lee nada
-- (ni lesión ni evolución). Entre clubes no se filtra nada. La evolución es de
-- solo agregado. El badge operativo no expone diagnóstico.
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
    ('les-admin@ejemplo.test', 'Admin Uno'),
    ('les-otro@ejemplo.test', 'Admin Otro'),
    ('les-kine@ejemplo.test', 'Kine Club'),
    ('les-dt@ejemplo.test', 'DT M18'),
    ('les-pf@ejemplo.test', 'PF M18'),
    ('les-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'les-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'les-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'les-otro@ejemplo.test';
insert into _t select 'kine', id from public.usuario where email = 'les-kine@ejemplo.test';
insert into _t select 'dt', id from public.usuario where email = 'les-dt@ejemplo.test';
insert into _t select 'pf', id from public.usuario where email = 'les-pf@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'les-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('les-uno', 'Club Atlético Ejemplo', '#1c1917'),
  ('les-otro', 'Club Deportivo Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'les-uno';
insert into _t select 'club_otro', id from public.club where slug = 'les-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Les Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Les Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M18', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M20', 2);
insert into _t select 'div18', id from public.division where nombre = 'M18'
  and club_id = (select id from _t where clave = 'club');
insert into _t select 'div20', id from public.division where nombre = 'M20'
  and club_id = (select id from _t where clave = 'club');

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div18'),
   (select id from _t where clave = 'rugby'), 2026),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'div20'),
   (select id from _t where clave = 'rugby'), 2026);
insert into _t select 'da18', id from public.division_anio
  where division_id = (select id from _t where clave = 'div18');
insert into _t select 'da20', id from public.division_anio
  where division_id = (select id from _t where clave = 'div20');

-- Personas: tres jugadoras/es, una de otro club y las de los usuarios con rol.
insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Ana', 'Pérez', 'les-ana', '2010-04-02', 'F', null),
  ((select id from _t where clave = 'club'), 'Leo', 'Díaz', 'les-leo', '2010-05-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Nico', 'Paz', 'les-nico', '2008-06-01', 'M', null),
  ((select id from _t where clave = 'club_otro'), 'Pablo', 'Ajeno', 'les-pablo', '2010-06-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Kine', 'Club', 'les-kine', '1985-01-01', 'M',
   (select id from _t where clave = 'kine')),
  ((select id from _t where clave = 'club'), 'Dt', 'Dieciocho', 'les-dt', '1985-01-01', 'M',
   (select id from _t where clave = 'dt')),
  ((select id from _t where clave = 'club'), 'Pf', 'Dieciocho', 'les-pf', '1985-01-01', 'M',
   (select id from _t where clave = 'pf'));
insert into _t select 'ana', id from public.persona where documento = 'les-ana';
insert into _t select 'leo', id from public.persona where documento = 'les-leo';
insert into _t select 'nico', id from public.persona where documento = 'les-nico';
insert into _t select 'pablo', id from public.persona where documento = 'les-pablo';
insert into _t select 'p_kine', id from public.persona where documento = 'les-kine';
insert into _t select 'p_dt', id from public.persona where documento = 'les-dt';
insert into _t select 'p_pf', id from public.persona where documento = 'les-pf';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'da18'), (select id from _t where clave = 'club'), (select id from _t where clave = 'ana')),
  ((select id from _t where clave = 'da18'), (select id from _t where clave = 'club'), (select id from _t where clave = 'leo')),
  ((select id from _t where clave = 'da20'), (select id from _t where clave = 'club'), (select id from _t where clave = 'nico'));

-- Roles armados «a mano»: el catálogo trae los permisos, no hay roles de lesiones predefinidos.
insert into public.rol (club_id, nombre, descripcion, alcance, permisos)
values
  ((select id from _t where clave = 'club'), 'Les Kinesiólogo', 'Lesiones de todo el club.', 'club',
   array['lesiones.ver', 'lesiones.gestionar']::text[]),
  ((select id from _t where clave = 'club'), 'Les DT lesiones', 'Lesiones de su división-año.', 'division_anio',
   array['lesiones.ver', 'lesiones.gestionar']::text[]),
  ((select id from _t where clave = 'club'), 'Les PF plantel', 'Solo ve el plantel.', 'division_anio',
   array['divisiones_anio.ver', 'entrenamientos.ver']::text[]);
insert into _t select 'rol_kine', id from public.rol where nombre = 'Les Kinesiólogo';
insert into _t select 'rol_dt', id from public.rol where nombre = 'Les DT lesiones';
insert into _t select 'rol_pf', id from public.rol where nombre = 'Les PF plantel';

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_kine'),
   (select id from _t where clave = 'rol_kine'), null, '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_dt'),
   (select id from _t where clave = 'rol_dt'), (select id from _t where clave = 'da18'), '2026-01-01'),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'p_pf'),
   (select id from _t where clave = 'rol_pf'), (select id from _t where clave = 'da18'), '2026-01-01');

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

-- El Admin crea dos lesiones activas de Ana (varias a la vez), con su entrada inicial.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_lesion uuid;
begin
  insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
  values
    (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-01', 'reposo_total', 'rodilla', 'Esguince'),
    (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-10', 'diferenciado', 'hombro', 'Sobrecarga');

  select id into v_lesion from public.lesion
  where persona_id = pg_temp.id('ana') and zona_cuerpo = 'rodilla';
  insert into public.lesion_evolucion (
    club_id, lesion_id, persona_id, autor_id, fecha_hora, estado_nuevo
  )
  values (
    pg_temp.id('club'), v_lesion, pg_temp.id('ana'), auth.uid(),
    '2026-11-01T12:00:00Z', 'reposo_total'
  );

  select count(*) into v_n from public.lesion
  where persona_id = pg_temp.id('ana') and estado <> 'alta';
  if v_n <> 2 then
    raise exception 'Ana debería tener dos lesiones activas, tiene %', v_n;
  end if;

  -- Cambio de estado + entrada.
  update public.lesion set estado = 'diferenciado' where id = v_lesion;
  insert into public.lesion_evolucion (
    club_id, lesion_id, persona_id, autor_id, fecha_hora, estado_anterior, estado_nuevo, nota
  )
  values (
    pg_temp.id('club'), v_lesion, pg_temp.id('ana'), auth.uid(),
    '2026-11-06T12:00:00Z', 'reposo_total', 'diferenciado', 'ya trota'
  );

  -- Con alta: fecha_alta_real obligatoria y no anterior al inicio.
  begin
    update public.lesion set estado = 'alta' where id = v_lesion;
    raise exception 'El alta sin fecha_alta_real no debería pasar';
  exception when check_violation then null;
  end;
  begin
    update public.lesion set estado = 'alta', fecha_alta_real = '2026-10-31' where id = v_lesion;
    raise exception 'El alta anterior al inicio no debería pasar';
  exception when check_violation then null;
  end;
  begin
    update public.lesion set fecha_alta_real = '2026-11-20' where id = v_lesion;
    raise exception 'fecha_alta_real sin alta no debería pasar';
  exception when check_violation then null;
  end;
  update public.lesion set estado = 'alta', fecha_alta_real = '2026-11-20' where id = v_lesion;

  -- Catálogos.
  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-01', 'reposo_total', 'pelo', 'x');
    raise exception 'Una zona fuera del catálogo no debería pasar';
  exception when check_violation then null;
  end;

  -- Persona de otro club: la FK compuesta lo frena.
  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('pablo'), '2026-11-01', 'reposo_total', 'pie', 'x');
    raise exception 'No debería anotar una lesión a una persona de otro club';
  exception when foreign_key_violation then null;
  end;

  -- No cambia de dueña.
  begin
    update public.lesion set persona_id = pg_temp.id('leo') where id = v_lesion;
    raise exception 'La lesión no debería cambiar de persona';
  exception when raise_exception or integrity_constraint_violation or others then
    if sqlerrm like 'La lesión no debería%' then raise; end if;
  end;

  -- Evolución de solo agregado: sin update ni delete desde la app.
  begin
    update public.lesion_evolucion set nota = 'editada' where lesion_id = v_lesion;
    raise exception 'La evolución no debería editarse';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.lesion_evolucion where lesion_id = v_lesion;
    raise exception 'La evolución no debería borrarse';
  exception when insufficient_privilege then null;
  end;

  -- Una entrada vacía no pasa.
  begin
    insert into public.lesion_evolucion (club_id, lesion_id, persona_id, autor_id)
    values (pg_temp.id('club'), v_lesion, pg_temp.id('ana'), auth.uid());
    raise exception 'Una entrada sin estado ni nota no debería pasar';
  exception when check_violation then null;
  end;

  -- El autor es quien la registra.
  begin
    insert into public.lesion_evolucion (club_id, lesion_id, persona_id, autor_id, nota)
    values (pg_temp.id('club'), v_lesion, pg_temp.id('ana'), pg_temp.id('kine'), 'suplantada');
    raise exception 'No debería poder firmar como otro autor';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- Nico (M20) con una lesión cargada por el Admin, para probar el alcance.
select pg_temp.entrar('admin');
insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
values (pg_temp.id('club'), pg_temp.id('nico'), '2026-11-05', 'reposo_total', 'tobillo', 'Esguince tobillo');
select pg_temp.salir();

-- Rol de club: ve y gestiona todo el club.
select pg_temp.entrar('kine');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.lesion;
  if v_n <> 3 then
    raise exception 'El rol de club debería ver 3 lesiones, vio %', v_n;
  end if;
  insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
  values (pg_temp.id('club'), pg_temp.id('nico'), '2026-11-06', 'diferenciado', 'pie', 'Golpe');
end $$;
select pg_temp.salir();

-- Rol de división-año con lesiones.*: solo el plantel de M18.
select pg_temp.entrar('dt');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.lesion where persona_id = pg_temp.id('ana');
  if v_n <> 2 then
    raise exception 'El DT de M18 debería ver las 2 lesiones de Ana, vio %', v_n;
  end if;
  select count(*) into v_n from public.lesion where persona_id = pg_temp.id('nico');
  if v_n <> 0 then
    raise exception 'El DT de M18 no debería ver lesiones de M20, vio %', v_n;
  end if;
  select count(*) into v_n from public.lesion_evolucion where persona_id = pg_temp.id('nico');
  if v_n <> 0 then
    raise exception 'El DT de M18 no debería ver evolución de M20';
  end if;

  insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
  values (pg_temp.id('club'), pg_temp.id('leo'), '2026-11-08', 'reposo_total', 'muslo', 'Contractura');

  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('nico'), '2026-11-08', 'reposo_total', 'muslo', 'x');
    raise exception 'El DT de M18 no debería cargar lesiones de M20';
  exception when insufficient_privilege then null;
  end;

  -- Quien no está en ningún plantel (Kine) no se alcanza con un rol de división-año.
  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('p_kine'), '2026-11-08', 'reposo_total', 'muslo', 'x');
    raise exception 'El DT no debería cargar lesiones de quien no está en su plantel';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- Sin lesiones.ver: no lee nada de la lesión, pero el badge sí.
select pg_temp.entrar('pf');
do $$
declare
  v_n int;
  v_estado text;
begin
  select count(*) into v_n from public.lesion;
  if v_n <> 0 then
    raise exception 'Sin lesiones.ver no debería ver lesiones, vio %', v_n;
  end if;
  select count(*) into v_n from public.lesion_evolucion;
  if v_n <> 0 then
    raise exception 'Sin lesiones.ver no debería ver evolución, vio %', v_n;
  end if;

  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-08', 'reposo_total', 'pie', 'x');
    raise exception 'Sin lesiones.gestionar no debería crear lesiones';
  exception when insufficient_privilege then null;
  end;
  update public.lesion set estado = 'diferenciado' where persona_id = pg_temp.id('ana');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'Sin lesiones.gestionar no debería editar lesiones';
  end if;

  -- Ana: una lesión en alta y una diferenciado activa => diferenciado.
  select estado into v_estado from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('ana')], '2026-11-15');
  if v_estado is distinct from 'diferenciado' then
    raise exception 'El PF debería ver el badge diferenciado de Ana, vio %', v_estado;
  end if;
  -- Antes del alta de la lesión de rodilla (20/11) y con el reposo previo: ya pasó a diferenciado.
  -- Leo: reposo_total desde el 8/11.
  select estado into v_estado from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('leo')], '2026-11-15');
  if v_estado is distinct from 'reposo_total' then
    raise exception 'El PF debería ver el badge reposo_total de Leo, vio %', v_estado;
  end if;
  -- Antes del inicio no hay badge. Después del alta (rodilla) queda solo la del hombro.
  select count(*) into v_n from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('leo')], '2026-11-07');
  if v_n <> 0 then
    raise exception 'Antes de fecha_inicio no debería haber badge';
  end if;
  -- Nico es de M20: el PF de M18 no accede a su plantel.
  select count(*) into v_n from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('nico')], '2026-11-15');
  if v_n <> 0 then
    raise exception 'El PF de M18 no debería ver el badge de M20';
  end if;
end $$;
select pg_temp.salir();

-- reposo_total gana sobre diferenciado (Ana tiene dos activas el 12/11 tras pasar la de rodilla a alta el 20/11).
select pg_temp.entrar('admin');
do $$
declare
  v_estado text;
begin
  insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
  values (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-12', 'reposo_total', 'pie', 'Fisura');
  select estado into v_estado from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('ana')], '2026-11-15');
  if v_estado is distinct from 'reposo_total' then
    raise exception 'reposo_total debería ganar sobre diferenciado, vio %', v_estado;
  end if;
  -- Cerrada la lesión de rodilla el 20/11, el 20/11 no cubre más esa lesión.
  select estado into v_estado from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('ana')], '2026-12-30');
  if v_estado is distinct from 'reposo_total' then
    raise exception 'La del pie sigue abierta, vio %', v_estado;
  end if;
end $$;
select pg_temp.salir();

-- Sin rol, y el Admin de otro club: nada.
select pg_temp.entrar('nadie');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.lesion;
  if v_n <> 0 then raise exception 'Sin rol no debería ver lesiones'; end if;
  select count(*) into v_n from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('ana')], '2026-11-15');
  if v_n <> 0 then raise exception 'Sin rol no debería ver badges'; end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.lesion;
  if v_n <> 0 then raise exception 'El Admin de otro club no debería ver lesiones, vio %', v_n; end if;
  select count(*) into v_n from public.lesion_evolucion;
  if v_n <> 0 then raise exception 'El Admin de otro club no debería ver evolución'; end if;
  select count(*) into v_n from public.estado_operativo_personas(
    pg_temp.id('club'), array[pg_temp.id('ana')], '2026-11-15');
  if v_n <> 0 then raise exception 'El Admin de otro club no debería ver badges'; end if;
  begin
    insert into public.lesion (club_id, persona_id, fecha_inicio, estado, zona_cuerpo, descripcion)
    values (pg_temp.id('club'), pg_temp.id('ana'), '2026-11-08', 'reposo_total', 'pie', 'x');
    raise exception 'El Admin de otro club no debería escribir en este club';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.salir();

-- Personas con lesión (#243): nombre y plantel de quien alcanza lesiones.ver.
select pg_temp.entrar('kine');
do $$
declare
  v_n int;
begin
  select count(distinct persona_id) into v_n
  from public.personas_con_lesion(pg_temp.id('club'));
  if v_n <> 3 then
    raise exception 'El rol de club debería ver a las 3 Personas con lesión, vio %', v_n;
  end if;
  select count(*) into v_n from public.personas_con_lesion(pg_temp.id('club_otro'));
  if v_n <> 0 then raise exception 'No debería ver Personas de otro club'; end if;
  -- El documento y el contacto siguen atados a personas.ver.
  select count(*) into v_n from public.persona where id <> pg_temp.id('p_kine');
  if v_n <> 0 then
    raise exception 'Con lesiones.ver no debería leer la tabla de Personas, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('dt');
do $$
declare
  v_n int;
begin
  select count(distinct persona_id) into v_n
  from public.personas_con_lesion(pg_temp.id('club'));
  if v_n <> 2 then
    raise exception 'El DT de M18 debería ver a Ana y a Leo, vio %', v_n;
  end if;
  if exists (
    select 1 from public.personas_con_lesion(pg_temp.id('club'))
    where division is distinct from 'M18' or persona_id = pg_temp.id('nico')
  ) then
    raise exception 'El DT de M18 no debería ver a nadie de otra división';
  end if;
  select count(*) into v_n from public.plantel_jugador;
  if v_n <> 2 then
    raise exception 'El DT de M18 debería leer solo su plantel, vio %', v_n;
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('pf');
do $$
begin
  if exists (select 1 from public.personas_con_lesion(pg_temp.id('club'))) then
    raise exception 'Sin lesiones.ver no debería saber quién tuvo una lesión';
  end if;
end $$;
select pg_temp.salir();

select pg_temp.entrar('otro');
do $$
begin
  if exists (select 1 from public.personas_con_lesion(pg_temp.id('club'))) then
    raise exception 'El Admin de otro club no debería ver Personas con lesión';
  end if;
end $$;
select pg_temp.salir();

-- Los permisos nuevos existen en el catálogo SQL y valen en un rol de división-año.
do $$
begin
  if not interno.codigo_permiso_conocido('lesiones.ver')
     or not interno.codigo_permiso_conocido('lesiones.gestionar') then
    raise exception 'Los permisos de lesiones deberían estar en el catálogo SQL';
  end if;
  if interno.codigo_permiso_solo_club('lesiones.ver')
     or interno.codigo_permiso_solo_club('lesiones.gestionar') then
    raise exception 'Los permisos de lesiones no son solo-club';
  end if;
end $$;

select 'ok: lesion-persona-rls';

rollback;
