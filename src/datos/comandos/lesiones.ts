"use server";

import { revalidatePath } from "next/cache";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { almacenLesiones } from "../almacen-lesiones";
import { cargarSesion } from "../consultas/sesion";
import { errorSiFaltaPermisoSobrePersona, fichaDeLesiones, type FichaDeLesiones } from "../consultas/lesiones";
import { registrarEvolucionDeLesion, registrarLesion } from "../lesiones";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE_ERROR_GENERICO = "No se pudo guardar la lesión. Probá de nuevo.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

async function revalidarClub(supabase: Awaited<ReturnType<typeof supabaseServidor>>, clubId: string) {
  try {
    const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
    if (data?.slug) revalidatePath(`/c/${data.slug}`, "layout");
  } catch {
    // Revalidar es secundario: la lesión ya quedó guardada.
  }
}

/** Crea una lesión con su entrada inicial. Exige `lesiones.gestionar` sobre la Persona. */
export async function cargarLesion(
  clubId: string,
  personaId: string,
  form: FormData,
): Promise<ResultadoConId> {
  try {
    const supabase = await supabaseServidor();
    const almacen = almacenLesiones(supabase);
    const permiso = await errorSiFaltaPermisoSobrePersona(
      clubId,
      personaId,
      "lesiones.gestionar",
      almacen,
    );
    if (permiso) return { ok: false, error: permiso };

    const sesion = await cargarSesion();
    if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };

    const resultado = await registrarLesion(
      {
        clubId,
        personaId,
        autorId: sesion.usuarioId,
        ahora: new Date().toISOString(),
        datos: {
          fechaInicio: texto(form, "fechaInicio"),
          estado: texto(form, "estado"),
          zonaCuerpo: texto(form, "zonaCuerpo"),
          descripcion: texto(form, "descripcion"),
          lateralidad: texto(form, "lateralidad"),
          origen: texto(form, "origen"),
          severidad: texto(form, "severidad"),
          fechaEstimadaAlta: texto(form, "fechaEstimadaAlta"),
          notas: texto(form, "notas"),
        },
      },
      almacen,
    );
    if (resultado.ok) await revalidarClub(supabase, clubId);
    return resultado;
  } catch {
    return { ok: false, error: MENSAJE_ERROR_GENERICO };
  }
}

/**
 * Agrega una nota y/o un cambio de estado (incluida el alta). Hace falta
 * `lesiones.gestionar` y también `lesiones.ver`, porque se parte del estado actual.
 */
export async function agregarEvolucionALesion(
  clubId: string,
  personaId: string,
  lesionId: string,
  form: FormData,
): Promise<ResultadoSimple> {
  try {
    const supabase = await supabaseServidor();
    const almacen = almacenLesiones(supabase);
    for (const codigo of ["lesiones.gestionar", "lesiones.ver"] as const) {
      const permiso = await errorSiFaltaPermisoSobrePersona(clubId, personaId, codigo, almacen);
      if (permiso) return { ok: false, error: permiso };
    }

    const sesion = await cargarSesion();
    if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };

    const resultado = await registrarEvolucionDeLesion(
      {
        clubId,
        personaId,
        lesionId,
        autorId: sesion.usuarioId,
        ahora: new Date().toISOString(),
        entrada: {
          estadoNuevo: texto(form, "estadoNuevo"),
          nota: texto(form, "nota"),
          fechaAltaReal: texto(form, "fechaAltaReal"),
        },
      },
      almacen,
    );
    if (resultado.ok) await revalidarClub(supabase, clubId);
    return resultado;
  } catch {
    return { ok: false, error: MENSAJE_ERROR_GENERICO };
  }
}

/** Lectura bajo demanda de la ficha (la usa la sección Lesiones de Personas). Exige `lesiones.ver`. */
export async function cargarFichaDeLesiones(
  clubId: string,
  personaId: string,
): Promise<({ ok: true } & FichaDeLesiones) | { ok: false; error: string }> {
  return fichaDeLesiones(clubId, personaId);
}
