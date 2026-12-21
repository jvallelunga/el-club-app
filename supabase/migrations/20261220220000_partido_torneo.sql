-- Partidos, resultado corto, no presentación y tabla (#204, parte de #68).
--
-- El creador carga cada partido: fecha, hora, lugar y dos participantes.
-- El lugar es una sede de un club, una sede de un rival externo o un texto.
-- El resultado corto lo envía el club que juega. El creador lo confirma.
-- La no presentación la marca el creador.
-- Un equipo o un rival con partidos no se saca. El torneo no se borra si hay
-- resultado confirmado o propuesta pendiente.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Tablas.
-- ---------------------------------------------------------------------------

create table if not exists public.partido_torneo (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneo (id) on delete cascade,
  local_id uuid not null,
  visitante_id uuid not null,
  fecha date not null,
  hora time not null,
  lugar_tipo text not null,
  sede_id uuid references public.sede (id) on delete set null,
  rival_sede_id uuid references public.rival_externo_sede (id) on delete set null,
  lugar_texto text not null,
  puntos_local integer,
  puntos_visitante integer,
  tries_local integer,
  tries_visitante integer,
  no_presentado text,
  confirmado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.partido_torneo drop constraint if exists partido_torneo_lados_check;
alter table public.partido_torneo
  add constraint partido_torneo_lados_check
  check (local_id <> visitante_id);

alter table public.partido_torneo drop constraint if exists partido_torneo_lugar_tipo_check;
alter table public.partido_torneo
  add constraint partido_torneo_lugar_tipo_check
  check (lugar_tipo in ('sede_club', 'sede_rival', 'escrito'));

alter table public.partido_torneo drop constraint if exists partido_torneo_lugar_texto_check;
alter table public.partido_torneo
  add constraint partido_torneo_lugar_texto_check
  check (char_length(btrim(lugar_texto)) between 1 and 120);

alter table public.partido_torneo drop constraint if exists partido_torneo_lugar_ids_check;
alter table public.partido_torneo
  add constraint partido_torneo_lugar_ids_check
  check (
    (lugar_tipo = 'sede_club' and rival_sede_id is null)
    or (lugar_tipo = 'sede_rival' and sede_id is null)
    or (lugar_tipo = 'escrito' and sede_id is null and rival_sede_id is null)
  );

alter table public.partido_torneo drop constraint if exists partido_torneo_marcador_check;
alter table public.partido_torneo
  add constraint partido_torneo_marcador_check
  check (
    (puntos_local is null and puntos_visitante is null
      and tries_local is null and tries_visitante is null
      and confirmado_en is null and no_presentado is null)
    or (puntos_local is not null and puntos_local >= 0
      and puntos_visitante is not null and puntos_visitante >= 0
      and (tries_local is null or tries_local >= 0)
      and (tries_visitante is null or tries_visitante >= 0)
      and confirmado_en is not null
      and (no_presentado is null or no_presentado in ('local', 'visitante', 'ambos')))
  );

comment on table public.partido_torneo is
  'Partido de un torneo (#204). local_id y visitante_id son una invitación aceptada o un rival del torneo.';

create index if not exists partido_torneo_torneo_idx
  on public.partido_torneo (torneo_id, fecha, hora);
create index if not exists partido_torneo_local_idx
  on public.partido_torneo (local_id);
create index if not exists partido_torneo_visitante_idx
  on public.partido_torneo (visitante_id);

create table if not exists public.propuesta_resultado (
  id uuid primary key default gen_random_uuid(),
  partido_id uuid not null references public.partido_torneo (id) on delete cascade,
  club_id uuid not null references public.club (id) on delete cascade,
  puntos_local integer not null,
  puntos_visitante integer not null,
  tries_local integer,
  tries_visitante integer,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (partido_id, club_id)
);

alter table public.propuesta_resultado drop constraint if exists propuesta_resultado_marcador_check;
alter table public.propuesta_resultado
  add constraint propuesta_resultado_marcador_check
  check (
    puntos_local >= 0 and puntos_visitante >= 0
    and (tries_local is null or tries_local >= 0)
    and (tries_visitante is null or tries_visitante >= 0)
  );

comment on table public.propuesta_resultado is
  'Resultado corto enviado por un club que juega, hasta que el creador lo confirma (#204).';

create index if not exists propuesta_resultado_partido_idx
  on public.propuesta_resultado (partido_id);

-- ---------------------------------------------------------------------------
-- Participante y resultado, para las reglas de #203 y del borrado del torneo.
-- ---------------------------------------------------------------------------

create or replace function interno.participante_del_torneo(
  p_torneo_id uuid,
  p_participante_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.invitacion_torneo i
    where i.id = p_participante_id
      and i.torneo_id = p_torneo_id
      and i.estado = 'aceptada'
  ) or exists (
    select 1
    from public.torneo_rival_externo r
    where r.id = p_participante_id
      and r.torneo_id = p_torneo_id
  );
$$;

create or replace function interno.club_del_participante(p_participante_id uuid)
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select i.club_id
  from public.invitacion_torneo i
  where i.id = p_participante_id
    and i.estado = 'aceptada';
$$;

create or replace function interno.club_juega_partido(p_partido_id uuid, p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.partido_torneo p
    where p.id = p_partido_id
      and (
        interno.club_del_participante(p.local_id) = p_club_id
        or interno.club_del_participante(p.visitante_id) = p_club_id
      )
  );
$$;

create or replace function interno.torneo_pide_tries(p_torneo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.torneo t
    join public.deporte d on d.id = t.deporte_id
    where t.id = p_torneo_id
      and (
        lower(btrim(d.nombre)) = 'rugby'
        or lower(btrim(d.nombre)) like 'rugby %'
      )
  );
$$;

create or replace function interno.participante_tiene_partido(p_participante_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.partido_torneo p
    where p.local_id = p_participante_id
       or p.visitante_id = p_participante_id
  );
$$;

create or replace function interno.torneo_tiene_resultado_o_propuesta(p_torneo_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.partido_torneo p
    where p.torneo_id = p_torneo_id
      and p.confirmado_en is not null
  ) or exists (
    select 1
    from public.propuesta_resultado pr
    join public.partido_torneo p on p.id = pr.partido_id
    where p.torneo_id = p_torneo_id
  );
$$;

revoke all on function interno.participante_del_torneo(uuid, uuid) from public, anon;
revoke all on function interno.club_del_participante(uuid) from public, anon;
revoke all on function interno.club_juega_partido(uuid, uuid) from public, anon;
revoke all on function interno.torneo_pide_tries(uuid) from public, anon;
grant execute on function interno.participante_del_torneo(uuid, uuid) to authenticated, service_role;
grant execute on function interno.club_del_participante(uuid) to authenticated, service_role;
grant execute on function interno.club_juega_partido(uuid, uuid) to authenticated, service_role;
grant execute on function interno.torneo_pide_tries(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Reglas al guardar.
-- ---------------------------------------------------------------------------

create or replace function interno.partido_torneo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
  v_pide_tries boolean;
begin
  select anio into strict v_anio from public.torneo where id = new.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;

  new.lugar_texto := btrim(new.lugar_texto);
  new.actualizado_en := now();

  if tg_op = 'UPDATE' and old.torneo_id is distinct from new.torneo_id then
    raise exception 'El partido no cambia de torneo'
      using errcode = 'P0001';
  end if;

  if not interno.participante_del_torneo(new.torneo_id, new.local_id)
     or not interno.participante_del_torneo(new.torneo_id, new.visitante_id) then
    raise exception 'El partido es entre dos participantes del torneo'
      using errcode = 'P0001';
  end if;

  if new.lugar_tipo = 'sede_club' and new.sede_id is not null
     and not exists (select 1 from public.sede where id = new.sede_id) then
    raise exception 'Elegí una sede o escribí el lugar'
      using errcode = 'P0001';
  end if;
  if new.lugar_tipo = 'sede_rival' and new.rival_sede_id is not null
     and not exists (
       select 1 from public.rival_externo_sede where id = new.rival_sede_id
     ) then
    raise exception 'Elegí una sede o escribí el lugar'
      using errcode = 'P0001';
  end if;

  if tg_op = 'UPDATE'
     and (new.local_id is distinct from old.local_id
          or new.visitante_id is distinct from old.visitante_id) then
    if old.confirmado_en is not null then
      raise exception 'Para cambiar los participantes hay que borrar antes el resultado'
        using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.propuesta_resultado where partido_id = old.id
    ) then
      raise exception 'Para cambiar los participantes hay que descartar antes las propuestas'
        using errcode = 'P0001';
    end if;
  end if;

  if new.confirmado_en is not null then
    v_pide_tries := interno.torneo_pide_tries(new.torneo_id);
    if v_pide_tries and (new.tries_local is null or new.tries_visitante is null) then
      raise exception 'En rugby el resultado incluye los tries de cada lado'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function interno.partido_torneo_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists partido_torneo_antes_de_guardar on public.partido_torneo;
create trigger partido_torneo_antes_de_guardar
  before insert or update on public.partido_torneo
  for each row
  execute function interno.partido_torneo_antes_de_guardar();

create or replace function interno.partido_torneo_despues_de_confirmar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.confirmado_en is not null then
    delete from public.propuesta_resultado where partido_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function interno.partido_torneo_despues_de_confirmar() from public, anon, authenticated;

drop trigger if exists partido_torneo_despues_de_confirmar on public.partido_torneo;
create trigger partido_torneo_despues_de_confirmar
  after insert or update on public.partido_torneo
  for each row
  execute function interno.partido_torneo_despues_de_confirmar();

create or replace function interno.partido_torneo_antes_de_borrar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into strict v_anio from public.torneo where id = old.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if old.confirmado_en is not null
     or exists (
       select 1 from public.propuesta_resultado where partido_id = old.id
     ) then
    raise exception 'El partido se borra solo sin propuesta pendiente y sin resultado confirmado'
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

revoke all on function interno.partido_torneo_antes_de_borrar() from public, anon, authenticated;

drop trigger if exists partido_torneo_antes_de_borrar on public.partido_torneo;
create trigger partido_torneo_antes_de_borrar
  before delete on public.partido_torneo
  for each row
  execute function interno.partido_torneo_antes_de_borrar();

create or replace function interno.propuesta_resultado_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_partido public.partido_torneo%rowtype;
  v_anio integer;
begin
  select * into strict v_partido from public.partido_torneo where id = new.partido_id;
  select anio into strict v_anio from public.torneo where id = v_partido.torneo_id;
  if v_anio < extract(year from now())::integer then
    raise exception 'Un torneo de un año anterior se ve y no se edita'
      using errcode = 'P0001';
  end if;
  if v_partido.confirmado_en is not null then
    raise exception 'El resultado ya está confirmado'
      using errcode = 'P0001';
  end if;
  if not interno.club_gestiona_torneos(new.club_id)
     or not interno.club_juega_partido(new.partido_id, new.club_id) then
    raise exception 'El resultado lo envía el club que juega'
      using errcode = '42501';
  end if;
  if interno.torneo_pide_tries(v_partido.torneo_id)
     and (new.tries_local is null or new.tries_visitante is null) then
    raise exception 'En rugby el resultado incluye los tries de cada lado'
      using errcode = 'P0001';
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function interno.propuesta_resultado_antes_de_guardar() from public, anon, authenticated;

drop trigger if exists propuesta_resultado_antes_de_guardar on public.propuesta_resultado;
create trigger propuesta_resultado_antes_de_guardar
  before insert or update on public.propuesta_resultado
  for each row
  execute function interno.propuesta_resultado_antes_de_guardar();

-- ---------------------------------------------------------------------------
-- RLS.
-- ---------------------------------------------------------------------------

alter table public.partido_torneo enable row level security;
alter table public.partido_torneo force row level security;
alter table public.propuesta_resultado enable row level security;
alter table public.propuesta_resultado force row level security;

revoke all on table public.partido_torneo from public, anon, authenticated;
revoke all on table public.propuesta_resultado from public, anon, authenticated;
grant select, insert, update, delete on table public.partido_torneo to authenticated, service_role;
grant select, insert, update, delete on table public.propuesta_resultado to authenticated, service_role;

drop policy if exists partido_torneo_select on public.partido_torneo;
create policy partido_torneo_select on public.partido_torneo
  for select
  to authenticated
  using (interno.ve_torneo(torneo_id));

drop policy if exists partido_torneo_insert on public.partido_torneo;
create policy partido_torneo_insert on public.partido_torneo
  for insert
  to authenticated
  with check (interno.es_creador_del_torneo(torneo_id));

drop policy if exists partido_torneo_update on public.partido_torneo;
create policy partido_torneo_update on public.partido_torneo
  for update
  to authenticated
  using (interno.es_creador_del_torneo(torneo_id))
  with check (interno.es_creador_del_torneo(torneo_id));

drop policy if exists partido_torneo_delete on public.partido_torneo;
create policy partido_torneo_delete on public.partido_torneo
  for delete
  to authenticated
  using (interno.es_creador_del_torneo(torneo_id));

drop policy if exists propuesta_resultado_select on public.propuesta_resultado;
create policy propuesta_resultado_select on public.propuesta_resultado
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.partido_torneo p
      where p.id = partido_id
        and (
          interno.ve_como_creador_del_torneo(p.torneo_id)
          or interno.club_ve_torneos(club_id)
        )
    )
  );

