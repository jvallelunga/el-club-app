"use server";

import { revalidatePath } from "next/cache";
import {
  PERMISO_GESTIONAR_PLAN,
  type CuerpoPlanInput,
  type FilaPlanInput,
} from "@/dominio/plan-del-dia";
import type { ResultadoConId } from "@/dominio/resultado";
import { almacenRutinaPorPosicionDeJuego } from "../almacen-rutina-por-posicion-de-juego";
import { guardarRutinaPorPosicionDeJuego } from "../rutina-por-posicion-de-juego";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE_ERROR_GENERICO = "No se pudo guardar la rutina. Probá de nuevo.";

function lista(form: FormData, campo: string): string[] {
  return form
    .getAll(campo)
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

function filasDelForm(form: FormData): FilaPlanInput[] {
  const bloques = form.getAll("filaBloque");
  const filas: FilaPlanInput[] = [];
  for (let i = 0; i < bloques.length; i++) {
    const contenido = form.getAll("filaContenido")[i];
    filas.push({
      bloque: String(bloques[i] ?? ""),
      minutos: String(form.getAll("filaMinutos")[i] ?? ""),
      intensidad: String(form.getAll("filaIntensidad")[i] ?? ""),
      objetivo: String(form.getAll("filaObjetivo")[i] ?? ""),
      actividad: String(form.getAll("filaActividad")[i] ?? ""),
      puntos: String(form.getAll("filaPuntos")[i] ?? ""),
      contenidoId: typeof contenido === "string" && contenido.trim() ? contenido.trim() : null,
    });
  }
  return filas;
}

async function revalidarClub(
  supabase: Awaited<ReturnType<typeof supabaseServidor>>,
  clubId: string,
) {
  try {
    const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
    if (data?.slug) revalidatePath(`/c/${data.slug}`, "layout");
  } catch {
    // Revalidar es secundario: la rutina ya quedó guardada.
  }
}

/** Arma una rutina por posición de juego. Exige gestionar_plan en cada división-año alcanzada, o a nivel club. */
export async function armarRutinaPorPosicionDeJuego(
  clubId: string,
  form: FormData,
): Promise<ResultadoConId> {
  try {
    const { error: permiso, efectivos } = await errorSiFaltaPermiso({
      clubId,
      codigo: PERMISO_GESTIONAR_PLAN,
      enAlgunAlcance: true,
    });
    if (permiso || !efectivos) return { ok: false, error: permiso ?? MENSAJE_ERROR_GENERICO };

    const cuerpo: CuerpoPlanInput = {
      objetivos: lista(form, "objetivoDia"),
      filas: filasDelForm(form),
    };
    const supabase = await supabaseServidor();
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso: new Date().getFullYear(),
        divisionAnioIds: lista(form, "divisionAnioId"),
        posicionesIds: lista(form, "posicionId"),
        cuerpo,
        efectivos,
      },
      almacenRutinaPorPosicionDeJuego(supabase),
    );
    if (resultado.ok) await revalidarClub(supabase, clubId);
    return resultado;
  } catch {
    return { ok: false, error: MENSAJE_ERROR_GENERICO };
  }
}
