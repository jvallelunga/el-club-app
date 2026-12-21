-- Club no afiliado (#228).
--
-- El rival externo pasa a ser un club que no es cliente de la app.
-- Tiene estado (aprobado, propuesto, descartado), ubicación y deportes.
-- Los rivales ya cargados se borran: es un sistema en desarrollo.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Borrar rivales previos y lo que cuelga de ellos.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rival_externo'
      and column_name = 'estado'
  ) then
    return;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'jugador_partido_torneo'
  ) then
    delete from public.jugador_partido_torneo
    where partido_id in (
      select p.id
      from public.partido_torneo p
      where exists (
        select 1 from public.torneo_rival_externo r
        where r.id = p.local_id or r.id = p.visitante_id
      )
    );
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'propuesta_resultado'
  ) then
    delete from public.propuesta_resultado
    where partido_id in (
      select p.id
      from public.partido_torneo p
      where exists (
        select 1 from public.torneo_rival_externo r
        where r.id = p.local_id or r.id = p.visitante_id
      )
    );
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'partido_torneo'
  ) then
    alter table public.partido_torneo disable trigger user;
    delete from public.partido_torneo p
    where exists (
      select 1 from public.torneo_rival_externo r
      where r.id = p.local_id or r.id = p.visitante_id
    );
    alter table public.partido_torneo enable trigger user;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'torneo_rival_externo'
  ) then
    alter table public.torneo_rival_externo disable trigger user;
    delete from public.torneo_rival_externo;
    alter table public.torneo_rival_externo enable trigger user;
  end if;

  delete from public.rival_externo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Columnas nuevas.
-- ---------------------------------------------------------------------------

alter table public.rival_externo
  add column if not exists estado text not null default 'aprobado';
alter table public.rival_externo
  add column if not exists ubicacion text;

alter table public.rival_externo drop constraint if exists rival_externo_estado_check;
alter table public.rival_externo
  add constraint rival_externo_estado_check
  check (estado in ('aprobado', 'propuesto', 'descartado'));

comment on table public.rival_externo is
  'Club no afiliado: no es cliente de la app. estado aprobado, propuesto o descartado.';
comment on column public.rival_externo.estado is
  'aprobado: lo ven todos. propuesto: el club que lo creó y el Super Admin. descartado: solo el club que lo creó.';
comment on column public.rival_externo.ubicacion is
  'Link de Google Maps u otra ubicación del club, opcional.';

create table if not exists public.rival_externo_deporte (
  rival_id uuid not null references public.rival_externo (id) on delete cascade,
  deporte_id uuid not null references public.deporte (id),
  primary key (rival_id, deporte_id)
);

create index if not exists rival_externo_deporte_deporte_id_idx
  on public.rival_externo_deporte (deporte_id);

comment on table public.rival_externo_deporte is
  'Deportes de un club no afiliado, del catálogo de la app.';

-- ---------------------------------------------------------------------------
-- Quién ve y quién edita.
-- ---------------------------------------------------------------------------

create or replace function interno.puede_ver_rival_externo(p_rival uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.rival_externo r
    where r.id = p_rival
      and (
        (
          r.estado = 'aprobado'
          and interno.puede_ver_rivales_externos()
        )
        or (
          r.estado = 'propuesto'
          and (
            interno.es_super_admin()
            or (
              r.creado_por_club_id is not null
              and not interno.es_super_admin()
              and (
                interno.tiene_permiso(r.creado_por_club_id, 'torneos.ver', null)
                or interno.tiene_permiso(r.creado_por_club_id, 'torneos.gestionar', null)
              )
            )
          )
        )
        or (
          r.estado = 'descartado'
          and r.creado_por_club_id is not null
          and not interno.es_super_admin()
          and (
            interno.tiene_permiso(r.creado_por_club_id, 'torneos.ver', null)
            or interno.tiene_permiso(r.creado_por_club_id, 'torneos.gestionar', null)
          )
        )
      )
  );
$$;

