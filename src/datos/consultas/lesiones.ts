import "server-only";

import type { EstadoOperativo } from "@/dominio/lesiones";
import { MENSAJE_SIN_PERMISO } from "@/dominio/permisos-efectivos";
import {
  puedeGestionarLesionesDe,
  type LesionadoActivo,
} from "@/dominio/lesionados";
import type { InsigniaLesion } from "@/dominio/insignias-lesion";
import { almacenInsignias, almacenLesiones } from "../almacen-lesiones";
import { insigniasDeLesion } from "../insignias-lesion";
import { almacenLesionados } from "../almacen-lesionados";
import { lesionadosActivosDelClub } from "../lesionados-activos";
import { cargarPermisosEfectivosDelClub } from "./permisos-efectivos";
import { cargarSesion } from "./sesion";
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

export type FichaDeLesiones = { lesiones: LesionConEvolucion[]; puedeGestionar: boolean };

/** Ficha de lesiones de la Persona: exige `lesiones.ver`; informa si además puede gestionar. */
export async function fichaDeLesiones(
  clubId: string,
  personaId: string,
): Promise<({ ok: true } & FichaDeLesiones) | { ok: false; error: string }> {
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

export type LesionadoConAcciones = LesionadoActivo & { puedeGestionar: boolean };

/** «Lesionados activos» acotados al alcance del usuario (club o sus divisiones-año). */
export async function lesionadosActivosDelUsuario(
  clubId: string,
): Promise<{ ok: true; lesionados: LesionadoConAcciones[] } | { ok: false; error: string }> {
  try {
    const sesion = await cargarSesion();
    if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };
    const efectivos = await cargarPermisosEfectivosDelClub(sesion, clubId);
    const lista = await lesionadosActivosDelClub(
      { clubId, efectivos },
      almacenLesionados(await supabaseServidor()),
    );
    return {
      ok: true,
      lesionados: lista.map((l) => ({
        ...l,
        puedeGestionar: puedeGestionarLesionesDe(
          efectivos,
          l.divisionesAnio.map((d) => d.id),
        ),
      })),
    };
  } catch {
    return { ok: false, error: "No se pudieron cargar los lesionados. Probá de nuevo." };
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
