-- RLS: el DT lee deporte, club_deporte y división de su club, y no los edita.
-- Quien no tiene rol en el club no lee esas filas. Rollback al final.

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
    ('dtd-admin@ejemplo.test', 'Admin'),
    ('dtd-dt@ejemplo.test', 'DT'),
    ('dtd-nadie@ejemplo.test', 'Sin rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'dtd-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'admin', id from public.usuario where email = 'dtd-admin@ejemplo.test';
insert into _t select 'dt', id from public.usuario where email = 'dtd-dt@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'dtd-nadie@ejemplo.test';

insert into public.club (slug, nombre, color_principal)
values ('dtd-club', 'Club DT Lee', '#1c1917');
insert into _t select 'club', id from public.club where slug = 'dtd-club';

insert into public.club_miembro (club_id, usuario_id, rol)
select id, (select id from _t where clave = 'admin'), 'admin'
from public.club where slug = 'dtd-club';

insert into public.deporte (nombre, icono) values ('DTD Rugby', 'rugby');
insert into _t select 'deporte', id from public.deporte where nombre = 'DTD Rugby';

insert into public.club_deporte (club_id, deporte_id)
select (select id from _t where clave = 'club'), (select id from _t where clave = 'deporte');

insert into public.division (club_id, deporte_id, nombre, orden)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'deporte'),
  'M17',
  1
);
insert into _t select 'division', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M17';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'division'),
  (select id from _t where clave = 'deporte'),
  extract(year from current_date)::integer
);
insert into _t select 'da', id from public.division_anio
  where division_id = (select id from _t where clave = 'division');

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo, usuario_id)
values (
  (select id from _t where clave = 'club'),
  'DT', 'Club', 'dtd-dt', '1980-01-01', 'M',
  (select id from _t where clave = 'dt')
);
insert into _t select 'persona_dt', id from public.persona where documento = 'dtd-dt';

insert into _t select 'rol_dt', id from public.rol where clave = 'dt' and club_id = (select id from _t where clave = 'club');

insert into public.asignacion_rol (club_id, persona_id, rol_id, division_anio_id, alta, baja)
values (
  (select id from _t where clave = 'club'),
  (select id from _t where clave = 'persona_dt'),
  (select id from _t where clave = 'rol_dt'),
  (select id from _t where clave = 'da'),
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

do $$
begin
  if not exists (select 1 from public.deporte where id = (select id from _t where clave = 'deporte')) then
    raise exception 'el DT tenía que leer el deporte';
  end if;
  if not exists (
    select 1 from public.club_deporte
    where club_id = (select id from _t where clave = 'club')
      and deporte_id = (select id from _t where clave = 'deporte')
  ) then
    raise exception 'el DT tenía que leer el deporte del club';
  end if;
  if not exists (select 1 from public.division where id = (select id from _t where clave = 'division')) then
    raise exception 'el DT tenía que leer la división';
  end if;

  update public.deporte set nombre = 'Hack' where id = (select id from _t where clave = 'deporte');
  if exists (select 1 from public.deporte where id = (select id from _t where clave = 'deporte') and nombre = 'Hack') then
    raise exception 'el DT no tenía que editar el deporte';
  end if;

  update public.club_deporte
    set archivado_en = now()
    where club_id = (select id from _t where clave = 'club')
      and deporte_id = (select id from _t where clave = 'deporte');
  if exists (
    select 1 from public.club_deporte
    where club_id = (select id from _t where clave = 'club')
      and deporte_id = (select id from _t where clave = 'deporte')
      and archivado_en is not null
  ) then
    raise exception 'el DT no tenía que archivar el deporte del club';
  end if;

  update public.division set nombre = 'Hack' where id = (select id from _t where clave = 'division');
  if exists (select 1 from public.division where id = (select id from _t where clave = 'division') and nombre = 'Hack') then
    raise exception 'el DT no tenía que editar la división';
  end if;
end $$;

reset role;

do $$
begin
  if (select nombre from public.deporte where id = (select id from _t where clave = 'deporte')) <> 'DTD Rugby' then
    raise exception 'el deporte no tenía que cambiar de nombre';
  end if;
  if (select nombre from public.division where id = (select id from _t where clave = 'division')) <> 'M17' then
    raise exception 'la división no tenía que cambiar de nombre';
  end if;
end $$;

select pg_temp.entrar('nadie');

do $$
begin
  if exists (select 1 from public.deporte where id = (select id from _t where clave = 'deporte')) then
    raise exception 'quien no tiene rol no tenía que leer el deporte';
  end if;
  if exists (
    select 1 from public.club_deporte
    where club_id = (select id from _t where clave = 'club')
      and deporte_id = (select id from _t where clave = 'deporte')
  ) then
    raise exception 'quien no tiene rol no tenía que leer el deporte del club';
  end if;
  if exists (select 1 from public.division where id = (select id from _t where clave = 'division')) then
    raise exception 'quien no tiene rol no tenía que leer la división';
  end if;
end $$;

reset role;
rollback;
