-- Pruebas de RLS del esquema semanal (#130).
-- El Admin crea, edita y borra esquemas de una división-año de su club.
-- El de otro club y alguien sin rol no. El Super Admin sí.
-- No hay esquema sin año. La instalación tiene que ser del club y las fechas,
-- de ese año. Al borrar la división se van los esquemas y los días.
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
    ('esq-super@ejemplo.test', 'Super'),
    ('esq-admin@ejemplo.test', 'Admin Uno'),
    ('esq-otro@ejemplo.test', 'Admin Otro'),
    ('esq-nadie@ejemplo.test', 'Sin Rol')
) as personas(email, nombre);

insert into public.usuario (id, nombre, email)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', u.email), lower(u.email)
from auth.users u
where u.email like 'esq-%@ejemplo.test'
on conflict (id) do nothing;

insert into _t select 'super', id from public.usuario where email = 'esq-super@ejemplo.test';
insert into _t select 'admin', id from public.usuario where email = 'esq-admin@ejemplo.test';
insert into _t select 'otro', id from public.usuario where email = 'esq-otro@ejemplo.test';
insert into _t select 'nadie', id from public.usuario where email = 'esq-nadie@ejemplo.test';

insert into public.super_admin (usuario_id) select id from _t where clave = 'super';

insert into public.club (slug, nombre, color_principal, color_claro)
values
  ('esq-uno', 'Club Uno', '#1c1917', '#ffffff'),
  ('esq-otro', 'Club Otro', '#1c1917', '#ffffff');
insert into _t select 'club', id from public.club where slug = 'esq-uno';
insert into _t select 'club_otro', id from public.club where slug = 'esq-otro';

insert into public.club_miembro (club_id, usuario_id, rol)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'admin'), 'admin'),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'otro'), 'admin');

insert into public.deporte (nombre, icono)
values ('Esq Rugby', 'rugby');
insert into _t select 'rugby', id from public.deporte where nombre = 'Esq Rugby';

insert into public.club_deporte (club_id, deporte_id)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby')),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'));

insert into public.division (club_id, deporte_id, nombre, orden)
values
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M18', 1),
  ((select id from _t where clave = 'club'), (select id from _t where clave = 'rugby'), 'M16', 2),
  ((select id from _t where clave = 'club_otro'), (select id from _t where clave = 'rugby'), 'M18', 1);
insert into _t select 'div', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M18';
insert into _t select 'div_m16', id from public.division
  where club_id = (select id from _t where clave = 'club') and nombre = 'M16';
insert into _t select 'div_otra', id from public.division
  where club_id = (select id from _t where clave = 'club_otro') and nombre = 'M18';

insert into public.division_anio (club_id, division_id, deporte_id, anio)
values
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div'),
    (select id from _t where clave = 'rugby'),
    2026
  ),
  (
    (select id from _t where clave = 'club'),
    (select id from _t where clave = 'div_m16'),
    (select id from _t where clave = 'rugby'),
    2026
  ),
  (
    (select id from _t where clave = 'club_otro'),
    (select id from _t where clave = 'div_otra'),
    (select id from _t where clave = 'rugby'),
    2026
  );
insert into _t select 'anio', id from public.division_anio
  where division_id = (select id from _t where clave = 'div') and anio = 2026;
insert into _t select 'anio_m16', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_m16') and anio = 2026;
insert into _t select 'anio_otro', id from public.division_anio
  where division_id = (select id from _t where clave = 'div_otra') and anio = 2026;

insert into public.sede (club_id, nombre)
values
  ((select id from _t where clave = 'club'), 'Sede Central'),
  ((select id from _t where clave = 'club_otro'), 'Sede Ajena');
insert into _t select 'sede', id from public.sede where nombre = 'Sede Central';
insert into _t select 'sede_ajena', id from public.sede where nombre = 'Sede Ajena';

insert into public.instalacion (sede_id, tipo, nombre)
values
  ((select id from _t where clave = 'sede'), 'cancha_rugby', 'Cancha 1'),
  ((select id from _t where clave = 'sede_ajena'), 'cancha_rugby', 'Cancha Ajena');
insert into _t select 'cancha', id from public.instalacion where nombre = 'Cancha 1';
insert into _t select 'cancha_ajena', id from public.instalacion where nombre = 'Cancha Ajena';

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
  -- session_user es quien abrió la sesión (en CI, postgres). Volver a
  -- «postgres» a mano falla si el login no se llama así.
  perform set_config('role', session_user::text, true);
end;
$$;

create or replace function pg_temp.id(p_clave text)
returns uuid
language sql
as $$
  select id from _t where clave = p_clave;
$$;

-- El Admin crea, lee, edita y borra un esquema de su división-año.
select pg_temp.entrar('admin');
do $$
declare
  v_n int;
  v_esq uuid;
