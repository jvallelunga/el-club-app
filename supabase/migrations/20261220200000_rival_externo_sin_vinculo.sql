-- El rival externo no se vincula a un club de la app (#68, 20/12/2026).
--
-- Sale club_id. creado_por_club_id sigue siendo el club que cargó el rival.
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create or replace function interno.rival_externo_antes_de_guardar()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if new.creado_por_club_id is null and not interno.es_super_admin() then
      raise exception 'El rival lo carga el club que lo crea o el Super Admin.'
        using errcode = '42501';
    end if;
    if new.creado_por_club_id is not null
       and not interno.tiene_permiso(new.creado_por_club_id, 'torneos.gestionar', null)
       and not interno.es_super_admin() then
      raise exception 'No podés cargar un rival para otro club.'
        using errcode = '42501';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.creado_por_club_id is distinct from old.creado_por_club_id then
    raise exception 'No se cambia el club que cargó el rival.'
      using errcode = '42501';
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function interno.rival_externo_antes_de_guardar() from public, anon, authenticated;

alter table public.rival_externo drop column if exists club_id;

comment on table public.rival_externo is
  'Rival que no usa la app. Lista compartida. creado_por_club_id es el club que lo cargó.';