drop policy if exists propuesta_resultado_insert on public.propuesta_resultado;
create policy propuesta_resultado_insert on public.propuesta_resultado
  for insert
  to authenticated
  with check (
    interno.club_gestiona_torneos(club_id)
    and interno.club_juega_partido(partido_id, club_id)
  );

drop policy if exists propuesta_resultado_update on public.propuesta_resultado;
create policy propuesta_resultado_update on public.propuesta_resultado
  for update
  to authenticated
  using (
    interno.club_gestiona_torneos(club_id)
    and interno.club_juega_partido(partido_id, club_id)
  )
  with check (
    interno.club_gestiona_torneos(club_id)
    and interno.club_juega_partido(partido_id, club_id)
  );

drop policy if exists propuesta_resultado_delete on public.propuesta_resultado;
create policy propuesta_resultado_delete on public.propuesta_resultado
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.partido_torneo p
      where p.id = partido_id
        and interno.es_creador_del_torneo(p.torneo_id)
    )
    or (
      interno.club_gestiona_torneos(club_id)
      and interno.club_juega_partido(partido_id, club_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Lecturas que la RLS de sede e invitación no alcanza.
-- ---------------------------------------------------------------------------

create or replace function public.participantes_del_torneo(p_torneo_id uuid)
returns table (id uuid, nombre text, club_id uuid)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not interno.ve_torneo(p_torneo_id) then
    return;
  end if;
  return query
    select i.id, i.nombre_visible, i.club_id
    from public.invitacion_torneo i
    where i.torneo_id = p_torneo_id
      and i.estado = 'aceptada'
    union all
    select r.id, re.nombre, null::uuid
    from public.torneo_rival_externo r
    join public.rival_externo re on re.id = r.rival_externo_id
    where r.torneo_id = p_torneo_id
    order by 2;
end;
$$;

create or replace function public.lugares_para_partido_torneo(p_torneo_id uuid)
returns table (tipo text, id uuid, nombre text, detalle text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not interno.es_creador_del_torneo(p_torneo_id) then
    return;
  end if;
  return query
    select 'sede_club'::text, s.id, s.nombre, c.nombre
    from public.sede s
    join public.club c on c.id = s.club_id
    where c.borrado_en is null
    union all
    select 'sede_rival'::text, rs.id, rs.nombre, re.nombre
    from public.rival_externo_sede rs
    join public.rival_externo re on re.id = rs.rival_id
    order by 1, 4, 3;
end;
$$;

revoke all on function public.participantes_del_torneo(uuid) from public, anon;
revoke all on function public.lugares_para_partido_torneo(uuid) from public, anon;
grant execute on function public.participantes_del_torneo(uuid) to authenticated, service_role;
grant execute on function public.lugares_para_partido_torneo(uuid) to authenticated, service_role;
