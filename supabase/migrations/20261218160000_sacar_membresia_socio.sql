-- Saca la membresía de Socio del modelo (#165).
--
-- Elimina la tabla membresia_socio con todos sus datos (períodos de alta,
-- baja y re-alta, motivo de baja), índices, constraints, políticas RLS y
-- grants. Persona queda como entidad base. historial_persona no se toca:
-- solo guarda eventos deportivos.
--
-- Idempotente. Solo desarrollo. No tocar producción.

drop table if exists public.membresia_socio;

comment on table public.persona is
  'Persona del club (#141/#165). Datos personales. Documento único en el club. Foto opcional en fotos-socios o fotos-staff.';
