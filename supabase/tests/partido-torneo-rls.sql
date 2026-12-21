-- RLS de partidos, resultado corto y no presentación (#204).
-- El creador carga el partido. El club que juega envía el resultado.
-- El otro club ve el partido y no la propuesta ajena. El creador confirma.
-- Con resultado no se cambian los participantes ni se borra el partido.
-- Un equipo con partidos no se saca. El torneo no se borra con propuesta o resultado.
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
    ('par-admin@ejemplo.test', 'Admin Uno'),
    ('par-otro@ejemplo.test', 'Admin Otro'),
    ('par-ajeno@ejemplo.test', 'Admin Ajeno')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'par-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'par-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'par-otro@ejemplo.test';
insert into _t select 'ajeno', id from public.usuario where email = 'par-ajeno@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values
  ('par-uno', 'Club Uno', '#1c1917'),
  ('par-otro', 'Club Otro', '#1c1917'),
  ('par-ajeno', 'Club Ajeno', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'par-uno';
insert into _t select 'club_otro', id from public.club where slug = 'par-otro';
insert into _t select 'club_ajeno', id from public.club where slug = 'par-ajeno';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin'),
  ((select id from _t where clave = 'club_ajeno'), (select id from _t where clave = 'ajeno'), 'admin');

insert into public.deporte (nombre, icono) values ('Rugby partido', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Rugby partido';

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

insert into public.sede (club_id, nombre)
values ((select id from _t where clave = 'club'), 'Sede Uno');
insert into _t select 'sede', id from public.sede where nombre = 'Sede Uno';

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

-- Armado: torneo, dos equipos aceptados y un rival con sede.
select pg_temp.entrar('admin');
do $$
declare
  v_torneo uuid;
  v_propia uuid;
  v_otra uuid;
  v_rival uuid;
  v_rival_torneo uuid;
  v_sede_rival uuid;
begin
  insert into public.torneo (
    club_id, nombre, deporte_id, anio,
    puntos_ganado, puntos_empate, puntos_perdido,
    bonus_ofensivo_tipo, bonus_ofensivo_n, bonus_ofensivo_puntos,
    bonus_defensivo_margen, bonus_defensivo_puntos,
    desempate
  ) values (
    pg_temp.id('club'), 'Copa partidos', pg_temp.id('rugby'), extract(year from now())::integer,
    4, 2, 0, 'tries', 4, 1, 7, 1, array['puntos_entre_igualados']
  ) returning id into v_torneo;
  insert into _t values ('torneo', v_torneo);

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club'), 'Club Uno')
  returning id into v_propia;
  insert into _t values ('propia', v_propia);

  insert into public.invitacion_torneo (torneo_id, club_id, nombre_visible)
  values (v_torneo, pg_temp.id('club_otro'), 'Club Otro')
  returning id into v_otra;
  insert into _t values ('otra', v_otra);

  update public.invitacion_torneo
  set estado = 'aceptada', division_anio_id = pg_temp.id('da_uno')
  where id = v_propia;

  insert into public.rival_externo (nombre, creado_por_club_id)
  values ('Once Unidos', pg_temp.id('club'))
  returning id into v_rival;
  insert into _t values ('rival', v_rival);
  insert into public.rival_externo_deporte (rival_id, deporte_id)
  values (v_rival, pg_temp.id('rugby'));

  insert into public.rival_externo_sede (rival_id, nombre)
  values (v_rival, 'Predio Once')
  returning id into v_sede_rival;
  insert into _t values ('sede_rival', v_sede_rival);

  insert into public.torneo_rival_externo (torneo_id, rival_externo_id)
  values (v_torneo, v_rival)
  returning id into v_rival_torneo;
  insert into _t values ('rival_torneo', v_rival_torneo);
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  update public.invitacion_torneo
  set estado = 'aceptada', division_anio_id = pg_temp.id('da_otro')
  where id = pg_temp.id('otra');
end;
$$;

-- El creador carga un partido contra el otro club y otro contra el rival.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
  v_n integer;
begin
  insert into public.partido_torneo (
    torneo_id, local_id, visitante_id, fecha, hora,
    lugar_tipo, sede_id, lugar_texto
  ) values (
    pg_temp.id('torneo'), pg_temp.id('propia'), pg_temp.id('otra'),
    '2026-09-12', '15:00', 'sede_club', pg_temp.id('sede'), 'Sede Uno'
  ) returning id into v_id;
  insert into _t values ('partido', v_id);

  insert into public.partido_torneo (
    torneo_id, local_id, visitante_id, fecha, hora,
    lugar_tipo, rival_sede_id, lugar_texto
  ) values (
    pg_temp.id('torneo'), pg_temp.id('propia'), pg_temp.id('rival_torneo'),
    '2026-09-19', '16:00', 'sede_rival', pg_temp.id('sede_rival'), 'Predio Once'
  ) returning id into v_id;
  insert into _t values ('partido_rival', v_id);

  select count(*) into v_n from public.participantes_del_torneo(pg_temp.id('torneo'));
  if v_n <> 3 then
    raise exception 'El creador no vio los tres participantes';
  end if;
  select count(*) into v_n from public.lugares_para_partido_torneo(pg_temp.id('torneo'));
  if v_n < 2 then
    raise exception 'El creador no vio las sedes del partido';
  end if;
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  if not exists (select 1 from public.partido_torneo where id = pg_temp.id('partido')) then
    raise exception 'El club invitado no vio el partido';
  end if;
  begin
    insert into public.partido_torneo (
      torneo_id, local_id, visitante_id, fecha, hora, lugar_tipo, lugar_texto
    ) values (
      pg_temp.id('torneo'), pg_temp.id('propia'), pg_temp.id('otra'),
      '2026-09-26', '15:00', 'escrito', 'Cancha'
    );
    raise exception 'El club invitado cargó un partido';
  exception
    when insufficient_privilege then null;
    when raise_exception then
      if sqlerrm = 'El club invitado cargó un partido' then
        raise;
      end if;
  end;
end;
$$;

select pg_temp.entrar('ajeno');
do $$
begin
  if exists (select 1 from public.partido_torneo where id = pg_temp.id('partido')) then
    raise exception 'Un club sin invitación vio el partido';
  end if;
end;
$$;

-- El club que juega envía. El creador ve la propuesta. El creador, que también juega, no ve la ajena hasta... 
-- El creador sí ve todas porque ve como creador. El otro club no ve la del creador.
select pg_temp.entrar('otro');
do $$
begin
  insert into public.propuesta_resultado (
    partido_id, club_id, puntos_local, puntos_visitante, tries_local, tries_visitante
  ) values (
    pg_temp.id('partido'), pg_temp.id('club_otro'), 14, 21, 2, 3
  );
  if not exists (
    select 1 from public.propuesta_resultado
    where partido_id = pg_temp.id('partido') and club_id = pg_temp.id('club_otro')
  ) then
    raise exception 'El club que juega no pudo enviar el resultado';
  end if;
end;
$$;

select pg_temp.entrar('admin');
do $$
begin
  if not exists (
    select 1 from public.propuesta_resultado
    where partido_id = pg_temp.id('partido') and club_id = pg_temp.id('club_otro')
  ) then
    raise exception 'El creador no vio la propuesta';
  end if;
  insert into public.propuesta_resultado (
    partido_id, club_id, puntos_local, puntos_visitante, tries_local, tries_visitante
  ) values (
    pg_temp.id('partido'), pg_temp.id('club'), 17, 21, 2, 3
  );
  if interno.torneo_tiene_resultado_o_propuesta(pg_temp.id('torneo')) is not true then
    raise exception 'La propuesta pendiente no bloqueó el borrado del torneo';
  end if;
  begin
    delete from public.partido_torneo where id = pg_temp.id('partido');
    raise exception 'Se borró un partido con propuesta pendiente';
  exception
    when raise_exception then
      if sqlerrm = 'Se borró un partido con propuesta pendiente' then
        raise;
      end if;
  end;
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  if exists (
    select 1 from public.propuesta_resultado
    where partido_id = pg_temp.id('partido') and club_id = pg_temp.id('club')
  ) then
    raise exception 'Un club vio la propuesta del otro';
  end if;
  begin
    update public.partido_torneo
    set puntos_local = 17, puntos_visitante = 21,
        tries_local = 2, tries_visitante = 3, confirmado_en = now()
    where id = pg_temp.id('partido');
    if exists (
      select 1 from public.partido_torneo
      where id = pg_temp.id('partido') and confirmado_en is not null
    ) then
      raise exception 'El club confirmó el resultado';
    end if;
  exception
    when insufficient_privilege then null;
    when raise_exception then
      if sqlerrm = 'El club confirmó el resultado' then
        raise;
      end if;
  end;
end;
$$;

-- El creador confirma. Las propuestas se van. Después solo él cambia el resultado.
select pg_temp.entrar('admin');
do $$
begin
  update public.partido_torneo
  set puntos_local = 17, puntos_visitante = 21,
      tries_local = 2, tries_visitante = 3, confirmado_en = now()
  where id = pg_temp.id('partido');
  if exists (select 1 from public.propuesta_resultado where partido_id = pg_temp.id('partido')) then
    raise exception 'La propuesta quedó después de confirmar';
  end if;
  begin
    update public.partido_torneo
    set local_id = pg_temp.id('rival_torneo')
    where id = pg_temp.id('partido');
    raise exception 'Se cambiaron los participantes con resultado confirmado';
  exception
    when raise_exception then
      if sqlerrm = 'Se cambiaron los participantes con resultado confirmado' then
        raise;
      end if;
  end;
  begin
    delete from public.partido_torneo where id = pg_temp.id('partido');
    raise exception 'Se borró un partido con resultado confirmado';
  exception
    when raise_exception then
      if sqlerrm = 'Se borró un partido con resultado confirmado' then
        raise;
      end if;
  end;
  begin
    update public.invitacion_torneo
    set estado = 'pendiente', division_anio_id = null
    where id = pg_temp.id('propia');
    raise exception 'Se sacó un equipo con partidos';
  exception
    when raise_exception then
      if sqlerrm = 'Se sacó un equipo con partidos' then
        raise;
      end if;
  end;
end;
$$;

select pg_temp.entrar('otro');
do $$
begin
  begin
    insert into public.propuesta_resultado (
      partido_id, club_id, puntos_local, puntos_visitante, tries_local, tries_visitante
    ) values (
      pg_temp.id('partido'), pg_temp.id('club_otro'), 10, 10, 1, 1
    );
    raise exception 'El club reenvió un resultado ya confirmado';
  exception
    when raise_exception then
      if sqlerrm = 'El club reenvió un resultado ya confirmado' then
        raise;
      end if;
    when unique_violation then null;
  end;
  if (select puntos_local from public.partido_torneo where id = pg_temp.id('partido')) <> 17 then
    raise exception 'El club no vio el resultado confirmado';
  end if;
end;
$$;

-- No presentación de rugby y partido sin resultado que sí se borra.
select pg_temp.entrar('admin');
do $$
declare
  v_id uuid;
begin
  update public.partido_torneo
  set puntos_local = 28, puntos_visitante = 0,
      tries_local = 4, tries_visitante = 0,
      no_presentado = 'visitante', confirmado_en = now()
  where id = pg_temp.id('partido_rival');
  if (select puntos_local from public.partido_torneo where id = pg_temp.id('partido_rival')) <> 28 then
    raise exception 'No quedó la no presentación';
  end if;

  insert into public.partido_torneo (
    torneo_id, local_id, visitante_id, fecha, hora, lugar_tipo, lugar_texto
  ) values (
    pg_temp.id('torneo'), pg_temp.id('otra'), pg_temp.id('rival_torneo'),
    '2026-10-03', '15:00', 'escrito', 'Cancha municipal'
  ) returning id into v_id;
  delete from public.partido_torneo where id = v_id;
  if exists (select 1 from public.partido_torneo where id = v_id) then
    raise exception 'No se borró el partido sin propuesta ni resultado';
  end if;

  begin
    delete from public.torneo where id = pg_temp.id('torneo');
    raise exception 'Se borró el torneo con resultado confirmado';
  exception
    when raise_exception then
      if sqlerrm = 'Se borró el torneo con resultado confirmado' then
        raise;
      end if;
  end;
end;
$$;

select pg_temp.salir();
rollback;
select 'partido-torneo-rls ok';
