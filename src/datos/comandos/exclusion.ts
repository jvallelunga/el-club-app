"use server";

import { revalidatePath } from "next/cache";
import { MENSAJE_NO_HAY_EXCLUSION } from "@/dominio/historial-socio";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoSimple } from "@/dominio/resultado";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenExclusion } from "../almacen-exclusion";
import { almacenHistorial, etiquetasDeDivisionAnio } from "../almacen-historial-socio";
import { materializarDivisionAnio } from "../division-anio";
import { excluirJugador, reincorporarJugador } from "../exclusion";
import {
  anotarExclusionEnHistorial,
  anotarReincorporacionEnHistorial,
} from "../historial-socio";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { supabaseServidor } from "../supabase-servidor";

type Contexto =
  | { ok: false; error: string }
  | { ok: true; divisionAnioId: string; anioEnCurso: number };

async function contextoParaExcluir(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<Contexto> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_jugadores",
    enAlgunAlcance: true,
  });
  if (permiso) return { ok: false, error: permiso };

  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  const supabase = await supabaseServidor();
  const [division, deporte, clubDeporte, divisionAnio] = await Promise.all([
    supabase
      .from("division")
      .select("id")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase.from("deporte").select("id").eq("id", deporteId).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("deporte_id")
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
    return { ok: false, error: "No se pudo actualizar la exclusión. Probá de nuevo." };
  }
  if (!division.data) return { ok: false, error: "Esa división ya no está en el deporte." };
  if (!deporte.data || !clubDeporte.data) {
    return { ok: false, error: "Ese deporte no está en el club." };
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

  const { error: permisoEnDivision } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_jugadores",
    divisionAnioId,
  });
  if (permisoEnDivision) return { ok: false, error: permisoEnDivision };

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

/** Excluye a quien está en el plantel. Pide motivo y lo saca de los candidatos. */
export async function excluirDelPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  personaId: string,
  motivo: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaExcluir(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await excluirJugador(
      {
        divisionAnioId: contexto.divisionAnioId,
        clubId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        personaId,
        motivo,
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    if (resultado.ok) {
      await fecharExclusion(clubId, contexto.divisionAnioId, personaId, motivo);
      await revalidarDivision(clubId, deporteId, divisionId);
    }
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo excluir. Probá de nuevo." };
  }
}

/** Lo vuelve al plantel y deja de estar excluido. Si no cumple, queda en conflicto. */
export async function reincorporarAlPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  personaId: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaExcluir(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await reincorporarJugador(
      {
        divisionAnioId: contexto.divisionAnioId,
        divisionId,
        clubId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        personaId,
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    if (resultado.ok) {
      await fecharReincorporacion(clubId, contexto.divisionAnioId, personaId);
      await revalidarDivision(clubId, deporteId, divisionId);
    }
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo reincorporar. Probá de nuevo." };
  }
}

async function etiquetasParaFechar(clubId: string, divisionAnioId: string, personaId: string) {
  const supabase = await supabaseServidor();
  const etiquetas = await etiquetasDeDivisionAnio(supabase, divisionAnioId);
  if (!etiquetas) throw new Error("No se pudo leer la división-año.");
  return {
    supabase,
    datos: {
      clubId,
      personaId,
      divisionAnioId,
      deporte: etiquetas.deporte,
      division: etiquetas.division,
      anio: etiquetas.anio,
    },
  };
}

/** #122 ya sacó la fila. Acá solo queda el evento, con el alta intacta. */
async function fecharExclusion(
  clubId: string,
  divisionAnioId: string,
  personaId: string,
  motivo: string,
) {
  const { supabase, datos } = await etiquetasParaFechar(clubId, divisionAnioId, personaId);
  const guardado = await anotarExclusionEnHistorial(
    almacenHistorial(supabase),
    { ...datos, motivo },
    () => new Date().toISOString(),
  );
  if (!guardado.ok) throw new Error(guardado.error);
}

/**
 * #122 ya volvió a anotar la fila (sin otra alta). Si este año no hubo
 * exclusión, el arrastre no se fecha como reincorporación.
 */
async function fecharReincorporacion(clubId: string, divisionAnioId: string, personaId: string) {
  const { supabase, datos } = await etiquetasParaFechar(clubId, divisionAnioId, personaId);
  const guardado = await anotarReincorporacionEnHistorial(
    almacenHistorial(supabase),
    datos,
    () => new Date().toISOString(),
  );
  if (!guardado.ok && guardado.error !== MENSAJE_NO_HAY_EXCLUSION) {
    throw new Error(guardado.error);
  }
}
