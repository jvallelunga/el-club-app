-- RLS de jugadores del partido (#205).
-- Solo el DT de la división-año elige. El admin del club no elige.
-- El mismo jugador no entra en dos equipos el mismo día.
-- Corre dentro de una transacción que hace rollback.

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
    ('jpg-admin@ejemplo.test', 'Admin Jpg'),
    ('jpg-dt@ejemplo.test', 'DT Jpg'),
    ('jpg-otro@ejemplo.test', 'Admin Otro')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'jpg-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'jpg-admin@ejemplo.test';
insert into _t select 'dt', id from public.usuario where email = 'jpg-dt@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'jpg-otro@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('jpg-uno', 'Club Jpg', '#1c1917'),
  ('jpg-otro', 'Club Jpg Otro', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'jpg-uno';
insert into _t select 'club_otro', id from public.club where slug = 'jpg-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono) values ('Rugby jugadores', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Rugby jugadores';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M19 Jpg', 1),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), 'M19 Otro Jpg', 1);
insert into _t select 'div', id from public.division where nombre = 'M19 Jpg';
insert into _t select 'div_otro', id from public.division where nombre = 'M19 Otro Jpg';

insert into public.division_anio (division_id, club_id, deporte_id, anio)
values
  ((select id from _t where clave = 'div'), (select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), extract(year from now())::integer),
  ((select id from _t where clave = 'div_otro'), (select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), extract(year from now())::integer);
insert into _t select 'da', id from public.division_anio where division_id = (select id from _t where clave = 'div');
insert into _t select 'da_otro', id from public.division_anio where division_id = (select id from _t where clave = 'div_otro');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'DT', 'Jpg', 'jpg-dt', '1980-01-01', 'M', (select id from _t where clave = 'dt')),
  ((select id from _t where clave = 'club'), 'Juan', 'Jpg', 'jpg-juan', '2008-01-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Leo', 'Jpg', 'jpg-leo', '2008-02-01', 'M', null),
  ((select id from _t where clave = 'club'), 'Mayor', 'Jpg', 'jpg-mayor', '1990-01-01', 'M', null);
insert into _t select 'persona_dt', id from public.persona where documento = 'jpg-dt';
insert into _t select 'juan', id from public.persona where documento = 'jpg-juan';
insert into _t select 'leo', id from public.persona where documento = 'jpg-leo';
insert into _t select 'mayor', id from public.persona where documento = 'jpg-mayor';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values
  ((select id from _t where clave = 'da'), (select id from _t where clave = 'club'), (select id from _t where clave = 'juan')),
  ((select id from _t where clave = 'da'), (select id from _t where clave = 'club'), (select id from _t where clave = 'leo')),
  ((select id from _t where clave = 'da'), (select id from _t where clave = 'club'), (select id from _t where clave = 'mayor'));

insert into _t select 'rol_dt', id from public.rol where clave = 'dt' and club_id = (select id from _t where clave = 'club');
insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'persona_dt'),
  (select id from _t where clave = 'rol_dt'),
  (select id from _t where clave = 'da'),
  current_date
);

grant select, insert, delete on _t to authenticated;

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

select pg_temp.entrar('admin');
do $$
declare
  v_torneo uuid;
  v_a uuid;
  v_b uuid;
  v_partido uuid;
  v_otro uuid;
begin
  insert into public.torneo (
    club_id, nombre, deporte_id, anio,
    puntos_ganado, puntos_empate, puntos_perdido,
    bonus_ofensivo_tipo, bonus_ofensivo_n, bonus_ofensivo_puntos,
    bonus_defensivo_margen, bonus_defensivo_puntos,
    desempate
  ) values (
    pg_temp.id('club'), 'Copa jugadores', pg_temp.id('rugby'), extract(year from now())::integer,
    4, 2, 0, 'tries', 4, 1, 7, 1, array['puntos_entre_igualados']
  ) returning id into v_torneo;
  insert into _t values ('torneo', v_torneo);

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club'), 'Jpg A')
  returning id into v_a;
  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club'), 'Jpg B')
  returning id into v_b;
  insert into _t values ('equipo_a', v_a);
  insert into _t values ('equipo_b', v_b);

  update public.invitacion_torneo
  set estado = 'aceptada', division_anio_id = pg_temp.id('da')
  where id in (v_a, v_b);

  insert into public.partido_torneo (
    torneo_id, local_id, visitante_id, fecha, hora,
    lugar_tipo, lugar_texto
  ) values (
    v_torneo, v_a, v_b, '2026-09-12', '15:00', 'escrito', 'Cancha'
  ) returning id into v_partido;
  insert into _t values ('partido', v_partido);

  insert into public.partido_torneo (
    torneo_id, local_id, visitante_id, fecha, hora,
    lugar_tipo, lugar_texto
  ) values (
    v_torneo, v_b, v_a, '2026-09-12', '17:00', 'escrito', 'Cancha'
  ) returning id into v_otro;
  insert into _t values ('partido_b', v_otro);
