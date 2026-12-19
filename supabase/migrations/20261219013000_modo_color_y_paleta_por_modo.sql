-- Estética del club: modo de color y paleta por modo (#173).
-- El Admin deja elegir claro / oscuro / sistema, o fija uno.
-- Puede cargar colores distintos para el modo oscuro; null = usa los del claro.
-- Idempotente. Solo desarrollo. No tocar producción.

alter table public.club
  add column if not exists modo_color text not null default 'libre';

alter table public.club
  add column if not exists color_principal_oscuro text;

alter table public.club
  add column if not exists color_2_oscuro text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'club_modo_color_check'
      and conrelid = 'public.club'::regclass
  ) then
    alter table public.club
      add constraint club_modo_color_check
      check (modo_color in ('libre', 'fijo-claro', 'fijo-oscuro', 'fijo-sistema'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'club_color_principal_oscuro_hex'
      and conrelid = 'public.club'::regclass
  ) then
    alter table public.club
      add constraint club_color_principal_oscuro_hex
      check (
        color_principal_oscuro is null
        or color_principal_oscuro ~ '^#[0-9a-f]{6}$'
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'club_color_2_oscuro_hex'
      and conrelid = 'public.club'::regclass
  ) then
    alter table public.club
      add constraint club_color_2_oscuro_hex
      check (color_2_oscuro is null or color_2_oscuro ~ '^#[0-9a-f]{6}$');
  end if;
end
$$;

comment on column public.club.modo_color is
  'libre = las personas eligen claro, oscuro o sistema. fijo-* = el club se ve siempre en ese modo.';

comment on column public.club.color_principal_oscuro is
  'Color principal del modo oscuro (HEX #rrggbb). Null = usa color_principal.';

comment on column public.club.color_2_oscuro is
  'Color secundario del modo oscuro (HEX #rrggbb). Null = usa color_2.';

drop function if exists public.marca_publica_del_club(text, text);

create function public.marca_publica_del_club(
  p_slug text default null,
  p_dominio_base text default null
)
returns table (
  slug text,
  nombre text,
  escudo_ruta text,
  color_principal text,
  color_2 text,
  color_principal_oscuro text,
  color_2_oscuro text,
  modo_color text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    c.slug,
    c.nombre,
    c.escudo_ruta,
    c.color_principal,
    c.color_2,
    c.color_principal_oscuro,
    c.color_2_oscuro,
    c.modo_color
  from public.club c
  where c.borrado_en is null
    and (
      (
        p_slug is not null
        and btrim(p_slug) <> ''
        and c.slug = btrim(p_slug)
      )
      or (
        (p_slug is null or btrim(p_slug) = '')
        and p_dominio_base is not null
        and btrim(p_dominio_base) <> ''
        and c.dominio_base = lower(btrim(p_dominio_base))
      )
    )
  limit 1;
$$;

comment on function public.marca_publica_del_club(text, text) is
  'Devuelve la marca pública de un club (nombre, escudo, paleta por modo y modo de color) por slug o dominio base. Para el ingreso y el tema, también sin sesión.';

revoke all on function public.marca_publica_del_club(text, text)
  from public;
grant execute on function public.marca_publica_del_club(text, text)
  to anon, authenticated;
