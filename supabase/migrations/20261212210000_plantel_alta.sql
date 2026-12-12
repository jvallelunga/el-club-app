-- Alta y quita del plantel (#121).
--
-- El Admin anota y quita jugadores de una división-año de su club. Quitar es
-- un delete: no queda historial. Un socio puede estar en varias división-año
-- el mismo año (la clave es división-año + socio, no el año a solas).
--
-- El estado en conflicto no se guarda. Se calcula al leer, con la condición
-- efectiva de ese año: alta manual fuera de condición, o dejó de cumplir
-- después. No hay update.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

grant insert on table public.plantel_jugador to authenticated;

drop policy if exists plantel_jugador_insert on public.plantel_jugador;
create policy plantel_jugador_insert on public.plantel_jugador
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

comment on table public.plantel_jugador is
  'Jugador confirmado en el plantel de una división-año. El Admin lo anota y lo quita (delete, sin historial). Puede estar en varias división-año el mismo año. En conflicto se calcula al leer, no se guarda.';