create or replace function interno.puede_editar_rival_externo(p_rival uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.rival_externo r
    where r.id = p_rival
      and (
        (interno.es_super_admin() and r.estado <> 'descartado')
        or (
          r.creado_por_club_id is not null
          and not interno.es_super_admin()
          and r.estado in ('propuesto', 'descartado')
          and interno.tiene_permiso(r.creado_por_club_id, 'torneos.gestionar', null)
        )
      )
  );
$$;

create or replace function interno.puede_sumar_rival_al_torneo(
  p_torneo uuid,
  p_rival uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.torneo t
    join public.rival_externo r on r.id = p_rival
    join public.rival_externo_deporte d
      on d.rival_id = r.id and d.deporte_id = t.deporte_id
    where t.id = p_torneo
      and interno.es_creador_del_torneo(t.id)
      and (
        r.estado = 'aprobado'
        or (
          t.club_id is not null
          and r.creado_por_club_id = t.club_id
          and r.estado in ('propuesto', 'descartado')
        )
        or (
          t.club_id is null
          and interno.es_super_admin()
          and r.estado = 'propuesto'
        )
      )
  );
$$;

revoke all on function interno.puede_ver_rival_externo(uuid) from public, anon;
revoke all on function interno.puede_editar_rival_externo(uuid) from public, anon;
revoke all on function interno.puede_sumar_rival_al_torneo(uuid, uuid) from public, anon;
grant execute on function interno.puede_ver_rival_externo(uuid) to authenticated, service_role;
grant execute on function interno.puede_editar_rival_externo(uuid) to authenticated, service_role;
grant execute on function interno.puede_sumar_rival_al_torneo(uuid, uuid) to authenticated, service_role;

create or replace function interno.rival_externo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if new.creado_por_club_id is null and not interno.es_super_admin() then
      raise exception 'El club no afiliado lo carga el club que lo crea o el Super Admin.'
        using errcode = '42501';
    end if;
    if new.creado_por_club_id is not null
       and not interno.tiene_permiso(new.creado_por_club_id, 'torneos.gestionar', null)
       and not interno.es_super_admin() then
      raise exception 'No podés cargar un club no afiliado para otro club.'
        using errcode = '42501';
    end if;
    if new.creado_por_club_id is null then
      new.estado := 'aprobado';
    else
      new.estado := 'propuesto';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.creado_por_club_id is distinct from old.creado_por_club_id then
    raise exception 'No se cambia el club que cargó el club no afiliado.'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.estado is distinct from old.estado then
    if not interno.es_super_admin() then
      raise exception 'Solo el Super Admin cambia el estado de un club no afiliado.'
        using errcode = '42501';
    end if;
    if old.estado <> 'propuesto' or new.estado not in ('aprobado', 'descartado') then
      raise exception 'Un club propuesto se aprueba o se descarta.'
        using errcode = 'P0001';
    end if;
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function interno.rival_externo_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists rival_externo_antes_de_guardar on public.rival_externo;
create trigger rival_externo_antes_de_guardar
  before insert or update on public.rival_externo
  for each row
  execute function interno.rival_externo_antes_de_guardar();

create or replace function interno.torneo_rival_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into strict v_anio from public.torneo where id = new.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if not interno.es_creador_del_torneo(new.torneo_id) then
    raise exception 'Solo el creador suma un club no afiliado'
      using errcode = '42501';
  end if;
  if not interno.puede_sumar_rival_al_torneo(new.torneo_id, new.rival_externo_id) then
    raise exception 'Ese club no afiliado no se puede sumar a este torneo'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function interno.torneo_rival_antes_de_guardar() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.rival_externo_deporte enable row level security;
alter table public.rival_externo_deporte force row level security;
revoke all on table public.rival_externo_deporte from public, anon, authenticated;
grant select, insert, update, delete on table public.rival_externo_deporte to authenticated, service_role;

