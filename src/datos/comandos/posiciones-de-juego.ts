"use server";

import { revalidatePath } from "next/cache";
import {
  altaDePosicion,
  errorAlRenombrarPosicion,
  ordenAlFinal,
  posicionesVigentes,
  reordenarPosiciones,
  validarNombrePosicion,
  type PosicionDeJuego,
} from "@/dominio/posiciones-de-juego";
import { errorSiNoPuedeAdministrarDeportes } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { cargarSesion } from "../consultas/sesion";
import { posicionesPorDeporte } from "../consultas/posiciones-de-juego";
import { supabaseServidor } from "../supabase-servidor";

const RUTA_DETALLE = "/super-admin/deportes/[deporteId]";
const NOMBRE_REPETIDO = "23505";
const EN_USO = "23503";

async function errorDePermiso(): Promise<string | null> {
  return errorSiNoPuedeAdministrarDeportes(await cargarSesion());
}

/** Incluye las eliminadas que alguien tiene (`ofrecida: false`). */
async function listaDelDeporte(deporteId: string): Promise<PosicionDeJuego[]> {
  const mapa = await posicionesPorDeporte();
  return mapa[deporteId] ?? [];
}

export async function crearPosicionDeJuego(
  deporteId: string,
  nombre: string,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const validado = validarNombrePosicion(nombre);
  if (!validado.ok) return { ok: false, error: validado.error };

  const actuales = await listaDelDeporte(deporteId);
  const alta = altaDePosicion(validado.nombre, actuales);
  if (alta.tipo === "error") return { ok: false, error: alta.error };

  const supabase = await supabaseServidor();
  const datos = {
    nombre: validado.nombre,
    orden: ordenAlFinal(posicionesVigentes(actuales)),
  };
  const { error: errorBase } =
    alta.tipo === "recuperar"
      ? await supabase
          .from("posicion_de_juego")
          .update({ ...datos, ofrecida: true, actualizado_en: new Date().toISOString() })
          .eq("id", alta.id)
      : await supabase.from("posicion_de_juego").insert({ deporte_id: deporteId, ...datos });
  if (errorBase) {
    if (errorBase.code === NOMBRE_REPETIDO) {
      return {
        ok: false,
        error: "Ya hay una posición de juego con ese nombre en este deporte.",
      };
    }
    return { ok: false, error: "No se pudo sumar la posición de juego. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

export async function renombrarPosicionDeJuego(
  posicionId: string,
  nombre: string,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const validado = validarNombrePosicion(nombre);
  if (!validado.ok) return { ok: false, error: validado.error };

  const supabase = await supabaseServidor();
  const { data: fila, error: errorLee } = await supabase
    .from("posicion_de_juego")
    .select("id, deporte_id")
    .eq("id", posicionId)
    .maybeSingle();
  if (errorLee || !fila) {
    return { ok: false, error: "Esa posición de juego ya no está." };
  }

  const actuales = await listaDelDeporte(fila.deporte_id);
  const repetido = errorAlRenombrarPosicion(validado.nombre, actuales, posicionId);
  if (repetido) return { ok: false, error: repetido };

  const { error: errorBase } = await supabase
    .from("posicion_de_juego")
    .update({
      nombre: validado.nombre,
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", posicionId);
  if (errorBase) {
    if (errorBase.code === NOMBRE_REPETIDO) {
      return {
        ok: false,
        error: "Ya hay una posición de juego con ese nombre en este deporte.",
      };
    }
    return { ok: false, error: "No se pudo renombrar la posición de juego. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

export async function reordenarPosicionDeJuego(
  posicionId: string,
  hacia: number,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const { data: fila, error: errorLee } = await supabase
    .from("posicion_de_juego")
    .select("id, deporte_id")
    .eq("id", posicionId)
    .maybeSingle();
  if (errorLee || !fila) {
    return { ok: false, error: "Esa posición de juego ya no está." };
  }

  const actuales = posicionesVigentes(await listaDelDeporte(fila.deporte_id));
  const nuevas = reordenarPosiciones(actuales, posicionId, hacia);
  for (const posicion of nuevas) {
    const { error: errorBase } = await supabase
      .from("posicion_de_juego")
      .update({ orden: posicion.orden, actualizado_en: new Date().toISOString() })
      .eq("id", posicion.id);
    if (errorBase) {
      return { ok: false, error: "No se pudo reordenar. Probá de nuevo." };
    }
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

/**
 * Borra la posición. Si alguien la tiene, o quedó en el historial o en una
 * rutina, la base no deja borrarla: ahí sale del catálogo y lo demás se conserva.
 */
export async function borrarPosicionDeJuego(
  posicionId: string,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  let { error: errorBase } = await supabase
    .from("posicion_de_juego")
    .delete()
    .eq("id", posicionId);
  if (errorBase?.code === EN_USO) {
    ({ error: errorBase } = await supabase
      .from("posicion_de_juego")
      .update({ ofrecida: false, actualizado_en: new Date().toISOString() })
      .eq("id", posicionId));
  }
  if (errorBase) {
    return { ok: false, error: "No se pudo eliminar la posición de juego. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}
