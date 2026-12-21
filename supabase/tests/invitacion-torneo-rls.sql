-- RLS de invitaciones y participantes (#203).
-- El creador invita, incluido su propio club, y retira una pendiente.
-- El club invitado ve el torneo, acepta o rechaza, y no ve el de otro.
-- Un rechazo no se acepta después. La misma división-año puede aceptar dos invitaciones.
-- El creador ve las divisiones-año del otro club y no su plantel.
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
    ('inv-super@ejemplo.test', 'Super'),
    ('inv-admin@ejemplo.test', 'Admin Uno'),
    ('inv-otro@ejemplo.test', 'Admin Otro'),
    ('inv-ajeno@ejemplo.test', 'Admin Ajeno'),
    ('inv-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'inv-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'inv-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'inv-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'inv-otro@ejemplo.test';
insert into _t select 'ajeno', id from public.usuario where email = 'inv-ajeno@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'inv-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values
  ('inv-uno', 'Club Uno', '#1c1917'),
  ('inv-otro', 'Club Otro', '#1c1917'),
  ('inv-ajeno', 'Club Ajeno', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'inv-uno';
insert into _t select 'club_otro', id from public.club where slug = 'inv-otro';
insert into _t select 'club_ajeno', id from public.club where slug = 'inv-ajeno';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin'),
  ((select id from _t where clave = 'club_ajeno'), (select id from _t where clave = 'ajeno'), 'admin');

insert into public.deporte (nombre, icono) values ('Invitacion Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Invitacion Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M17 Uno', 1),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), 'M17 Otro', 1);
insert into _t select 'div_uno', id from public.division where nombre = 'M17 Uno';
insert into _t select 'div_otro', id from public.division where nombre = 'M17 Otro';

insert into public.division_anio (division_id, club_id, deporte_id, anio)
values
  ((select id from _t where clave = 'div_uno'), (select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), extract(year from now())::integer),
  ((select id from _t where clave = 'div_otro'), (select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), extract(year from now())::integer);
insert into _t
select 'da_uno', id from public.division_anio
where division_id = (select id from _t where clave = 'div_uno');
insert into _t
select 'da_otro', id from public.division_anio
where division_id = (select id from _t where clave = 'div_otro');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
values ((select id from _t where clave = 'club_otro'), 'Leo', 'Diaz', '30111222', '2006-03-01', 'M');
insert into _t select 'jugador', id from public.persona where documento = '30111222';

insert into public.plantel_jugador (division_anio_id, club_id, persona_id)
values (
  (select id from _t where clave = 'da_otro'),
  (select id from _t where clave = 'club_otro'),
  (select id from _t where clave = 'jugador')
);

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

create or replace function pg_temp.torneo_nuevo(p_club uuid, p_nombre text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into public.torneo (
    club_id, nombre, deporte_id, anio,
    puntos_ganado, puntos_empate, puntos_perdido,
    bonus_ofensivo_tipo, bonus_ofensivo_n, bonus_ofensivo_puntos,
    bonus_defensivo_margen, bonus_defensivo_puntos,
    desempate
  ) values (
    p_club, p_nombre, pg_temp.id('rugby'), extract(year from now())::integer,
    4, 2, 0,
    'tries', 4, 1,
    7, 1,
    array['puntos_entre_igualados']
  ) returning id into v_id;
  return v_id;
end;
$$;

-- El creador invita a su club y a otro. El otro todavía no veía el torneo.
select pg_temp.entrar('admin');
do $$
declare
  v_torneo uuid;
  v_propia uuid;
  v_otra uuid;
begin
  v_torneo := pg_temp.torneo_nuevo(pg_temp.id('club'), 'Copa invitaciones');
  insert into _t values ('torneo', v_torneo);

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club'), 'Club Uno A')
  returning id into v_propia;
  insert into _t values ('propia', v_propia);

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club_otro'), 'Club Otro')
  returning id into v_otra;
  insert into _t values ('otra', v_otra);

  if (select count(*) from public.invitacion_torneo where torneo_id = v_torneo) <> 2 then
    raise exception 'El creador no ve las dos invitaciones';
  end if;
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  if not exists (select 1 from public.torneo where id = pg_temp.id('torneo')) then
    raise exception 'El club invitado no ve el torneo';
  end if;
  if not exists (select 1 from public.invitacion_torneo where id = pg_temp.id('otra')) then
    raise exception 'El club invitado no ve su invitación';
  end if;
  if exists (select 1 from public.invitacion_torneo where id = pg_temp.id('propia')) then
    raise exception 'El club invitado vio la invitación de otro club';
  end if;
end;
$$;

select pg_temp.entrar('ajeno');
do $$
begin
  if exists (select 1 from public.torneo where id = pg_temp.id('torneo')) then
    raise exception 'Un club sin invitación vio el torneo';
  end if;
end;
$$;

-- El creador ve el nombre y las divisiones-año del otro club, no el plantel.
select pg_temp.entrar('admin');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n
  from public.divisiones_anio_de_club_en_torneo(pg_temp.id('torneo'), pg_temp.id('club_otro'));
  if v_n <> 1 then
    raise exception 'El creador no vio la división-año del club invitado';
  end if;
  select count(*) into v_n from public.clubes_para_invitar_torneo(pg_temp.id('torneo'));
  if v_n < 2 then
    raise exception 'El creador no pudo listar clubes para invitar';
  end if;
end;
$$;

-- Aceptar con una división-año, aunque el plantel no cumpla la condición.
select pg_temp.entrar('otro');
do $$
declare
  v_n integer;
begin
  update public.invitacion_torneo
  set estado = 'aceptada', division_anio_id = pg_temp.id('da_otro')
  where id = pg_temp.id('otra');
  if not exists (
    select 1 from public.invitacion_torneo
    where id = pg_temp.id('otra') and estado = 'aceptada'
  ) then
    raise exception 'El club no pudo aceptar anotando su división-año';
  end if;
  select count(*) into v_n from public.plantel_de_invitacion(pg_temp.id('otra'));
  if v_n <> 1 then
    raise exception 'El club que aceptó no vio su plantel';
  end if;
end;
$$;

select pg_temp.entrar('admin');
do $$
declare
  v_n integer;
begin
  select count(*) into v_n from public.plantel_de_invitacion(pg_temp.id('otra'));
  if v_n <> 0 then
    raise exception 'El creador vio el plantel del otro club';
  end if;
  if interno.torneo_divisiones_anio_anotadas(pg_temp.id('torneo')) <> 1 then
    raise exception 'La división-año anotada no quedó contada';
  end if;
end;
$$;

-- El rechazo queda y no se acepta después.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (pg_temp.id('torneo'), pg_temp.id('club_otro'), 'Club Otro B')
  returning id into v_id;
  insert into _t values ('rechazo', v_id);
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  update public.invitacion_torneo
  set estado = 'rechazada'
  where id = pg_temp.id('rechazo');
  begin
    update public.invitacion_torneo
    set estado = 'aceptada', division_anio_id = pg_temp.id('da_otro')
    where id = pg_temp.id('rechazo');
    raise exception 'Se aceptó una invitación rechazada';
  exception
    when raise_exception then
      if sqlerrm = 'Se aceptó una invitación rechazada' then
        raise;
      end if;
  end;
  if not exists (
    select 1 from public.invitacion_torneo
    where id = pg_temp.id('rechazo') and estado = 'rechazada'
  ) then
    raise exception 'El rechazo no quedó visible';
  end if;
end;
$$;

-- La misma división-año acepta una segunda invitación.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (pg_temp.id('torneo'), pg_temp.id('club_otro'), 'Club Otro C')
  returning id into v_id;
  insert into _t values ('segunda', v_id);
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  update public.invitacion_torneo
  set estado = 'aceptada', division_anio_id = pg_temp.id('da_otro')
  where id = pg_temp.id('segunda');
  if (
    select count(*) from public.invitacion_torneo
    where club_id = pg_temp.id('club_otro')
      and estado = 'aceptada'
      and division_anio_id = pg_temp.id('da_otro')
  ) <> 2 then
    raise exception 'La misma división-año no quedó en dos invitaciones';
  end if;
end;
$$;

-- Nombre visible: el club que aceptó y el creador. Queda el último.
select pg_temp.entrar('otro');
update public.invitacion_torneo
set nombre_visible = 'Otro A'
where id = (select id from _t where clave = 'otra');

select pg_temp.entrar('admin');
do $$
begin
  update public.invitacion_torneo
  set nombre_visible = 'Otro final'
  where id = pg_temp.id('otra');
  if not exists (
    select 1 from public.invitacion_torneo
    where id = pg_temp.id('otra') and nombre_visible = 'Otro final'
  ) then
    raise exception 'El creador no pudo cambiar el nombre visible';
  end if;
end;
$$;

-- Sacar un equipo aceptado lo deja pendiente otra vez. Retirar una pendiente.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  update public.invitacion_torneo
  set estado = 'pendiente'
  where id = pg_temp.id('segunda');
  if not exists (
    select 1 from public.invitacion_torneo
    where id = pg_temp.id('segunda') and estado = 'pendiente' and division_anio_id is null
  ) then
    raise exception 'Al sacar el equipo no volvió a pendiente';
  end if;

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (pg_temp.id('torneo'), pg_temp.id('club'), 'Club Uno B')
  returning id into v_id;
  insert into _t values ('retirar', v_id);
  update public.invitacion_torneo set estado = 'retirada' where id = v_id;
  if not exists (
    select 1 from public.invitacion_torneo where id = v_id and estado = 'retirada'
  ) then
    raise exception 'El creador no pudo retirar la invitación pendiente';
  end if;
end;
$$;

-- El creador suma y saca un rival externo.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_rival uuid;
begin
  insert into public.rival_externo (nombre, creado_por_club_id)
  values ('Once Unidos', pg_temp.id('club'))
  returning id into v_rival;
  insert into _t values ('rival', v_rival);
  insert into public.rival_externo_deporte (rival_id, deporte_id)
  values (v_rival, pg_temp.id('rugby'));

  insert into public.torneo_rival_externo (torneo_id, rival_externo_id)
  values (pg_temp.id('torneo'), pg_temp.id('rival'))
  returning id into v_id;
  insert into _t values ('rival_torneo', v_id);
  delete from public.torneo_rival_externo where id = v_id;
  if exists (select 1 from public.torneo_rival_externo where id = v_id) then
    raise exception 'El creador no pudo sacar el rival';
  end if;
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  begin
    insert into public.torneo_rival_externo (torneo_id, rival_externo_id)
    values (pg_temp.id('torneo'), pg_temp.id('rival'));
    raise exception 'El club invitado sumó un rival';
  exception
    when insufficient_privilege then null;
    when raise_exception then
      if sqlerrm = 'El club invitado sumó un rival' then
        raise;
      end if;
  end;
end;
$$;

-- Un torneo externo se ve recién con la invitación.
select pg_temp.entrar('super');
do $$
declare
  v_id uuid;
begin
  v_id := pg_temp.torneo_nuevo(null, 'Torneo de la unión');
  insert into _t values ('externo', v_id);
  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_id, pg_temp.id('club_otro'), 'Club Otro');
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  if not exists (select 1 from public.torneo where id = pg_temp.id('externo')) then
    raise exception 'El club invitado no vio el torneo externo';
  end if;
end;
$$;

select pg_temp.entrar('ajeno');
do $$
begin
  if exists (select 1 from public.torneo where id = pg_temp.id('externo')) then
    raise exception 'Un club sin invitación vio el torneo externo';
  end if;
end;
$$;

select pg_temp.salir();
rollback;
