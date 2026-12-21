-- RLS de las posiciones de juego de la Persona (#192).
-- DT de M17 suma y quita a quien juega en M17 este año.
-- No edita a quien solo juega en M19, ni a quien este año no está en un plantel.
-- Entrenador ve y no edita. Sin plantel de ese deporte no se carga.
-- Una posición que ya no se ofrece no se suma; sí se quita.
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
    ('pjp-admin@ejemplo.test', 'Admin'),
    ('pjp-dt17@ejemplo.test', 'DT M17'),
    ('pjp-dt19@ejemplo.test', 'DT M19'),
    ('pjp-ent@ejemplo.test', 'Entrenador'),
    ('pjp-nadie@ejemplo.test', 'Sin rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'pjp-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'pjp-admin@ejemplo.test';
insert into _t select 'dt17', id from public.usuario where email = 'pjp-dt17@ejemplo.test';
insert into _t select 'dt19', id from public.usuario where email = 'pjp-dt19@ejemplo.test';
insert into _t select 'ent', id from public.usuario where email = 'pjp-ent@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'pjp-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values ('pjp-club', 'Club Posiciones Persona', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'pjp-club';

insert into public.club_miembro (club_id, usuario_id, rol)
select id, (select id from _t where clave = 'admin'), 'admin'
from public.club where slug = 'pjp-club';

insert into public.deporte (nombre, icono) values ('PJP Rugby', 'rugby');
insert into _t select 'deporte', id from public.deporte where nombre = 'PJP Rugby';

insert into public.club_deporte (club_id, deporte_id)
select (select id from _t where clave = 'club'), (select id from _t where clave = 'deporte');

insert into public.posicion_de_juego (deporte_id, nombre, orden, ofrecida)
values
  ((select id from _t where clave = 'deporte'), 'Wing', 1, true),
  ((select id from _t where clave = 'deporte'), 'Fullback', 2, false);
insert into _t select 'wing', id from public.posicion_de_juego
  where nombre = 'Wing' and deporte_id = (select id from _t where clave = 'deporte');
insert into _t select 'fullback', id from public.posicion_de_juego
  where nombre = 'Fullback' and deporte_id = (select id from _t where clave = 'deporte');

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'deporte'), 'M17', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'deporte'), 'M19', 2);
insert into _t select 'div17', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M17';
insert into _t select 'div19', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M19';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div17'),
    (select id from _t where clave = 'deporte'),
    extract(year from current_date)::integer
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div19'),
    (select id from _t where clave = 'deporte'),
    extract(year from current_date)::integer
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div17'),
    (select id from _t where clave = 'deporte'),
    extract(year from current_date)::integer - 1
  );
insert into _t select 'da17', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17')
    and anio = extract(year from current_date)::integer;
insert into _t select 'da19', id from public.division_anio
  where division_id = (select id from _t where clave = 'div19')
    and anio = extract(year from current_date)::integer;
insert into _t select 'da17pasado', id from public.division_anio
  where division_id = (select id from _t where clave = 'div17')
    and anio = extract(year from current_date)::integer - 1;

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'DT', 'Diecisiete', 'pjp-dt17', '1980-01-01', 'M', (select id from _t where clave = 'dt17')),
  ((select id from _t where clave = 'club'), 'DT', 'Diecinueve', 'pjp-dt19', '1980-01-01', 'M', (select id from _t where clave = 'dt19')),
  ((select id from _t where clave = 'club'), 'Entre', 'Nador', 'pjp-ent', '1980-01-01', 'M', (select id from _t where clave = 'ent')),
  ((select id from _t where clave = 'club'), 'Ana', 'Diecisiete', 'pjp-ana', '2010-01-01', 'F', null),
  ((select id from _t where clave = 'club'), 'Beto', 'Diecinueve', 'pjp-beto', '2008-01-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Cora', 'Pasado', 'pjp-cora', '2009-01-01', 'F', null),
  ((select id from _t where clave = 'club'), 'Dina', 'Nunca', 'pjp-dina', '2011-01-01', 'F', null);

insert into _t select 'ana', id from public.persona where documento = 'pjp-ana';
insert into _t select 'beto', id from public.persona where documento = 'pjp-beto';
insert into _t select 'cora', id from public.persona where documento = 'pjp-cora';
insert into _t select 'dina', id from public.persona where documento = 'pjp-dina';
insert into _t select 'persona_dt17', id from public.persona where documento = 'pjp-dt17';
insert into _t select 'persona_dt19', id from public.persona where documento = 'pjp-dt19';
insert into _t select 'persona_ent', id from public.persona where documento = 'pjp-ent';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'da17'), (select id from _t where clave = 'club'), (select id from _t where clave = 'ana')),
  ((select id from _t where clave = 'da19'), (select id from _t where clave = 'club'), (select id from _t where clave = 'beto')),
  ((select id from _t where clave = 'da17pasado'), (select id from _t where clave = 'club'), (select id from _t where clave = 'cora'));