begin
  insert into public.esquema_semanal (
    club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, instalacion_id, nota
  )
  values (
    pg_temp.id('club'), pg_temp.id('anio'), '2026-03-02', '2026-11-28',
    '19:00', '20:30', pg_temp.id('cancha'), 'media cancha norte'
  )
  returning id into v_esq;

  insert into public.esquema_semanal_dia (esquema_id, club_id, dia)
  values (v_esq, pg_temp.id('club'), 2), (v_esq, pg_temp.id('club'), 4);

  update public.esquema_semanal
  set hora_fin = '21:00'
  where id = v_esq;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder editar el horario, tocó %', v_n;
  end if;

  select count(*) into v_n from public.esquema_semanal
  where division_anio_id = pg_temp.id('anio');
  if v_n <> 1 then
    raise exception 'El Admin debería leer su esquema, vio %', v_n;
  end if;

  select count(*) into v_n from public.esquema_semanal_dia where esquema_id = v_esq;
  if v_n <> 2 then
    raise exception 'El Admin debería leer los días, vio %', v_n;
  end if;

  -- Otra división-año del mismo club también puede tener el suyo.
  insert into public.esquema_semanal (
    club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, lugar_externo
  )
  values (
    pg_temp.id('club'), pg_temp.id('anio_m16'), '2026-03-07', '2026-11-21',
    '10:00', '12:00', 'Parque Municipal'
  );

  -- Fechas fuera del año: no.
  begin
    insert into public.esquema_semanal (
      club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, lugar_externo
    )
    values (
      pg_temp.id('club'), pg_temp.id('anio'), '2025-03-02', '2026-11-28',
      '19:00', '20:30', 'Afuera'
    );
    raise exception 'No debería aceptar fechas fuera del año';
  exception
    when others then
      if sqlerrm not like '%dentro del año%' then
        raise;
      end if;
  end;

  -- Instalación de otro club: no.
  begin
    insert into public.esquema_semanal (
      club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, instalacion_id
    )
    values (
      pg_temp.id('club'), pg_temp.id('anio'), '2026-04-01', '2026-04-30',
      '18:00', '19:00', pg_temp.id('cancha_ajena')
    );
    raise exception 'No debería aceptar una instalación de otro club';
  exception
    when others then
      if sqlerrm not like '%no es del club%' then
        raise;
      end if;
  end;

  -- Instalación y lugar externo a la vez: no.
  begin
    insert into public.esquema_semanal (
      club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin,
      instalacion_id, lugar_externo
    )
    values (
      pg_temp.id('club'), pg_temp.id('anio'), '2026-05-01', '2026-05-31',
      '18:00', '19:00', pg_temp.id('cancha'), 'También afuera'
    );
    raise exception 'No debería aceptar instalación y lugar externo juntos';
  exception
    when check_violation then null;
  end;

  -- Sin división-año: no.
  begin
    insert into public.esquema_semanal (
      club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, lugar_externo
    )
    values (
      pg_temp.id('club'), gen_random_uuid(), '2026-05-01', '2026-05-31',
      '18:00', '19:00', 'Sin año'
    );
    raise exception 'No debería existir un esquema sin división-año';
  exception
    when others then
      if sqlerrm not like '%división-año%' and sqlerrm not like '%foreign key%'
         and sqlerrm not like '%llave%' then
        raise;
      end if;
  end;

  delete from public.esquema_semanal where id = v_esq;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'El Admin debería poder borrar el esquema, borró %', v_n;
  end if;

  select count(*) into v_n from public.esquema_semanal_dia where esquema_id = v_esq;
  if v_n <> 0 then
    raise exception 'Al borrar el esquema deberían irse los días, quedaron %', v_n;
  end if;

  -- No puede escribir en otro club.
  begin
    insert into public.esquema_semanal (
      club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, lugar_externo
    )
    values (
      pg_temp.id('club_otro'), pg_temp.id('anio_otro'), '2026-03-02', '2026-11-28',
      '19:00', '20:30', 'No'
    );
    raise exception 'El Admin no debería crear esquemas en otro club';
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

-- Admin de otro club no ve los de este.
select pg_temp.entrar('otro');
do $$
declare
  v_n int;
begin
  select count(*) into v_n from public.esquema_semanal where club_id = pg_temp.id('club');
  if v_n <> 0 then
    raise exception 'El Admin de otro club no debería ver esquemas de este club, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Sin rol no ve nada.
select pg_temp.entrar('nadie');
do $$
begin
  if exists (select 1 from public.esquema_semanal) then
    raise exception 'Alguien sin rol no debería ver esquemas';
  end if;
  if exists (select 1 from public.esquema_semanal_dia) then
    raise exception 'Alguien sin rol no debería ver los días';
  end if;
end;
$$;
select pg_temp.salir();

-- Super Admin ve y escribe.
select pg_temp.entrar('super');
do $$
declare
  v_n int;
begin
  insert into public.esquema_semanal (
    club_id, division_anio_id, inicio, fin, hora_inicio, hora_fin, instalacion_id
  )
  values (
    pg_temp.id('club'), pg_temp.id('anio'), '2026-06-01', '2026-06-30',
    '08:00', '09:00', pg_temp.id('cancha')
  );
  select count(*) into v_n from public.esquema_semanal where club_id = pg_temp.id('club');
  if v_n < 2 then
    raise exception 'El Super Admin debería ver esquemas, vio %', v_n;
  end if;
end;
$$;
select pg_temp.salir();

-- Cascada: borrar la división borra sus años, esquemas y días. La cancha queda.
do $$
declare
  v_n int;
  v_canchas int;
begin
  delete from public.division where id = (select id from _t where clave = 'div');

  select count(*) into v_n from public.esquema_semanal
  where division_anio_id = (select id from _t where clave = 'anio');
  if v_n <> 0 then
    raise exception 'Al borrar la división deberían irse sus esquemas, quedaron %', v_n;
  end if;

  -- El esquema de M16 sigue: es otra división.
  select count(*) into v_n from public.esquema_semanal
  where division_anio_id = (select id from _t where clave = 'anio_m16');
  if v_n <> 1 then
    raise exception 'El esquema de la otra división debería seguir, hay %', v_n;
  end if;

  select count(*) into v_canchas from public.instalacion where nombre = 'Cancha 1';
  if v_canchas <> 1 then
    raise exception 'La instalación debería seguir tras borrar la división, hay %', v_canchas;
  end if;
end;
$$;

select 'Pruebas de RLS del esquema semanal: ok' as resultado;

rollback;
