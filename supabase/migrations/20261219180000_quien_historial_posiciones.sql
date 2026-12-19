-- Quién hizo el alta o la baja de una posición de juego (#193).
--
-- El nombre queda en el evento: quien ve la ficha no siempre puede leer
-- el usuario de otra persona. Idempotente. Solo desarrollo.

alter table public.posicion_de_juego_persona_evento
  add column if not exists actor_nombre text;

comment on column public.posicion_de_juego_persona_evento.actor_nombre is
  'Nombre de quien sumó o quitó la posición, al momento del evento. Null si no había sesión.';

update public.posicion_de_juego_persona_evento e
set actor_nombre = u.nombre
from public.usuario u
where e.actor_usuario_id = u.id
  and e.actor_nombre is null;

create or replace function interno.registrar_evento_posicion_de_juego()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid;
  v_nombre text;
begin
  select u.id, u.nombre into v_actor, v_nombre
  from public.usuario u
  where u.id = auth.uid();

  if tg_op = 'INSERT' then
    insert into public.posicion_de_juego_persona_evento (
      club_id, persona_id, deporte_id, posicion_id, tipo, actor_usuario_id, actor_nombre
    ) values (
      new.club_id, new.persona_id, new.deporte_id, new.posicion_id, 'alta', v_actor, v_nombre
    );
    return new;
  end if;

  insert into public.posicion_de_juego_persona_evento (
    club_id, persona_id, deporte_id, posicion_id, tipo, actor_usuario_id, actor_nombre
  ) values (
    old.club_id, old.persona_id, old.deporte_id, old.posicion_id, 'baja', v_actor, v_nombre
  );
  return old;
end;
$$;

revoke all on function interno.registrar_evento_posicion_de_juego() from public, anon, authenticated;
