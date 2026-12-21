"use server";

import { revalidatePath } from "next/cache";
import { CONDICION_VACIA, validarCondicion, type Condicion } from "@/dominio/condicion";
import { anioSoloLectura, puedeAbrirElAnioDeLaDivision } from "@/dominio/division-anio";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import { cargarSesion } from "@/datos/consultas/sesion";
import { cargarPermisosEfectivosDelClub } from "@/datos/consultas/permisos-efectivos";
import { MENSAJE_SIN_PERMISO } from "@/dominio/permisos-efectivos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA } from "@/dominio/archivado";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenHistorial } from "../almacen-historial-socio";
import { borrarRastroDeJugador } from "../historial-socio";
import { almacenExclusion } from "../almacen-exclusion";
import {
  materializarDivisionAnio,
  quitarJugadorDelPlantel,
  traerJugadoresEnDivisionAnio,
} from "../division-anio";
import {
  abrirConExclusiones,
  agregarJugadorSiNoExcluido,
  type ResultadoAbrirConExclusiones,
} from "../exclusion";
import { supabaseServidor } from "../supabase-servidor";

function condicionGuardada(valor: unknown): Condicion {
  const validacion = validarCondicion(valor);
  return validacion.ok ? validacion.condicion : CONDICION_VACIA;
}

/**
 * Abre la división-año de ese año calendario. Si no existía, la muestra
 * vacía sin grabar. Los candidatos salen de la condición efectiva de ese año,
 * sin quienes están excluidos ni quienes arrastran la exclusión del anterior.
 */
export async function abrirDivisionAnioDelClub(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<ResultadoAbrirConExclusiones> {
  const sesion = await cargarSesion();
  if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };
  const efectivos = await cargarPermisosEfectivosDelClub(sesion, clubId);
  if (!puedeAbrirElAnioDeLaDivision(efectivos)) {
    return { ok: false, error: MENSAJE_SIN_PERMISO };
  }

  const supabase = await supabaseServidor();
  const [division, clubDeporte] = await Promise.all([
    supabase
      .from("division")
      .select("condicion, actividad_id")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase
      .from("club_deporte")
      .select("deporte_id")
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
  ]);
  if (division.error || clubDeporte.error) {
    return { ok: false, error: "No se pudo abrir el año. Probá de nuevo." };
  }
  if (!division.data) return { ok: false, error: "Esa división ya no está en el deporte." };
  if (!clubDeporte.data) {
    return { ok: false, error: "Ese deporte no está en el club." };
  }

  const actividad = await supabase
    .from("actividad")
    .select("condicion")
    .eq("id", division.data.actividad_id)
    .eq("club_id", clubId)
    .maybeSingle();
  if (actividad.error) {
    return { ok: false, error: "No se pudo abrir el año. Probá de nuevo." };
  }
  if (!actividad.data) {
    return { ok: false, error: "Esa división ya no está en una actividad." };
  }

  try {
    const abierta = await abrirConExclusiones(
      {
        division: { id: divisionId, clubId, deporteId },
        anio,
        anioEnCurso: new Date().getFullYear(),
        condicionActividad: condicionGuardada(actividad.data.condicion),
        condicionDivision: condicionGuardada(division.data.condicion),
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    return abierta;
  } catch (causa) {
    console.error("abrirDivisionAnioDelClub", causa);
    return { ok: false, error: "No se pudo abrir el año. Probá de nuevo." };
  }
}

type ContextoPlantel =
  | { ok: false; error: string }
  | { ok: true; divisionAnioId: string; anioEnCurso: number };

async function contextoParaEditarPlantel(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<ContextoPlantel> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_jugadores",
    enAlgunAlcance: true,
  });
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const [division, deporte, clubDeporte, divisionAnio] = await Promise.all([
    supabase
      .from("division")
      .select("id, archivado_en")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase.from("deporte").select("id").eq("id", deporteId).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("deporte_id, archivado_en")
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase
      .from("division_anio")
      .select("id")
      .eq("division_id", divisionId)
      .eq("club_id", clubId)
      .eq("anio", anio)
      .maybeSingle(),
  ]);
  if (division.error || deporte.error || clubDeporte.error || divisionAnio.error) {
    return { ok: false, error: "No se pudo actualizar el plantel. Probá de nuevo." };
  }
  if (!division.data) return { ok: false, error: "Esa división ya no está en el deporte." };
  if (!deporte.data || !clubDeporte.data) {
    return { ok: false, error: "Ese deporte no está en el club." };
  }
  if (division.data.archivado_en || clubDeporte.data.archivado_en) {
    return { ok: false, error: MENSAJE_ARCHIVADO_SOLO_LECTURA };
  }

  if (divisionAnio.data) {
    const { error: permisoEnDivision } = await errorSiFaltaPermiso({
      clubId,
      codigo: "divisiones_anio.gestionar_jugadores",
      divisionAnioId: divisionAnio.data.id,
    });
    if (permisoEnDivision) return { ok: false, error: permisoEnDivision };
  } else {
    const { error: permisoClub } = await errorSiFaltaPermiso({
      clubId,
      codigo: "divisiones_anio.gestionar_jugadores",
    });
    if (permisoClub) return { ok: false, error: permisoClub };
  }

  const divisionAnioId = divisionAnio.data
    ? divisionAnio.data.id
    : (
        await materializarDivisionAnio(
          { id: divisionId, clubId, deporteId },
          anio,
          almacenDivisionAnio(supabase),
        )
      ).id;

  return {
    ok: true,
    divisionAnioId,
    anioEnCurso: new Date().getFullYear(),
  };
}