insert into _t select 'rol_dt', id from public.rol where clave = 'dt' and club_id = (select id from _t where clave = 'club');
insert into _t select 'rol_ent', id from public.rol where clave = 'entrenador' and club_id = (select id from _t where clave = 'club');

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta, baja)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'persona_dt17'), (select id from _t where clave = 'rol_dt'), (select id from _t where clave = 'da17'), current_date, null),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'persona_dt19'), (select id from _t where clave = 'rol_dt'), (select id from _t where clave = 'da19'), current_date, null),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'persona_ent'), (select id from _t where clave = 'rol_ent'), (select id from _t where clave = 'da17'), current_date, null);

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

-- DT de M17 lee el catálogo y suma Wing a Ana.
select pg_temp.entrar('dt17');

do $$
begin
  if not exists (select 1 from public.posicion_de_juego where id = (select id from _t where clave = 'wing')) then
    raise exception 'el DT tenía que leer el catálogo de posiciones';
  end if;
end $$;

insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
select
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'ana'),
  (select id from _t where clave = 'deporte'),
  (select id from _t where clave = 'wing');

reset role;

-- DT de M17 no suma a Beto (M19) ni a Cora (solo el año pasado) ni a Dina (nunca jugó).
select pg_temp.entrar('dt17');

do $$
begin
  begin
    insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
    select (select id from _t where clave = 'club'), (select id from _t where clave = 'beto'),
           (select id from _t where clave = 'deporte'), (select id from _t where clave = 'wing');
    raise exception 'el DT de M17 no tenía que editar a quien juega en M19';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;

  begin
    insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
    select (select id from _t where clave = 'club'), (select id from _t where clave = 'cora'),
           (select id from _t where clave = 'deporte'), (select id from _t where clave = 'wing');
    raise exception 'el DT no tenía que editar a quien este año no está en un plantel';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;

  begin
    insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
    select (select id from _t where clave = 'club'), (select id from _t where clave = 'dina'),
           (select id from _t where clave = 'deporte'), (select id from _t where clave = 'wing');
    raise exception 'no se carga a quien nunca estuvo en un plantel';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;

  begin
    insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
    select (select id from _t where clave = 'club'), (select id from _t where clave = 'ana'),
           (select id from _t where clave = 'deporte'), (select id from _t where clave = 'fullback');
    raise exception 'no se suma una posición que ya no se ofrece';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
  end;
end $$;

reset role;

-- Admin edita a Cora, que este año no está en un plantel.
select pg_temp.entrar('admin');

insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
select
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'cora'),
  (select id from _t where clave = 'deporte'),
  (select id from _t where clave = 'wing');

reset role;

-- Fullback ya estaba en la lista de Ana: se puede quitar aunque no se ofrezca.
insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
select
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'ana'),
  (select id from _t where clave = 'deporte'),
  (select id from _t where clave = 'fullback');

select pg_temp.entrar('dt17');

delete from public.posicion_de_juego_persona
where persona_id = (select id from _t where clave = 'ana')
  and posicion_id = (select id from _t where clave = 'fullback');

do $$
begin
  if exists (
    select 1 from public.posicion_de_juego_persona
    where persona_id = (select id from _t where clave = 'ana')
      and posicion_id = (select id from _t where clave = 'fullback')
  ) then
    raise exception 'el DT tenía que poder quitar una posición que ya no se ofrece';
  end if;
end $$;

reset role;

-- Entrenador ve la lista de Ana y no la edita.
select pg_temp.entrar('ent');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona
    where persona_id = (select id from _t where clave = 'ana')
      and posicion_id = (select id from _t where clave = 'wing')
  ) then
    raise exception 'el entrenador tenía que ver la lista';
  end if;

  delete from public.posicion_de_juego_persona
  where persona_id = (select id from _t where clave = 'ana')
    and posicion_id = (select id from _t where clave = 'wing');
  if found then
    raise exception 'el entrenador no tenía que editar';
  end if;
end $$;

reset role;

-- Quien no tiene rol no lee.
select pg_temp.entrar('nadie');

do $$
begin
  if exists (
    select 1 from public.posicion_de_juego_persona
    where persona_id = (select id from _t where clave = 'ana')
  ) then
    raise exception 'quien no tiene rol no tenía que leer la lista';
  end if;
end $$;

reset role;

-- Deporte archivado: se ve y no se edita.
update public.club_deporte
set archivado_en = now()
where club_id = (select id from _t where clave = 'club')
  and deporte_id = (select id from _t where clave = 'deporte');

select pg_temp.entrar('admin');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona
    where persona_id = (select id from _t where clave = 'ana')
  ) then
    raise exception 'archivado: la lista se tenía que seguir viendo';
  end if;

  delete from public.posicion_de_juego_persona
  where persona_id = (select id from _t where clave = 'ana')
    and posicion_id = (select id from _t where clave = 'wing');
  if found then
    raise exception 'archivado: no se tenía que poder quitar';
  end if;
end $$;

reset role;
rollback;
