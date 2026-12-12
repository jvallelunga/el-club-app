-- #125: no hay inscripción explícita al deporte. La pertenencia es el plantel.
-- Corre dentro de una transacción que hace rollback. No deja datos atrás.

begin;

do $$
begin
  if to_regclass('public.jugador') is not null then
    raise exception 'public.jugador no debería existir: la pertenencia es por plantel';
  end if;
end;
$$;

select 'Sin inscripción explícita al deporte: ok' as resultado;

rollback;
