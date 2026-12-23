-- Luminarias en el predio (#239).
--
-- Dos tipos más de elemento de referencia: torre de luces y farol. De noche
-- iluminan el predio 3D. Como los demás, viven en código
-- (src/dominio/tipos-referencia.ts); la base solo acepta sus claves.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

-- La lista tiene que coincidir con TIPOS_REFERENCIA y TIPOS_LINEA en código.
alter table public.elemento_predio drop constraint if exists elemento_predio_tipo_referencia_check;
alter table public.elemento_predio add constraint elemento_predio_tipo_referencia_check
  check (tipo_referencia in ('arbol', 'piedra', 'bebedero', 'gradas', 'tribuna', 'torre_luces', 'farol', 'camino', 'valla'));