async function revalidarDivision(clubId: string, deporteId: string, divisionId: string) {
  const supabase = await supabaseServidor();
  const { data: club } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (!club?.slug) return;
  revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones`);
  revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones/${divisionId}`);
  revalidatePath(`/c/${club.slug}/personas`);
  revalidatePath(`/c/${club.slug}/socios`);
}

/** Agrega un socio al plantel. Si no cumple, queda en conflicto al recargar. */
export async function agregarAlPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  personaId: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaEditarPlantel(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await agregarJugadorSiNoExcluido(
      {
        divisionAnioId: contexto.divisionAnioId,
        clubId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        personaId,
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    if (resultado.ok) await revalidarDivision(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo agregar al plantel. Probá de nuevo." };
  }
}

/** Quita al socio de esa división-año. No deja rastro en el historial. */
export async function quitarDelPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  personaId: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaEditarPlantel(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await quitarJugadorDelPlantel(
      {
        divisionAnioId: contexto.divisionAnioId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        personaId,
      },
      almacenDivisionAnio(supabase),
    );
    if (resultado.ok) {
      await borrarRastroDeJugador(almacenHistorial(supabase), personaId, contexto.divisionAnioId);
      await revalidarDivision(clubId, deporteId, divisionId);
    }
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo quitar del plantel. Probá de nuevo." };
  }
}

const YA_ESTABA = "23505";

function esUnico(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === YA_ESTABA
  );
}

/** Copia los jugadores del plantel del año anterior. No trae staff ni excluidos. */
export async function traerJugadoresDeDivisionAnio(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaEditarPlantel(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;
  if (anioSoloLectura(anio, contexto.anioEnCurso)) {
    return { ok: false, error: "Ese año es solo lectura." };
  }

  try {
    const resultado = await traerJugadoresEnDivisionAnio(
      {
        divisionId,
        clubId,
        deporteId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
      },
      almacenDivisionAnio(await supabaseServidor()),
    );
    if (resultado.ok) await revalidarDivision(clubId, deporteId, divisionId);
    return resultado;
  } catch (error) {
    if (esUnico(error)) return { ok: true };
    return { ok: false, error: "No se pudieron traer los jugadores. Probá de nuevo." };
  }
}
