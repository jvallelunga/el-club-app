-- Pruebas de RLS de la exclusión del plantel (#122).
-- El Admin excluye y reincorpora en su club. No ve ni escribe la exclusión de
-- otro club. El motivo no se reescribe. Al borrar la división se va la exclusión.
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
    ('excl-super@ejemplo.test', 'Super'),
    ('excl-admin@ejemplo.test', 'Admin Uno'),
    ('excl-otro@ejemplo.test', 'Admin Otro'),
    ('excl-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'excl-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'excl-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'excl-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'excl-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'excl-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('excl-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('excl-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'excl-uno';
insert into _t select 'club_otro', id from public.club where slug = 'excl-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Excl Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Excl Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
values (
  (select id from _t where clave = 'club'),
  'Tomi', 'Álvarez', '30111222', '2016-04-02', 'M'
);
insert into _t
select 'socio', s.id
from public.persona s
join _t club on club.clave = 'club' and club.id = s.club_id
where s.documento = '30111222';

insert into public.persona (club_id, nombre, apellido, documento, nacimiento, sexo)
values (
  (select id from _t where clave = 'club_otro'),
  'Nico', 'Pérez', '30999888', '2016-01-15', 'M'
);
insert into _t select 'socio_otro', id from public.persona where documento = '30999888';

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

insert into public.division (club_id, deporte_id, nombre, orden)
values
  (pg_temp.id('club'), pg_temp.id('rugby'), 'Los Charitos', 1),
  (pg_temp.id('club_otro'), pg_temp.id('rugby'), 'Ajenos', 1);
insert into _t select 'division', id from public.division where nombre = 'Los Charitos';
insert into _t select 'div_otro', id from public.division where nombre = 'Ajenos';

insert into public.division_anio (division_id, club_id, deporte_id, anio)
values
  (pg_temp.id('division'), pg_temp.id('club'), pg_temp.id('rugby'), 2026),
  (pg_temp.id('div_otro'), pg_temp.id('club_otro'), pg_temp.id('rugby'), 2026);
insert into _t
select 'anio', id from public.division_anio
where division_id = pg_temp.id('division') and anio = 2026;
insert into _t
select 'anio_otro', id from public.division_anio
where division_id = pg_temp.id('div_otro') and anio = 2026;

-- El Admin excluye a un socio de su club, lo lee y lo reincorpora.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
  values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), 'No quiere jugar este año');

  select count(*) into v_n from public.exclusion_jugador
  where division_anio_id = pg_temp.id('anio')
    and persona_id = pg_temp.id('socio')
    and reincorporado_en is null
    and motivo = 'No quiere jugar este año';
  if v_n <> 1 then
    raise exception 'El Admin debería ver la exclusión de su club, vio %', v_n;
  end if;

  begin
    insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
    values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), '   ');
    raise exception 'Un motivo vacío no debería guardarse';
  exception
    when check_violation then null;
  end;

  begin
    insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
    values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), 'Otra vez');
    raise exception 'No debería haber dos exclusiones activas del mismo socio';
  exception
    when unique_violation then null;
  end;

  begin
    update public.exclusion_jugador
    set motivo = 'Cambiado'
    where division_anio_id = pg_temp.id('anio') and persona_id = pg_temp.id('socio');
    raise exception 'No debería poder cambiar el motivo';
  exception
    when insufficient_privilege then null;
  end;

  update public.exclusion_jugador
  set reincorporado_en = now()
  where division_anio_id = pg_temp.id('anio')
    and persona_id = pg_temp.id('socio')
    and reincorporado_en is null;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder reincorporar, actualizó %', v_n;
  end if;

  select count(*) into v_n from public.exclusion_jugador
  where division_anio_id = pg_temp.id('anio')
    and persona_id = pg_temp.id('socio')
    and reincorporado_en is null;
  if v_n <> 0 then
    raise exception 'Reincorporar debería cerrar la exclusión activa, quedaron %', v_n;
  end if;

  insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
  values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), 'Se lesionó');

  begin
    insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
    values (pg_temp.id('anio_otro'), pg_temp.id('club_otro'), pg_temp.id('socio_otro'), 'Ajeno');
    raise exception 'El Admin no debería excluir en otro club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%viola%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- El Admin de otro club no lee ni toca esta exclusión.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.exclusion_jugador where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver esta exclusión, vio %', v_n;
  end if;

  update public.exclusion_jugador
  set reincorporado_en = now()
  where division_anio_id = pg_temp.id('anio');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería reincorporar, actualizó %', v_n;
  end if;

  delete from public.exclusion_jugador where division_anio_id = pg_temp.id('anio');
  get diagnostics v_n = row_count;
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería borrar esta exclusión, borró %', v_n;
  end if;

  begin
    insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
    values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), 'Desde afuera');
    raise exception 'El Admin de otro club no debería excluir en este club';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%viola%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- Alguien sin rol no ve ni escribe.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.exclusion_jugador) then
    raise exception 'Alguien sin rol no debería ver exclusiones';
  end if;

  begin
    insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
    values (pg_temp.id('anio'), pg_temp.id('club'), pg_temp.id('socio'), 'Sin rol');
    raise exception 'Alguien sin rol no debería excluir';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%viola%' then
        raise;
      end if;
  end;
end;
$$;
select pg_temp.salir();

-- El Super Admin excluye en cualquier club.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.exclusion_jugador (division_anio_id, club_id, persona_id, motivo)
  values (pg_temp.id('anio_otro'), pg_temp.id('club_otro'), pg_temp.id('socio_otro'), 'Desde super');

  select count(*) into v_n from public.exclusion_jugador
  where club_id = pg_temp.id('club_otro') and motivo = 'Desde super';
  if v_n <> 1 then
    raise exception 'El Super Admin debería excluir en cualquier club, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Borrar la división se lleva la exclusión (cascada, como el Admin).
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
begin
  delete from public.division where id = pg_temp.id('division');
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar su división';
  end if;

  select count(*) into v_n from public.exclusion_jugador
  where division_anio_id = pg_temp.id('anio');
  if v_n <> 0 then
    raise exception 'Al borrar la división debería irse la exclusión, quedaron %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

select 'Pruebas de RLS de exclusión: ok' as resultado;

rollback;
