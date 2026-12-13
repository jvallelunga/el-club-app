-- Asignación de roles a Personas (#143 / #67).
--
-- Completa el stub de asignacion_rol: períodos con alcance, exclusión de
-- solape, FK a división-año, vínculo Persona ↔ cuenta, corte de acceso al
-- quedar sin roles vigentes, y migración de puestos de staff (#124) a roles
-- seed equivalentes. CRUD de asignaciones: Admin del club y Super Admin.
-- Nadie se auto-asigna ni se revoca el acceso a sí mismo.
--
-- Idempotente. Solo desarrollo. No tocar producción.

-- ---------------------------------------------------------------------------
-- Persona ↔ cuenta de acceso (un usuario por Persona en el club).
-- ---------------------------------------------------------------------------

alter table public.persona
  add column if not exists usuario_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'persona_usuario_id_fkey'
      and conrelid = 'public.persona'::regclass
  ) then
    alter table public.persona
      add constraint persona_usuario_id_fkey
      foreign key (usuario_id)
      references public.usuario (id)
      on delete set null;
  end if;
end
$$;

create unique index if not exists persona_usuario_por_club
  on public.persona (club_id, usuario_id)
  where usuario_id is not null;

comment on column public.persona.usuario_id is
  'Cuenta con acceso a este club. Null = sin acceso. Al quedar sin roles vigentes se limpia.';

-- ---------------------------------------------------------------------------
-- asignacion_rol: FK división-año, solape, alcance.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_division_anio_club_fkey'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_division_anio_club_fkey
      foreign key (division_anio_id, club_id)
      references public.division_anio (id, club_id)
      on delete cascade;
  end if;
end
$$;

create extension if not exists btree_gist;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_sin_solape_club'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_sin_solape_club
      exclude using gist (
        persona_id with =,
        rol_id with =,
        daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
      )
      where (division_anio_id is null);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'asignacion_rol_sin_solape_division'
      and conrelid = 'public.asignacion_rol'::regclass
  ) then
    alter table public.asignacion_rol
      add constraint asignacion_rol_sin_solape_division
      exclude using gist (
        persona_id with =,
        rol_id with =,
        division_anio_id with =,
        daterange(alta, coalesce(baja, 'infinity'::date), '[]') with &&
      )
      where (division_anio_id is not null);
  end if;
end
$$;

create or replace function interno.asignacion_rol_validar_fila()
returns trigger
language plpgsql
as $$
declare
  v_alcance text;
begin
  select alcance into v_alcance from public.rol where id = new.rol_id;
  if v_alcance is null then
    raise exception 'No existe ese rol.';
  end if;
  if v_alcance = 'club' and new.division_anio_id is not null then
    raise exception 'Un rol de club no va con una división-año.';
  end if;
  if v_alcance = 'division_anio' and new.division_anio_id is null then
    raise exception 'Elegí la división-año para este rol.';
  end if;
  return new;
end;
$$;

drop trigger if exists asignacion_rol_validar on public.asignacion_rol;
create trigger asignacion_rol_validar
  before insert or update on public.asignacion_rol
  for each row
  execute function interno.asignacion_rol_validar_fila();

create or replace function interno.asignacion_rol_no_auto()
returns trigger
language plpgsql
as $$
declare
  v_persona_id uuid;
  v_usuario uuid;
begin
  v_persona_id := coalesce(new.persona_id, old.persona_id);
  select usuario_id into v_usuario
  from public.persona
  where id = v_persona_id;

  if v_usuario is not null and v_usuario = auth.uid() then
    raise exception 'No podés asignarte ni revocarte roles a vos mismo.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists asignacion_rol_no_auto on public.asignacion_rol;
create trigger asignacion_rol_no_auto
  before insert or update or delete on public.asignacion_rol
  for each row
  execute function interno.asignacion_rol_no_auto();

create or replace function interno.persona_tiene_rol_vigente(p_persona_id uuid, p_club_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.asignacion_rol a
    where a.persona_id = p_persona_id
      and a.club_id = p_club_id
      and a.alta <= current_date
      and (a.baja is null or a.baja >= current_date)
  );
$$;

create or replace function interno.asignacion_rol_cortar_acceso()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_persona uuid := coalesce(new.persona_id, old.persona_id);
  v_club uuid := coalesce(new.club_id, old.club_id);
