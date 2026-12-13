import "server-only";

import { almacenAsistencia } from "../almacen-asistencia";
import {
  MENSAJE_SESION_AUSENTE,
  abrirPaseDeAsistencia,
  cargarResumenDeAsistencia,
  conteosGuardadosDeSesiones,
  type ConteosAsistencia,
  type DatosDelResumen,
  type PaseAbierto,
} from "../asistencia";
import { supabaseServidor } from "../supabase-servidor";

/** Null si esa sesión no está en la división-año. */
export async function paseDeLaSesion(input: {
  clubId: string;
  divisionId: string;
  anio: number;
  anioEnCurso: number;
  archivado: boolean;
  sesionId: string;
}): Promise<{ ok: true; pase: PaseAbierto } | { ok: false; error: string } | null> {
  const supabase = await supabaseServidor();
  const resultado = await abrirPaseDeAsistencia(input, almacenAsistencia(supabase));
  if (!resultado.ok && resultado.error === MENSAJE_SESION_AUSENTE) return null;
  return resultado;
}

/** Plantel, sesiones y marcas para armar el resumen. Vacío si el año no está grabado. */
export async function resumenDeLaDivision(
  divisionAnioId: string | null,
): Promise<DatosDelResumen> {
  const supabase = await supabaseServidor();
  return cargarResumenDeAsistencia(divisionAnioId, almacenAsistencia(supabase));
}

export async function conteosDeAsistencia(input: {
  divisionAnioId: string;
  sesionIds: readonly string[];
}): Promise<Record<string, ConteosAsistencia>> {
  const supabase = await supabaseServidor();
  return conteosGuardadosDeSesiones(input, almacenAsistencia(supabase));
}
