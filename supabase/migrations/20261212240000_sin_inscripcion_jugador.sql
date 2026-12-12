-- Pertenencia por plantel (#125).
--
-- Se elimina la inscripción explícita socio ↔ deporte. Un socio es jugador de
-- un deporte en un año si está en el plantel de alguna división-año de ese
-- deporte ese año. Las filas viejas se descartan: no tenían año, y el plantel
-- es explícito, así que no se copian a ninguna división-año.
--
-- La unicidad (id, club_id) de socio queda: la usan el plantel y el staff.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

drop table if exists public.jugador;
