-- Primer ingreso por email de acceso a Persona (#143 / #67).
-- Tras invitaciones de Admin, también vincula personas cuyo email coincide
-- con quien entra y todavía no tienen usuario_id (sin robar vínculos ajenos).
-- Idempotente. Solo desarrollo. No tocar producción.

create or replace function public.aplicar_invitaciones_al_entrar()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, interno
as $$
declare
  v_id uuid;
  v_email text;
  v_nombre text;
  v_ya_existe boolean;
  v_invitado boolean;
  v_persona_pendiente boolean;
begin
  v_id := auth.uid();
  if v_id is null then
    return;
  end if;

  select
    lower(u.email),
    nullif(
      trim(
        coalesce(
          u.raw_user_meta_data->>'full_name',
          u.raw_user_meta_data->>'name',
          split_part(lower(u.email), '@', 1)
        )
      ),
      ''
    )
  into v_email, v_nombre
  from auth.users u
  where u.id = v_id;

  if v_email is null or v_email = '' then
    return;
  end if;
  if v_nombre is null then
    v_nombre := split_part(v_email, '@', 1);
  end if;

  select exists(select 1 from public.usuario where id = v_id)
    into v_ya_existe;

  select
    exists(select 1 from public.super_admin_invitacion i where i.email = v_email)
    or exists(select 1 from public.club_invitacion i where i.email = v_email)
    into v_invitado;

  select exists(
    select 1
    from public.persona p
    where lower(trim(coalesce(p.email, ''))) = v_email
      and p.usuario_id is null
      and interno.persona_tiene_rol_vigente(p.id, p.club_id)
  ) into v_persona_pendiente;

  -- Sin invitación, sin perfil y sin persona pendiente de vincular: no crear nada.
  if not v_ya_existe and not v_invitado and not v_persona_pendiente then
    return;
  end if;

  insert into public.usuario (id, nombre, email)
  values (v_id, v_nombre, v_email)
  on conflict (id) do update
    set
      nombre = excluded.nombre,
      email = excluded.email;

  insert into public.super_admin (usuario_id)
  select v_id
  from public.super_admin_invitacion i
  where i.email = v_email
  on conflict (usuario_id) do nothing;

  delete from public.super_admin_invitacion
  where email = v_email;

  insert into public.club_miembro (club_id, usuario_id, rol)
  select i.club_id, v_id, i.rol
  from public.club_invitacion i
  where i.email = v_email
    and i.aceptada_en is null
  on conflict (club_id, usuario_id) do nothing;

  update public.club_invitacion
  set aceptada_en = now()
  where email = v_email
    and aceptada_en is null;

  -- Acceso por email de Persona (#143): vincular fichas pendientes.
  -- No toca filas ya vinculadas a otro usuario. Respeta (club_id, usuario_id).
  update public.persona p
  set usuario_id = v_id
  where lower(trim(coalesce(p.email, ''))) = v_email
    and p.usuario_id is null
    and interno.persona_tiene_rol_vigente(p.id, p.club_id)
    and not exists (
      select 1
      from public.persona otra
      where otra.club_id = p.club_id
        and otra.usuario_id = v_id
    );
end;
$$;

comment on function public.aplicar_invitaciones_al_entrar() is
  'Crea el perfil, aplica invitaciones pendientes y vincula Personas por email al entrar (/auth/callback).';

revoke all on function public.aplicar_invitaciones_al_entrar() from public, anon;
grant execute on function public.aplicar_invitaciones_al_entrar() to authenticated;

-- Quien ya tiene (o tendrá) acceso vía Persona puede pedir el magic link.
create or replace function public.puede_solicitar_ingreso_email(p_email text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, interno
as $$
  select
    p_email is not null
    and length(trim(p_email)) > 0
    and (
      exists (
        select 1
        from public.super_admin_invitacion i
        where i.email = lower(trim(p_email))
      )
      or exists (
        select 1
        from public.club_invitacion i
        join public.club c on c.id = i.club_id
        where i.email = lower(trim(p_email))
          and c.borrado_en is null
      )
      or exists (
        select 1
        from public.usuario u
        join public.super_admin s on s.usuario_id = u.id
        where u.email = lower(trim(p_email))
      )
      or exists (
        select 1
        from public.usuario u
        join public.club_miembro m on m.usuario_id = u.id
        join public.club c on c.id = m.club_id
        where u.email = lower(trim(p_email))
          and c.borrado_en is null
      )
      or exists (
        select 1
        from public.persona p
        join public.club c on c.id = p.club_id
        where lower(trim(coalesce(p.email, ''))) = lower(trim(p_email))
          and c.borrado_en is null
          and interno.persona_tiene_rol_vigente(p.id, p.club_id)
      )
    );
$$;

comment on function public.puede_solicitar_ingreso_email(text) is
  'True si el email tiene invitación, es Super Admin/Admin, o es Persona con rol vigente en un club activo.';
