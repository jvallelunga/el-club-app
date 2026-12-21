-- RLS del historial de posiciones de juego (#193).
-- Sumar y quitar deja evento con quién. El entrenador lee y no escribe eventos.
-- Quien no es del club no lee. Quitar del plantel no borra el historial.
-- Con historial, la posición del catálogo no se borra.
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
    ('hpj-super@ejemplo.test', 'Super Historial'),
    ('hpj-admin@ejemplo.test', 'Admin Historial'),
    ('hpj-dt@ejemplo.test', 'DT Historial'),
    ('hpj-ent@ejemplo.test', 'Entrenador Historial'),
    ('hpj-nadie@ejemplo.test', 'Sin rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'hpj-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'hpj-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'hpj-admin@ejemplo.test';
insert into _t select 'dt', id from public.usuario where email = 'hpj-dt@ejemplo.test';
insert into _t select 'ent', id from public.usuario where email = 'hpj-ent@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'hpj-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal)
values ('hpj-club', 'Club Historial Posiciones', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'hpj-club';

insert into public.club_miembro (club_id, usuario_id, rol)
select id, (select id from _t where clave = 'admin'), 'admin'
from public.club where slug = 'hpj-club';

insert into public.deporte (nombre, icono) values ('HPJ Rugby', 'rugby');
insert into _t select 'deporte', id from public.deporte where nombre = 'HPJ Rugby';

insert into public.club_deporte (club_id, deporte_id)
select (select id from _t where clave = 'club'), (select id from _t where clave = 'deporte');

insert into public.posicion_de_juego (deporte_id, nombre, orden, ofrecida)
values ((select id from _t where clave = 'deporte'), 'Wing', 1, true);
insert into _t select 'wing', id from public.posicion_de_juego
  where nombre = 'Wing' and deporte_id = (select id from _t where clave = 'deporte');

insert into public.division (club_id, deporte_id, nombre, orden)
values ((select id from _t where clave = 'club'), (select id from _t where clave = 'deporte'), 'M17', 1);
insert into _t select 'div', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M17';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'div'),
  (select id from _t where clave = 'deporte'),
  extract(year from now())::int
);
insert into _t select 'anio', id from public.division_anio
  where division_id = (select id from _t where clave = 'div');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values
  ((select id from _t where clave = 'club'), 'Ana', 'Historial', '40111001', '2008-01-01', 'F', null),
  ((select id from _t where clave = 'club'), 'Diego', 'DT', '40111002', '1980-01-01', 'M', (select id from _t where clave = 'dt')),
  ((select id from _t where clave = 'club'), 'Eva', 'Ent', '40111003', '1985-01-01', 'F', (select id from _t where clave = 'ent'));
insert into _t select 'ana', id from public.persona where documento = '40111001';
insert into _t select 'persona-dt', id from public.persona where documento = '40111002';
insert into _t select 'persona-ent', id from public.persona where documento = '40111003';

insert into public.plantel_jugador (club_id, division_anio_id, persona_id)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'anio'),
  (select id from _t where clave = 'ana')
);

insert into _t select 'rol-dt', id from public.rol where clave = 'dt' and club_id = (select id from _t where clave = 'club');
insert into _t select 'rol-ent', id from public.rol where clave = 'entrenador' and club_id = (select id from _t where clave = 'club');

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta, baja)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'persona-dt'),
    (select id from _t where clave = 'rol-dt'),
    (select id from _t where clave = 'anio'),
    current_date,
    null
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'persona-ent'),
    (select id from _t where clave = 'rol-ent'),
    (select id from _t where clave = 'anio'),
    current_date,
    null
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

select pg_temp.entrar('dt');

insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
select
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'ana'),
  (select id from _t where clave = 'deporte'),
  (select id from _t where clave = 'wing');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona_evento
    where persona_id = (select id from _t where clave = 'ana')
      and posicion_id = (select id from _t where clave = 'wing')
      and tipo = 'alta'
      and actor_usuario_id = (select id from _t where clave = 'dt')
      and actor_nombre = 'DT Historial'
  ) then
    raise exception 'el alta tenía que quedar en el historial con quién';
  end if;

  begin
    insert into public.posicion_de_juego_persona_evento (
      club_id, persona_id, deporte_id, posicion_id, tipo
    )
    select
      (select id from _t where clave = 'club'),
      (select id from _t where clave = 'ana'),
      (select id from _t where clave = 'deporte'),
      (select id from _t where clave = 'wing'),
      'baja';
    raise exception 'nadie escribe el historial a mano';
  exception
    when insufficient_privilege then null;
  end;
end $$;

delete from public.posicion_de_juego_persona
where persona_id = (select id from _t where clave = 'ana')
  and posicion_id = (select id from _t where clave = 'wing');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona_evento
    where persona_id = (select id from _t where clave = 'ana')
      and tipo = 'baja'
      and actor_usuario_id = (select id from _t where clave = 'dt')
  ) then
    raise exception 'la baja tenía que quedar en el historial con quién';
  end if;
end $$;

reset role;

select pg_temp.entrar('ent');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona_evento
    where persona_id = (select id from _t where clave = 'ana')
  ) then
    raise exception 'el entrenador tenía que leer el historial';
  end if;
end $$;

reset role;

select pg_temp.entrar('nadie');

do $$
begin
  if exists (
    select 1 from public.posicion_de_juego_persona_evento
    where persona_id = (select id from _t where clave = 'ana')
  ) then
    raise exception 'quien no es del club no tenía que leer el historial';
  end if;
end $$;

reset role;

-- Volver a sumar para comprobar que quitar del plantel no borra la lista ni el historial.
select pg_temp.entrar('dt');
insert into public.posicion_de_juego_persona (club_id, persona_id, deporte_id, posicion_id)
select
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'ana'),
  (select id from _t where clave = 'deporte'),
  (select id from _t where clave = 'wing');
reset role;

delete from public.plantel_jugador
where persona_id = (select id from _t where clave = 'ana');
delete from public.historial_persona
where persona_id = (select id from _t where clave = 'ana');

do $$
begin
  if not exists (
    select 1 from public.posicion_de_juego_persona
    where persona_id = (select id from _t where clave = 'ana')
      and posicion_id = (select id from _t where clave = 'wing')
  ) then
    raise exception 'quitar del plantel no tenía que borrar las posiciones';
  end if;
  if (
    select count(*) from public.posicion_de_juego_persona_evento
    where persona_id = (select id from _t where clave = 'ana')
  ) < 2 then
    raise exception 'quitar del plantel no tenía que borrar el historial de posiciones';
  end if;
end $$;

select pg_temp.entrar('super');

do $$
begin
  begin
    delete from public.posicion_de_juego
    where id = (select id from _t where clave = 'wing');
    raise exception 'una posición con historial no se borra';
  exception
    when foreign_key_violation then null;
  end;
end $$;

reset role;
rollback;