begin
  if not interno.persona_tiene_rol_vigente(v_persona, v_club) then
    update public.persona
    set usuario_id = null
    where id = v_persona
      and club_id = v_club
      and usuario_id is not null;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists asignacion_rol_cortar_acceso on public.asignacion_rol;
create trigger asignacion_rol_cortar_acceso
  after insert or update or delete on public.asignacion_rol
  for each row
  execute function interno.asignacion_rol_cortar_acceso();

create or replace function interno.persona_acceso_validar()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.usuario_id is not null
     and (old.usuario_id is distinct from new.usuario_id)
     and not interno.persona_tiene_rol_vigente(new.id, new.club_id) then
    raise exception 'Asigná un rol primero.';
  end if;

  if old.usuario_id is not null
     and new.usuario_id is null
     and old.usuario_id = auth.uid() then
    raise exception 'No podés revocarte el acceso a vos mismo.';
  end if;

  return new;
end;
$$;

drop trigger if exists persona_acceso_validar on public.persona;
create trigger persona_acceso_validar
  before update of usuario_id on public.persona
  for each row
  execute function interno.persona_acceso_validar();

create or replace function interno.usuario_no_auto_borrar()
returns trigger
language plpgsql
as $$
begin
  if old.id = auth.uid() then
    raise exception 'No podés borrarte a vos mismo.';
  end if;
  return old;
end;
$$;

drop trigger if exists usuario_no_auto_borrar on public.usuario;
create trigger usuario_no_auto_borrar
  before delete on public.usuario
  for each row
  execute function interno.usuario_no_auto_borrar();

comment on table public.asignacion_rol is
  'Período de un Rol en una Persona. Club: sin división-año. División-año: con división-año. Baja null = vigente. Sin solape del mismo rol en el mismo ámbito.';

-- ---------------------------------------------------------------------------
-- Migrar puestos de staff (#124) a asignaciones de roles seed.
-- ---------------------------------------------------------------------------

insert into public.asignacion_rol (
  rol_id, club_id, persona_id, division_anio_id, alta
)
select
  r.id,
  s.club_id,
  s.persona_id,
  s.division_anio_id,
  (s.creado_en at time zone 'America/Argentina/Buenos_Aires')::date
from public.staff_division_anio s
join public.rol r
  on r.clave = case s.puesto
    when 'entrenador' then 'entrenador'
    when 'manager' then 'manager'
    when 'director_tecnico' then 'dt'
    when 'preparador_fisico' then 'pf'
  end
where not exists (
  select 1
  from public.asignacion_rol a
  where a.persona_id = s.persona_id
    and a.rol_id = r.id
    and a.division_anio_id is not distinct from s.division_anio_id
    and a.baja is null
);

-- ---------------------------------------------------------------------------
-- RLS: catálogo de roles legible por Admin; asignaciones por club.
-- ---------------------------------------------------------------------------

-- Clubes y Personas visibles también para quien tiene acceso por Persona.
create or replace function interno.tiene_acceso_club(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    interno.es_admin_club(p_club_id)
    or exists (
      select 1
      from public.persona p
      join public.club c on c.id = p.club_id
      where p.club_id = p_club_id
        and p.usuario_id = auth.uid()
        and c.borrado_en is null
    );
$$;

comment on function interno.tiene_acceso_club(uuid) is
  'True si es Admin/Super Admin de ese club o si su cuenta está vinculada a una Persona del club.';

revoke all on function interno.tiene_acceso_club(uuid) from public, anon;
grant execute on function interno.tiene_acceso_club(uuid) to authenticated, service_role;

drop policy if exists club_select on public.club;
create policy club_select on public.club
  for select
  to authenticated
  using (interno.tiene_acceso_club(id));

drop policy if exists persona_select on public.persona;
create policy persona_select on public.persona
  for select
  to authenticated
  using (interno.es_admin_club(club_id) or usuario_id = auth.uid());

drop policy if exists rol_select on public.rol;
create policy rol_select on public.rol
  for select
  to authenticated
  using (
    interno.es_super_admin()
    or interno.es_admin_de_algun_club()
  );

drop policy if exists asignacion_rol_select on public.asignacion_rol;
create policy asignacion_rol_select on public.asignacion_rol
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists asignacion_rol_insert on public.asignacion_rol;
create policy asignacion_rol_insert on public.asignacion_rol
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists asignacion_rol_update on public.asignacion_rol;
create policy asignacion_rol_update on public.asignacion_rol
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists asignacion_rol_delete on public.asignacion_rol;
create policy asignacion_rol_delete on public.asignacion_rol
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