end;
$$;

-- El admin del club no elige.
select pg_temp.entrar('admin');
do $$
begin
  begin
    insert into public.jugador_partido_torneo (partido_id, invitacion_id, persona_id)
    values (pg_temp.id('partido'), pg_temp.id('equipo_a'), pg_temp.id('juan'));
    raise exception 'El admin eligió un jugador';
  exception
    when insufficient_privilege then null;
    when raise_exception then
      if sqlerrm = 'El admin eligió un jugador' then raise; end if;
  end;
end;
$$;

-- El DT lee el rol asignado y el torneo donde su división está anotada.
select pg_temp.entrar('dt');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.rol where clave = 'dt' and club_id = pg_temp.id('club');
  if v_n <> 1 then
    raise exception 'El DT no leyó su rol';
  end if;
  select count(*) into v_n from public.torneo where id = pg_temp.id('torneo');
  if v_n <> 1 then
    raise exception 'El DT no vio el torneo';
  end if;
  select count(*) into v_n
  from public.nombres_de_clubes_del_torneo(pg_temp.id('torneo'));
  if v_n <> 1 then
    raise exception 'El DT no leyó el nombre de su club';
  end if;
  select count(*) into v_n
  from public.divisiones_anio_de_club_en_torneo(pg_temp.id('torneo'), pg_temp.id('club'));
  if v_n < 1 then
    raise exception 'El DT no leyó las divisiones-año del torneo';
  end if;
  select count(*) into v_n
  from public.plantel_de_invitacion(pg_temp.id('equipo_a'));
  if v_n <> 3 then
    raise exception 'El DT no leyó el plantel de la invitación';
  end if;
end;
$$;

-- El DT lee el plantel del deporte. Otro club no.
select pg_temp.entrar('dt');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n
  from public.jugadores_del_deporte_para_partido(pg_temp.id('partido'), pg_temp.id('equipo_a'));
  if v_n <> 3 then
    raise exception 'El DT no leyó el plantel del deporte';
  end if;
end;
$$;

select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n
  from public.jugadores_del_deporte_para_partido(pg_temp.id('partido'), pg_temp.id('equipo_a'));
  if v_n <> 0 then
    raise exception 'Otro club leyó el plantel';
  end if;
end;
$$;

-- Quien no cumple la condición del torneo no entra.
select pg_temp.entrar('admin');
update public.torneo
set condicion = '{"conector":"Y","items":[{"campo":"edad","hasta":19}]}'::jsonb
where id = pg_temp.id('torneo');

select pg_temp.entrar('dt');
do $$
begin
  begin
    insert into public.jugador_partido_torneo (partido_id, invitacion_id, persona_id)
    values (pg_temp.id('partido'), pg_temp.id('equipo_a'), pg_temp.id('mayor'));
    raise exception 'Entró un jugador que no cumple la condición';
  exception
    when raise_exception then
      if sqlerrm = 'Entró un jugador que no cumple la condición' then raise; end if;
  end;
end;
$$;

-- El DT elige y el mismo jugador no entra en el otro equipo ese día.
select pg_temp.entrar('dt');
do $$
declare
  v_n integer;
begin
  insert into public.jugador_partido_torneo (partido_id, invitacion_id, persona_id)
  values (pg_temp.id('partido'), pg_temp.id('equipo_a'), pg_temp.id('juan'));

  select count(*) into v_n
  from public.jugador_partido_torneo
  where partido_id = pg_temp.id('partido')
    and persona_id = pg_temp.id('juan');
  if v_n <> 1 then
    raise exception 'El DT no pudo elegir';
  end if;

  begin
    insert into public.jugador_partido_torneo (partido_id, invitacion_id, persona_id)
    values (pg_temp.id('partido_b'), pg_temp.id('equipo_b'), pg_temp.id('juan'));
    raise exception 'El jugador quedó en dos equipos el mismo día';
  exception
    when raise_exception then
      if sqlerrm = 'El jugador quedó en dos equipos el mismo día' then raise; end if;
  end;

  insert into public.jugador_partido_torneo (partido_id, invitacion_id, persona_id)
  values (pg_temp.id('partido'), pg_temp.id('equipo_a'), pg_temp.id('leo'));
end;
$$;

select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.jugador_partido_torneo;
  if v_n <> 0 then
    raise exception 'Otro club vio los jugadores';
  end if;
end;
$$;

select pg_temp.salir();
rollback;
select 'jugador-partido-torneo-rls ok';
