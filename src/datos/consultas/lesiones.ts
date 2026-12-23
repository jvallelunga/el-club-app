import "server-only";

import type { EstadoOperativo, FichaDeLesiones, LesionConEvolucion } from "@/dominio/lesiones";
import type { Resultado } from "@/dominio/resultado";
import { MENSAJE_SIN_PERMISO, type PermisosEfectivos } from "@/dominio/permisos-efectivos";
import type { EstadosDeLesion } from "@/dominio/lesionados";
import type { InsigniaLesion } from "@/dominio/insignias-lesion";
import { almacenInsignias, almacenLesiones } from "../almacen-lesiones";
import { insigniasDeLesion } from "../insignias-lesion";
import { almacenLesionados } from "../almacen-lesionados";
import {
  estadosDeLesionDelClub,
  personasConLesionDelClub,
  type PersonaConEstado,
} from "../lesionados-activos";
import {
  autorizarSobrePersona,
  estadoOperativoDePersonas as estadoOperativo,
  listarLesionesDePersona,
  type AlmacenLesiones,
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
): Promise<Resultado<{ lesiones: LesionConEvolucion[] }>> {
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
): Promise<Resultado<{ estados: Record<string, EstadoOperativo | null> }>> {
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

/** Ficha de lesiones de la Persona: exige `lesiones.ver`; informa si además puede gestionar. */
export async function fichaDeLesiones(
  clubId: string,
  personaId: string,
): Promise<Resultado<FichaDeLesiones>> {
  const lectura = await lesionesDeLaPersona(clubId, personaId);
  if (!lectura.ok) return lectura;
  try {
    const almacen = almacenLesiones(await supabaseServidor());
    const error = await errorSiFaltaPermisoSobrePersona(clubId, personaId, "lesiones.gestionar", almacen);
    return { ok: true, lesiones: lectura.lesiones, puedeGestionar: error === null };
  } catch {
    return { ok: true, lesiones: lectura.lesiones, puedeGestionar: false };
  }
}

/** Estado de hoy de cada lesionado del club al alcance de esos permisos. */
export async function estadosDeLesionParaPersonas(input: {
  clubId: string;
  efectivos: PermisosEfectivos;
  hoy: string;
}): Promise<EstadosDeLesion> {
  return estadosDeLesionDelClub(input, almacenLesionados(await supabaseServidor()));
}

/** Personas con lesión para quien no puede ver la lista completa. */
export async function personasConLesionParaLaLista(input: {
  clubId: string;
  efectivos: PermisosEfectivos;
  hoy: string;
  personaPedidaId: string | null;
}): Promise<Resultado<{ personas: PersonaConEstado[] }>> {
  try {
    const almacen = almacenLesionados(await supabaseServidor());
    return { ok: true, personas: await personasConLesionDelClub(input, almacen) };
  } catch {
    return { ok: false, error: "No se pudieron cargar las personas con lesión. Probá de nuevo." };
  }
}

/**
 * Badges de lesión (#148) para el plantel (fecha = hoy) o una sesión (fecha de la sesión).
 * `puedeVerDetalle` = el usuario tiene `lesiones.ver` en esa división-año; sin él el
 * diagnóstico no se consulta ni viaja. Si falla, la pantalla sigue sin badges.
 */
export async function insigniasDeLesionDelClub(input: {
  clubId: string;
  personaIds: readonly string[];
  fecha: string;
  puedeVerDetalle: boolean;
}): Promise<Record<string, InsigniaLesion>> {
  try {
    return await insigniasDeLesion(input, almacenInsignias(await supabaseServidor()));
  } catch {
    return {};
  }
}
