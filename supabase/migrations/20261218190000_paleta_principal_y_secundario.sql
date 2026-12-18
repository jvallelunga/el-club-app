-- Paleta del club: color principal y, como mucho, secundario (#170).
-- Se eliminan color_3 y color_claro. Los fondos pasan a blanco o negro
-- según el modo claro/oscuro.
-- Idempotente. Solo desarrollo. No tocar producción.

drop function if exists public.marca_publica_del_club(text, text);

alter table public.club
  drop constraint if exists club_color_claro_hex;

alter table public.club
  drop constraint if exists club_color_3_hex;

alter table public.club
  drop column if exists color_claro;

alter table public.club
  drop column if exists color_3;

comment on column public.club.color_principal is
  'Color principal del club (HEX #rrggbb). Único acento de la interfaz.';

comment on column public.club.color_2 is
  'Color secundario opcional (HEX #rrggbb). Null = los detalles usan gris.';

create function public.marca_publica_del_club(
  p_slug text default null,
  p_dominio_base text default null
)
returns table (
  slug text,
  nombre text,
  escudo_ruta text,
  color_principal text,
  color_2 text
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
    c.color_2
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
  'Devuelve la marca pública de un club (nombre, escudo, paleta) por slug o dominio base. Para el ingreso y el tema, también sin sesión.';

revoke all on function public.marca_publica_del_club(text, text)
  from public;
grant execute on function public.marca_publica_del_club(text, text)
  to anon, authenticated;
