"use server";

import { revalidatePath } from "next/cache";
import {
  PERMISO_GESTIONAR_CONTENIDOS,
  validarAltaContenido,
} from "@/dominio/contenidos";
import type { ResultadoConId } from "@/dominio/resultado";
import { almacenContenidos } from "../almacen-contenidos";
import { registrarContenido } from "../contenidos";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { cargarSesion } from "../consultas/sesion";
import { resolverLinkCortoTiktok } from "../resolver-tiktok";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE_ERROR_GENERICO = "No se pudo guardar el contenido. Probá de nuevo.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

function tagsDelForm(form: FormData): string[] {
  const crudo = texto(form, "tags");
  return crudo
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

async function revalidarClub(
  supabase: Awaited<ReturnType<typeof supabaseServidor>>,
  clubId: string,
) {
  try {
    const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
    if (data?.slug) revalidatePath(`/c/${data.slug}`, "layout");
  } catch {
    // Revalidar es secundario: el contenido ya quedó guardado.
  }
}

/** Carga un contenido. Exige `entrenamientos.gestionar_contenidos` en algún alcance. */
export async function cargarContenido(
  clubId: string,
  form: FormData,
): Promise<ResultadoConId> {
  try {
    const { error: permiso } = await errorSiFaltaPermiso({
      clubId,
      codigo: PERMISO_GESTIONAR_CONTENIDOS,
      enAlgunAlcance: true,
    });
    if (permiso) return { ok: false, error: permiso };

    const sesion = await cargarSesion();
    if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };

    const validado = validarAltaContenido({
      link: texto(form, "link"),
      titulo: texto(form, "titulo"),
      descripcion: texto(form, "descripcion"),
      tags: tagsDelForm(form),
    });
    if (!validado.ok) return validado;

    const link = await resolverLinkCortoTiktok(validado.datos.link);
    const supabase = await supabaseServidor();
    const id = await registrarContenido(
      {
        clubId,
        datos: { ...validado.datos, link },
        subidoPorUsuarioId: sesion.usuarioId,
      },
      almacenContenidos(supabase),
    );
    await revalidarClub(supabase, clubId);
    return { ok: true, id };
  } catch {
    return { ok: false, error: MENSAJE_ERROR_GENERICO };
  }
}
