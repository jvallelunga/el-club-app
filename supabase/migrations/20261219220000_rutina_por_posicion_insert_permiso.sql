-- Las posiciones y las coincidencias de una rutina por posición de juego
-- se insertan con gestionar_plan en cada división-año alcanzada, o a nivel
-- club. Si todavía no hay divisiones, alcanza gestionar_plan en algún
-- alcance, igual que el cuerpo mientras se arma. Idempotente.
-- Se aplica solo en el proyecto de desarrollo. No tocar producción.

drop policy if exists rutina_ratos_libres_posicion_insert on public.rutina_ratos_libres_posicion;
create policy rutina_ratos_libres_posicion_insert on public.rutina_ratos_libres_posicion
  for insert
  to authenticated
  with check (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.rutina_ratos_libres_division d
        where d.rutina_id = rutina_ratos_libres_posicion.rutina_id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );

drop policy if exists rutina_ratos_libres_jugador_posicion_insert
  on public.rutina_ratos_libres_jugador_posicion;
create policy rutina_ratos_libres_jugador_posicion_insert
  on public.rutina_ratos_libres_jugador_posicion
  for insert
  to authenticated
  with check (
    interno.puede_acceder_rutina(rutina_id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.rutina_ratos_libres_division d
        where d.rutina_id = rutina_ratos_libres_jugador_posicion.rutina_id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );
