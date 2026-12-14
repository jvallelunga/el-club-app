"use server";

import { revalidatePath } from "next/cache";
import { sePuedeArmarElAnio } from "@/dominio/archivado";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoSimple } from "@/dominio/resultado";
import { almacenAsistencia } from "../almacen-asistencia";
import { guardarAsistenciaDeSesion } from "../asistencia";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { supabaseServidor } from "../supabase-servidor";

type MarcaEntrada = {
  personaId?: string;
  presencia?: string;
  participacion?: string | null;
  justificada?: boolean | null;
  nota?: string;
};

function marcasSeguras(marcas: readonly MarcaEntrada[] | null): {
  personaId: string;
  presencia: string;
  participacion: string | null;
  justificada: boolean | null;
  nota: string;
}[] {
  if (!Array.isArray(marcas)) return [];
  return marcas.map((marca) => ({
    personaId: String(marca?.personaId ?? ""),
    presencia: String(marca?.presencia ?? ""),
    participacion:
      marca?.participacion === null || marca?.participacion === undefined
        ? null
        : String(marca.participacion),
    justificada:
      marca?.justificada === true ? true : marca?.justificada === false ? false : null,
    nota: String(marca?.nota ?? ""),
  }));
}

async function revalidar(
  clubId: string,
  deporteId: string,
  divisionId: string,
  sesionId: string,
) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (!data?.slug) return;
  const base = `/c/${data.slug}/deportes/${deporteId}/divisiones/${divisionId}`;
  revalidatePath(base);
  revalidatePath(`${base}/sesiones/${sesionId}`);
}

/** Guarda el pase. Quien no viene en la lista queda Sin cargar. */
export async function guardarAsistenciaDeLaSesion(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  sesionId: string,
  marcas: readonly {
    personaId: string;
    presencia: string;
    participacion: string | null;
    justificada: boolean | null;
    nota: string;
  }[],
): Promise<ResultadoSimple> {
  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  const anioEnCurso = new Date().getFullYear();
  if (!sePuedeArmarElAnio({ anio, anioEnCurso, archivado: false })) {
    return { ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA };
  }

  try {
    const supabase = await supabaseServidor();
    const { data: division, error } = await supabase
      .from("division")
      .select("id")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle();
    if (error) throw error;
    if (!division) return { ok: false, error: "Esa división ya no está en el deporte." };

    const { data: anioFila } = await supabase
      .from("division_anio")
      .select("id")
      .eq("club_id", clubId)
      .eq("division_id", divisionId)
      .eq("anio", anio)
      .maybeSingle();
    const { error: permiso } = await errorSiFaltaPermiso({
      clubId,
      codigo: "entrenamientos.tomar_asistencia",
      divisionAnioId: anioFila?.id ?? null,
    });
    if (permiso) return { ok: false, error: permiso };

    const resultado = await guardarAsistenciaDeSesion(
      {
        clubId,
        divisionId,
        anio,
        anioEnCurso,
        archivado: false,
        sesionId,
        marcas: marcasSeguras(marcas),
      },
      almacenAsistencia(supabase),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId, sesionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo guardar la asistencia. Probá de nuevo." };
  }
}