drop policy if exists rival_externo_select on public.rival_externo;
create policy rival_externo_select on public.rival_externo
  for select to authenticated
  using (
    (
      estado = 'aprobado'
      and interno.puede_ver_rivales_externos()
    )
    or (
      estado = 'propuesto'
      and (
        interno.es_super_admin()
        or (
          creado_por_club_id is not null
          and not interno.es_super_admin()
          and (
            interno.tiene_permiso(creado_por_club_id, 'torneos.ver', null)
            or interno.tiene_permiso(creado_por_club_id, 'torneos.gestionar', null)
          )
        )
      )
    )
    or (
      estado = 'descartado'
      and creado_por_club_id is not null
      and not interno.es_super_admin()
      and (
        interno.tiene_permiso(creado_por_club_id, 'torneos.ver', null)
        or interno.tiene_permiso(creado_por_club_id, 'torneos.gestionar', null)
      )
    )
  );

drop policy if exists rival_externo_update on public.rival_externo;
create policy rival_externo_update on public.rival_externo
  for update to authenticated
  using (interno.puede_editar_rival_externo(id))
  with check (
    interno.es_super_admin()
    or interno.puede_editar_rival_externo(id)
  );

drop policy if exists rival_externo_red_select on public.rival_externo_red_social;
create policy rival_externo_red_select on public.rival_externo_red_social
  for select to authenticated
  using (interno.puede_ver_rival_externo(rival_id));

drop policy if exists rival_externo_sede_select on public.rival_externo_sede;
create policy rival_externo_sede_select on public.rival_externo_sede
  for select to authenticated
  using (interno.puede_ver_rival_externo(rival_id));

drop policy if exists rival_externo_deporte_select on public.rival_externo_deporte;
create policy rival_externo_deporte_select on public.rival_externo_deporte
  for select to authenticated
  using (interno.puede_ver_rival_externo(rival_id));

drop policy if exists rival_externo_deporte_write on public.rival_externo_deporte;
create policy rival_externo_deporte_write on public.rival_externo_deporte
  for all to authenticated
  using (interno.puede_editar_rival_externo(rival_id))
  with check (interno.puede_editar_rival_externo(rival_id));

-- ---------------------------------------------------------------------------
-- Descarte: el Super Admin deja de ver el club; el club que lo creó sigue.
-- El UPDATE directo no alcanza: la fila nueva ya no pasa el SELECT del Super Admin.
-- ---------------------------------------------------------------------------

