"use server";

import { revalidatePath } from "next/cache";
import {
  elementoParaGuardar,
  errorDelElemento,
  type ElementoPersonalizado,
} from "@/dominio/elemento-personalizado";
import { errorSiNoPuedeEditarElementosPersonalizados } from "@/dominio/permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

type DatosElemento = Omit<ElementoPersonalizado, "id">;

const ERROR_AL_GUARDAR = "No se pudo guardar el elemento. Probá de nuevo.";
const ERROR_NO_ESTA = "No encontramos ese elemento.";

/** El elemento se ve en las sedes y, si el club tiene una sola, en la Inicio. */
async function revalidarClub(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data) revalidatePath(`/c/${data.slug}`, "layout");
}

/** Crea un elemento personalizado del club (#240). Solo el Super Admin. */
export async function crearElementoPersonalizado(
  clubId: string,
  datos: DatosElemento,
): Promise<ResultadoConId> {
  const invalido = errorSiNoPuedeEditarElementosPersonalizados(await cargarSesion()) ?? errorDelElemento(datos);
  if (invalido) return { ok: false, error: invalido };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("elemento_personalizado")
    .insert({ club_id: clubId, ...elementoParaGuardar(datos) })
    .select("id")
    .single();
  if (error) return { ok: false, error: ERROR_AL_GUARDAR };
  await revalidarClub(clubId);
  return { ok: true, id: data.id };
}

/** Cambia el nombre y las piezas: se ve en todos los predios donde está puesto. */
export async function actualizarElementoPersonalizado(
  clubId: string,
  elementoId: string,
  datos: DatosElemento,
): Promise<ResultadoSimple> {
  const invalido = errorSiNoPuedeEditarElementosPersonalizados(await cargarSesion()) ?? errorDelElemento(datos);
  if (invalido) return { ok: false, error: invalido };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("elemento_personalizado")
    .update({ ...elementoParaGuardar(datos), actualizado_en: new Date().toISOString() })
    .eq("id", elementoId)
    .eq("club_id", clubId)
    .select("id");
  if (error) return { ok: false, error: ERROR_AL_GUARDAR };
  if (data.length === 0) return { ok: false, error: ERROR_NO_ESTA };
  await revalidarClub(clubId);
  return { ok: true };
}

/** Borra el elemento: también sale de los predios donde está puesto. */
export async function eliminarElementoPersonalizado(
  clubId: string,
  elementoId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeEditarElementosPersonalizados(await cargarSesion());
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("elemento_personalizado")
    .delete()
    .eq("id", elementoId)
    .eq("club_id", clubId)
    .select("id");
  if (error) return { ok: false, error: "No se pudo eliminar el elemento. Probá de nuevo." };
  if (data.length === 0) return { ok: false, error: ERROR_NO_ESTA };
  await revalidarClub(clubId);
  return { ok: true };
}
