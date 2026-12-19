-- Historial y foto del 31/12 de las posiciones de juego (#193 / #92).
--
-- Cada alta y cada baja queda en posicion_de_juego_persona_evento, con fecha
-- y quién. Quitar del plantel no borra esos eventos. La foto de un año pasado
-- se arma con los eventos hasta el 31/12 23:59 hora de Argentina; el nombre
-- es el actual del catálogo. Una posición con historial no se borra.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.posicion_de_juego_persona_evento (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  persona_id uuid not null,
  deporte_id uuid not null references public.deporte (id),
  posicion_id uuid not null references public.posicion_de_juego (id),
  tipo text not null,
  ocurrido_en timestamptz not null default now(),
  actor_usuario_id uuid references public.usuario (id),
  constraint posicion_de_juego_persona_evento_tipo_check
    check (tipo in ('alta', 'baja')),
  constraint posicion_de_juego_persona_evento_persona_fkey
    foreign key (persona_id, club_id)
    references public.persona (id, club_id)
    on delete cascade
);

create index if not exists posicion_de_juego_persona_evento_persona_idx
  on public.posicion_de_juego_persona_evento (club_id, persona_id, ocurrido_en);

create index if not exists posicion_de_juego_persona_evento_posicion_idx
  on public.posicion_de_juego_persona_evento (posicion_id);

comment on table public.posicion_de_juego_persona_evento is
  'Alta o baja de una posición de juego de la Persona (#193). No se borra al quitar del plantel.';

-- Listas que ya existían antes de este historial: un alta con la fecha de carga.
insert into public.posicion_de_juego_persona_evento (
  club_id, persona_id, deporte_id, posicion_id, tipo, ocurrido_en, actor_usuario_id
)
select p.club_id, p.persona_id, p.deporte_id, p.posicion_id, 'alta', p.creado_en, null
from public.posicion_de_juego_persona p
where not exists (
  select 1
  from public.posicion_de_juego_persona_evento e
  where e.persona_id = p.persona_id
    and e.posicion_id = p.posicion_id
    and e.tipo = 'alta'
    and e.ocurrido_en = p.creado_en
);

create or replace function interno.registrar_evento_posicion_de_juego()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid;
begin
  select u.id into v_actor
  from public.usuario u
  where u.id = auth.uid();

  if tg_op = 'INSERT' then
    insert into public.posicion_de_juego_persona_evento (
      club_id, persona_id, deporte_id, posicion_id, tipo, actor_usuario_id
    ) values (
      new.club_id, new.persona_id, new.deporte_id, new.posicion_id, 'alta', v_actor
    );
    return new;
  end if;

  insert into public.posicion_de_juego_persona_evento (
    club_id, persona_id, deporte_id, posicion_id, tipo, actor_usuario_id
  ) values (
    old.club_id, old.persona_id, old.deporte_id, old.posicion_id, 'baja', v_actor
  );
  return old;
end;
$$;

revoke all on function interno.registrar_evento_posicion_de_juego() from public, anon, authenticated;

drop trigger if exists posicion_de_juego_persona_evento on public.posicion_de_juego_persona;
create trigger posicion_de_juego_persona_evento
  after insert or delete on public.posicion_de_juego_persona
  for each row
  execute function interno.registrar_evento_posicion_de_juego();

-- Alguna vez en plantel, o con lista o historial de posiciones de ese deporte.
create or replace function interno.persona_estuvo_en_plantel_del_deporte(
  p_club_id uuid,
  p_persona_id uuid,
  p_deporte_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    exists (
      select 1
      from public.plantel_jugador pj
      join public.division_anio da on da.id = pj.division_anio_id
      where pj.club_id = p_club_id
        and pj.persona_id = p_persona_id
        and da.deporte_id = p_deporte_id
    )
    or exists (
      select 1
      from public.historial_persona h
      join public.division_anio da on da.id = h.division_anio_id
      where h.club_id = p_club_id
        and h.persona_id = p_persona_id
        and da.deporte_id = p_deporte_id
        and h.tipo in ('alta_plantel', 'reincorporacion')
    )
    or exists (
      select 1
      from public.posicion_de_juego_persona p
      where p.club_id = p_club_id
        and p.persona_id = p_persona_id
        and p.deporte_id = p_deporte_id
    )
    or exists (
      select 1
      from public.posicion_de_juego_persona_evento e
      where e.club_id = p_club_id
        and e.persona_id = p_persona_id
        and e.deporte_id = p_deporte_id
    );
$$;

revoke all on table public.posicion_de_juego_persona_evento from public, anon, authenticated;
grant select on table public.posicion_de_juego_persona_evento to authenticated;
grant select, insert, update, delete on table public.posicion_de_juego_persona_evento to service_role;

alter table public.posicion_de_juego_persona_evento enable row level security;
alter table public.posicion_de_juego_persona_evento force row level security;

drop policy if exists posicion_de_juego_persona_evento_select on public.posicion_de_juego_persona_evento;
create policy posicion_de_juego_persona_evento_select on public.posicion_de_juego_persona_evento
  for select
  to authenticated
  using (interno.puede_ver_posiciones_de_persona(club_id));
