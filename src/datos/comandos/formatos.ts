"use server";

import { revalidatePath } from "next/cache";
import {
  formatoParaGuardar,
  validarFormato,
  type FormatoInput,
} from "@/dominio/deportes";
import { errorSiNoPuedeAdministrarDeportes } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { formatosDelDeporte } from "../consultas/formatos";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const RUTA_DETALLE = "/super-admin/deportes/[deporteId]";
const NOMBRE_REPETIDO = "23505";
const MENSAJE_NOMBRE_REPETIDO = "Ya hay un formato con ese nombre en este deporte.";

async function errorDePermiso(): Promise<string | null> {
  return errorSiNoPuedeAdministrarDeportes(await cargarSesion());
}

function primerMensaje(
  errores: Record<string, string | undefined>,
): string | undefined {
  return Object.values(errores).find((valor): valor is string => Boolean(valor));
}

export async function crearFormato(
  deporteId: string,
  input: FormatoInput,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const mensaje = primerMensaje(validarFormato(input));
  if (mensaje) return { ok: false, error: mensaje };

  const actuales = await formatosDelDeporte(deporteId);
  const datos = formatoParaGuardar(input);
  const supabase = await supabaseServidor();
  const { error: errorBase } = await supabase.from("formato_deporte").insert({
    deporte_id: deporteId,
    nombre: datos.nombre,
    tipo_cancha: datos.tipoCancha,
    orden: actuales.length + 1,
  });
  if (errorBase) {
    if (errorBase.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_REPETIDO };
    }
    return { ok: false, error: "No se pudo crear el formato. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

export async function editarFormato(
  formatoId: string,
  input: FormatoInput,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const mensaje = primerMensaje(validarFormato(input));
  if (mensaje) return { ok: false, error: mensaje };

  const datos = formatoParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error: errorBase } = await supabase
    .from("formato_deporte")
    .update({
      nombre: datos.nombre,
      tipo_cancha: datos.tipoCancha,
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", formatoId)
    .select("id");
  if (errorBase) {
    if (errorBase.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_REPETIDO };
    }
    return { ok: false, error: "No se pudo guardar el formato. Probá de nuevo." };
  }
  if (!data?.length) return { ok: false, error: "Ese formato ya no está." };

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

export async function borrarFormato(formatoId: string): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const enUso = await supabase
    .from("actividad")
    .select("id")
    .eq("formato_id", formatoId)
    .limit(1);
  if (enUso.error) {
    return { ok: false, error: "No se pudo borrar el formato. Probá de nuevo." };
  }
  if (enUso.data?.length) {
    return { ok: false, error: "Hay actividades que usan este formato. Cambiá el formato de esas actividades antes de borrarlo." };
  }
  const { data, error: errorBase } = await supabase
    .from("formato_deporte")
    .delete()
    .eq("id", formatoId)
    .select("id");
  if (errorBase) {
    return { ok: false, error: "No se pudo borrar el formato. Probá de nuevo." };
  }
  if (!data?.length) return { ok: false, error: "Ese formato ya no estaba." };

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}
