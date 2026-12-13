import "server-only";

import type { EstadoOperativo } from "@/dominio/lesiones";
import { MENSAJE_SIN_PERMISO } from "@/dominio/permisos-efectivos";
import { almacenLesiones } from "../almacen-lesiones";
import {
  autorizarSobrePersona,
  estadoOperativoDePersonas as estadoOperativo,
  listarLesionesDePersona,
  type AlmacenLesiones,
  type LesionConEvolucion,
} from "../lesiones";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "./exigir-permiso";

export type CodigoPermisoLesiones = "lesiones.ver" | "lesiones.gestionar";

/**
 * Mensaje de error (403 limpio) si el usuario no tiene el permiso sobre esa
 * Persona: a nivel club, o en alguna división-año de su plantel.
 */
export async function errorSiFaltaPermisoSobrePersona(
  clubId: string,
  personaId: string,
  codigo: CodigoPermisoLesiones,
  almacen: Pick<AlmacenLesiones, "divisionesAnioDeLaPersona">,
): Promise<string | null> {
  return autorizarSobrePersona(
    {
      clubId,
      personaId,
      exigir: async (divisionAnioId) =>
        (await errorSiFaltaPermiso({ clubId, codigo, divisionAnioId })).error,
    },
    almacen,
  );
}

/** Historial completo de la Persona: solo con `lesiones.ver`. Sin permiso no devuelve nada. */
export async function lesionesDeLaPersona(
  clubId: string,
  personaId: string,
): Promise<{ ok: true; lesiones: LesionConEvolucion[] } | { ok: false; error: string }> {
  try {
    const almacen = almacenLesiones(await supabaseServidor());
    const error = await errorSiFaltaPermisoSobrePersona(clubId, personaId, "lesiones.ver", almacen);
    if (error) return { ok: false, error };
    return { ok: true, lesiones: await listarLesionesDePersona({ clubId, personaId }, almacen) };
  } catch {
    return { ok: false, error: "No se pudieron cargar las lesiones. Probá de nuevo." };
  }
}

/**
 * Badge operativo (sin diagnóstico) para quien accede al plantel o a la asistencia,
 * tenga o no `lesiones.ver`. La base además acota a las Personas de su alcance.
 */
export async function estadoOperativoDeLasPersonas(
  clubId: string,
  personaIds: readonly string[],
  fecha?: string,
): Promise<
  { ok: true; estados: Record<string, EstadoOperativo | null> } | { ok: false; error: string }
> {
  let ultimoError: string | null = MENSAJE_SIN_PERMISO;
  for (const codigo of ["divisiones_anio.ver", "entrenamientos.ver", "lesiones.ver"]) {
    const { error } = await errorSiFaltaPermiso({ clubId, codigo, enAlgunAlcance: true });
    if (error === null) {
      ultimoError = null;
      break;
    }
    ultimoError = error;
  }
  if (ultimoError) return { ok: false, error: ultimoError };
  try {
    const almacen = almacenLesiones(await supabaseServidor());
    const estados = await estadoOperativo({ clubId, personaIds, fecha }, almacen);
    return { ok: true, estados };
  } catch {
    return { ok: false, error: "No se pudo cargar el estado de los jugadores." };
  }
}
