-- Elementos personalizados (#240): RLS, validación de las piezas y guardar_predio().
-- El Super Admin crea, edita, borra y ubica. El Admin del club solo los lee.
-- El Admin de otro club y quien no tiene rol no los ven.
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
    ('personalizado-super@ejemplo.test', 'Super'),
    ('personalizado-admin@ejemplo.test', 'Admin Uno'),
    ('personalizado-otro@ejemplo.test', 'Admin Otro'),
    ('personalizado-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'personalizado-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'personalizado-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'personalizado-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'personalizado-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'personalizado-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('personalizado-uno', 'Club Uno', '#1c1917'),
  ('personalizado-otro', 'Club Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'personalizado-uno';
insert into _t select 'club_otro', id from public.club where slug = 'personalizado-otro';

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
  perform set_config('role', session_user::text, true);
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;


insert into public.sede (club_id, nombre) values
  (pg_temp.id('club'), 'Sede Uno'),
  (pg_temp.id('club_otro'), 'Sede Otra');
insert into _t select 'sede', id from public.sede where club_id = pg_temp.id('club');
insert into _t select 'sede_otra', id from public.sede where club_id = pg_temp.id('club_otro');

-- Una pieza válida, con los cambios que se le pasen.
create or replace function pg_temp.pieza(p_cambios jsonb default '{}')
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'tipo', 'arco', 'x', 0, 'y', 0, 'z', 0, 'ancho', 6, 'alto', 3.5, 'profundidad', 0.6,
    'rotacion', 0, 'color', 'cal', 'texto', 'CLUB UNO', 'techo', null
  ) || p_cambios;
$$;

create or replace function pg_temp.puestos(p_elemento text, p_predio_de text default 'sede')
returns bigint
language sql
as $$
  select count(*)
  from public.elemento_predio e
  join public.predio p on p.id = e.predio_id
  where p.sede_id = pg_temp.id(p_predio_de)
    and e.elemento_personalizado_id = pg_temp.id(p_elemento);
$$;

-- El Super Admin crea y edita.
select pg_temp.entrar('super');
do $$
declare
  v_id uuid;
begin
  insert into public.elemento_personalizado (club_id, nombre, piezas)
  values (pg_temp.id('club'), 'Arco de entrada', jsonb_build_array(pg_temp.pieza()))
  returning id into v_id;
  insert into _t values ('arco', v_id);

  insert into public.elemento_personalizado (club_id, nombre, piezas)
  values (pg_temp.id('club_otro'), 'Cartel', jsonb_build_array(pg_temp.pieza()))
  returning id into v_id;
  insert into _t values ('ajeno', v_id);

  update public.elemento_personalizado set nombre = 'Arco' where id = pg_temp.id('arco');
  if not found then
    raise exception 'El Super Admin tendría que poder editar un elemento personalizado';
  end if;
end;
$$;

-- La base no acepta piezas inválidas.
do $$
declare
  v_piezas jsonb;
begin
  foreach v_piezas in array array[
    '[]'::jsonb,
    '{}'::jsonb,
    '[1]'::jsonb,
    '[[]]'::jsonb,
    jsonb_build_array(pg_temp.pieza() - 'x'),
    jsonb_build_array(pg_temp.pieza('{"x": "0"}')),
    jsonb_build_array(pg_temp.pieza('{"y": -1}')),
    jsonb_build_array(pg_temp.pieza('{"ancho": 0}')),
    jsonb_build_array(pg_temp.pieza('{"alto": 51}')),
    jsonb_build_array(pg_temp.pieza('{"tipo": "esfera"}')),
    jsonb_build_array(pg_temp.pieza('{"color": "#ff0000"}')),
    jsonb_build_array(pg_temp.pieza('{"texto": "UN TEXTO DEMASIADO LARGO"}')),
    jsonb_build_array(pg_temp.pieza(), pg_temp.pieza('{"techo": "plano"}')),
    (select jsonb_agg(pg_temp.pieza()) from generate_series(1, 101))
  ] loop
    begin
      insert into public.elemento_personalizado (club_id, nombre, piezas)
      values (pg_temp.id('club'), 'Mal', v_piezas);
      raise exception 'La base aceptó piezas inválidas: %', left(v_piezas::text, 200);
    exception when check_violation then
      null;
    end;
  end loop;
end;
$$;

-- Ubicar: el mismo elemento dos veces, con y sin número.
do $$
begin
  perform public.guardar_predio(
    pg_temp.id('sede'), -37.3, -59.1, '[]', '[]',
    '[{"id": "00000000-0000-4000-8000-000000000001", "tipo": "arbol", "nombre": null, "este": 1, "norte": 1, "rotacion": 0, "medidas": {"copa": 6, "alto": 8}, "descripcion": null, "orden_leyenda": null}]',
    jsonb_build_array(
      jsonb_build_object('id', '00000000-0000-4000-8000-000000000002', 'elemento_id', pg_temp.id('arco'),
        'este', 10, 'norte', 20, 'rotacion', 90, 'escala', 1.5, 'descripcion', 'La entrada', 'orden_leyenda', 1),
      jsonb_build_object('id', '00000000-0000-4000-8000-000000000003', 'elemento_id', pg_temp.id('arco'),
        'este', 30, 'norte', 20, 'rotacion', 0, 'escala', 1, 'descripcion', null, 'orden_leyenda', null),
      -- Borrado mientras se editaba: se ignora.
      jsonb_build_object('id', '00000000-0000-4000-8000-000000000004', 'elemento_id', gen_random_uuid(),
        'este', 0, 'norte', 0, 'rotacion', 0, 'escala', 1, 'descripcion', null, 'orden_leyenda', null)
    )
  );
  if pg_temp.puestos('arco') <> 2 then
    raise exception 'El predio tendría que tener dos arcos y tiene %', pg_temp.puestos('arco');
  end if;

  -- Sin p_personalizados quedan como están.
  perform public.guardar_predio(pg_temp.id('sede'), -37.3, -59.1, '[]', '[]', '[]');
  if pg_temp.puestos('arco') <> 2 then
    raise exception 'Guardar sin elementos personalizados no los tiene que tocar';
  end if;

  -- El que no viene sale; el que viene se actualiza.
  perform public.guardar_predio(
    pg_temp.id('sede'), -37.3, -59.1, '[]', '[]', '[]',
    jsonb_build_array(
      jsonb_build_object('id', '00000000-0000-4000-8000-000000000002', 'elemento_id', pg_temp.id('arco'),
        'este', 11, 'norte', 20, 'rotacion', 90, 'escala', 2, 'descripcion', null, 'orden_leyenda', 1)
    )
  );
  if not exists (
    select 1 from public.elemento_predio
    where id = '00000000-0000-4000-8000-000000000002' and este = 11 and escala = 2 and en_leyenda
  ) or pg_temp.puestos('arco') <> 1 then
    raise exception 'guardar_predio() no reemplazó los elementos personalizados';
  end if;
end;
$$;

-- No se puede poner el elemento de otro club, ni una escala fuera de rango.
do $$
declare
  v_caso record;
begin
  for v_caso in
    select * from (values ('ajeno', 1.0), ('arco', 0.0), ('arco', 11.0)) as c(elemento, escala)
  loop
    begin
      perform public.guardar_predio(
        pg_temp.id('sede'), -37.3, -59.1, '[]', '[]', '[]',
        jsonb_build_array(
          jsonb_build_object('id', gen_random_uuid(), 'elemento_id', pg_temp.id(v_caso.elemento),
            'este', 0, 'norte', 0, 'rotacion', 0, 'escala', v_caso.escala, 'descripcion', null, 'orden_leyenda', null)
        )
      );
      raise exception 'Se guardó % con escala %', v_caso.elemento, v_caso.escala;
    exception when check_violation then
      null;
    end;
  end loop;
end;
$$;
select pg_temp.salir();

-- El Admin del club los lee y no los escribe.
select pg_temp.entrar('admin');
do $$
begin
  if (select count(*) from public.elemento_personalizado) <> 1 or pg_temp.puestos('arco') <> 1 then
    raise exception 'El Admin tendría que ver solo el elemento de su club';
  end if;
  begin
    insert into public.elemento_personalizado (club_id, nombre, piezas)
    values (pg_temp.id('club'), 'Del Admin', jsonb_build_array(pg_temp.pieza()));
    raise exception 'El Admin no tendría que poder crear un elemento personalizado';
  exception when insufficient_privilege then
    null;
  end;
  update public.elemento_personalizado set nombre = 'Cambiado';
  if found then
    raise exception 'El Admin no tendría que poder editar un elemento personalizado';
  end if;
  delete from public.elemento_personalizado;
  if found then
    raise exception 'El Admin no tendría que poder borrar un elemento personalizado';
  end if;
end;
$$;
select pg_temp.salir();

-- Otro club ve solo el suyo; quien no tiene rol, nada.
select pg_temp.entrar('otro');
do $$
begin
  if exists (select 1 from public.elemento_personalizado where club_id = pg_temp.id('club'))
    or pg_temp.puestos('arco') <> 0 then
    raise exception 'El Admin de otro club no tendría que ver los elementos de este';
  end if;
end;
$$;
select pg_temp.salir();

select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.elemento_personalizado) then
    raise exception 'Quien no tiene rol no tendría que ver elementos personalizados';
  end if;
end;
$$;
select pg_temp.salir();

-- Al borrar el elemento, sale de los predios.
select pg_temp.entrar('super');
do $$
begin
  delete from public.elemento_personalizado where id = pg_temp.id('arco');
  if not found or exists (
    select 1 from public.elemento_predio where id = '00000000-0000-4000-8000-000000000002'
  ) then
    raise exception 'Borrar el elemento tendría que sacarlo de los predios';
  end if;
end;
$$;
select pg_temp.salir();

select 'Elementos personalizados: OK';

rollback;