create or replace function public.descartar_club_no_afiliado(p_rival uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_estado text;
begin
  if auth.uid() is null or not interno.es_super_admin() then
    raise exception 'Solo el Super Admin descarta un club no afiliado.'
      using errcode = '42501';
  end if;
  select estado into v_estado from public.rival_externo where id = p_rival;
  if v_estado is null then
    raise exception 'No se encontró el club.'
      using errcode = 'P0001';
  end if;
  if v_estado <> 'propuesto' then
    raise exception 'Un club propuesto se aprueba o se descarta.'
      using errcode = 'P0001';
  end if;
  update public.rival_externo set estado = 'descartado' where id = p_rival;
end;
$$;

revoke all on function public.descartar_club_no_afiliado(uuid) from public, anon;
grant execute on function public.descartar_club_no_afiliado(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Fusión: el Super Admin elige cada dato; los torneos pasan al existente.
-- ---------------------------------------------------------------------------

create or replace function public.fusionar_club_no_afiliado(
  p_propuesto uuid,
  p_existente uuid,
  p_eleccion jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_prop public.rival_externo%rowtype;
  v_exist public.rival_externo%rowtype;
  v_lado text;
  v_part_prop uuid;
  v_part_exist uuid;
  v_torneo uuid;
begin
  if auth.uid() is null or not interno.es_super_admin() then
    raise exception 'Solo el Super Admin fusiona clubes no afiliados.'
      using errcode = '42501';
  end if;
  if p_propuesto = p_existente then
    raise exception 'Elegí otro club para fusionar.'
      using errcode = 'P0001';
  end if;

  select * into strict v_prop from public.rival_externo where id = p_propuesto;
  select * into strict v_exist from public.rival_externo where id = p_existente;
  if v_prop.estado <> 'propuesto' then
    raise exception 'Solo se fusiona un club propuesto.'
      using errcode = 'P0001';
  end if;
  if v_exist.estado <> 'aprobado' then
    raise exception 'Se fusiona con un club no afiliado ya aprobado.'
      using errcode = 'P0001';
  end if;

  v_lado := coalesce(p_eleccion->>'nombre', 'existente');
  update public.rival_externo set
    nombre = case when v_lado = 'propuesto' then v_prop.nombre else v_exist.nombre end,
    logo_ruta = case when coalesce(p_eleccion->>'logo', 'existente') = 'propuesto' then v_prop.logo_ruta else v_exist.logo_ruta end,
    color_principal = case when coalesce(p_eleccion->>'colorPrincipal', 'existente') = 'propuesto' then v_prop.color_principal else v_exist.color_principal end,
    color_2 = case when coalesce(p_eleccion->>'color2', 'existente') = 'propuesto' then v_prop.color_2 else v_exist.color_2 end,
    telefono = case when coalesce(p_eleccion->>'telefono', 'existente') = 'propuesto' then v_prop.telefono else v_exist.telefono end,
    email = case when coalesce(p_eleccion->>'email', 'existente') = 'propuesto' then v_prop.email else v_exist.email end,
    direccion = case when coalesce(p_eleccion->>'direccion', 'existente') = 'propuesto' then v_prop.direccion else v_exist.direccion end,
    web = case when coalesce(p_eleccion->>'web', 'existente') = 'propuesto' then v_prop.web else v_exist.web end,
    ubicacion = case when coalesce(p_eleccion->>'ubicacion', 'existente') = 'propuesto' then v_prop.ubicacion else v_exist.ubicacion end
  where id = p_existente;

  if coalesce(p_eleccion->>'redes', 'existente') = 'propuesto' then
    delete from public.rival_externo_red_social where rival_id = p_existente;
    insert into public.rival_externo_red_social (rival_id, red, etiqueta, valor, orden)
    select p_existente, red, etiqueta, valor, orden
    from public.rival_externo_red_social
    where rival_id = p_propuesto;
  end if;

  if coalesce(p_eleccion->>'sedes', 'existente') = 'propuesto' then
    update public.partido_torneo
      set rival_sede_id = null, lugar_tipo = 'escrito',
          lugar_texto = coalesce(lugar_texto, 'Sede del club fusionado')
    where rival_sede_id in (
      select id from public.rival_externo_sede where rival_id = p_existente
    );
    delete from public.rival_externo_sede where rival_id = p_existente;
    insert into public.rival_externo_sede (rival_id, nombre, direccion, maps_url)
    select p_existente, nombre, direccion, maps_url
    from public.rival_externo_sede
    where rival_id = p_propuesto;
  end if;

  if coalesce(p_eleccion->>'deportes', 'existente') = 'propuesto' then
    delete from public.rival_externo_deporte where rival_id = p_existente;
    insert into public.rival_externo_deporte (rival_id, deporte_id)
    select p_existente, deporte_id
    from public.rival_externo_deporte
    where rival_id = p_propuesto;
  end if;

  insert into public.rival_externo_deporte (rival_id, deporte_id)
  select p_existente, t.deporte_id
  from public.torneo_rival_externo tr
  join public.torneo t on t.id = tr.torneo_id
  where tr.rival_externo_id in (p_propuesto, p_existente)
  on conflict do nothing;

  for v_part_prop, v_torneo in
    select id, torneo_id from public.torneo_rival_externo where rival_externo_id = p_propuesto
  loop
    select id into v_part_exist
    from public.torneo_rival_externo
    where torneo_id = v_torneo and rival_externo_id = p_existente;

    if v_part_exist is null then
      update public.torneo_rival_externo
        set rival_externo_id = p_existente
      where id = v_part_prop;
    else
      update public.partido_torneo set local_id = v_part_exist where local_id = v_part_prop;
      update public.partido_torneo set visitante_id = v_part_exist where visitante_id = v_part_prop;
      alter table public.torneo_rival_externo disable trigger user;
      delete from public.torneo_rival_externo where id = v_part_prop;
      alter table public.torneo_rival_externo enable trigger user;
    end if;
  end loop;

  delete from public.rival_externo where id = p_propuesto;
end;
$$;

revoke all on function public.fusionar_club_no_afiliado(uuid, uuid, jsonb) from public, anon;
grant execute on function public.fusionar_club_no_afiliado(uuid, uuid, jsonb) to authenticated, service_role;
