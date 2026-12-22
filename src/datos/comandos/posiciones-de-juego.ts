"use server";

import { revalidatePath } from "next/cache";
import {
  errorAlBorrarPosicion,
  errorSiNombreRepetido,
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

async function errorDePermiso(): Promise<string | null> {
  return errorSiNoPuedeAdministrarDeportes(await cargarSesion());
}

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
  const repetido = errorSiNombreRepetido(validado.nombre, actuales);
  if (repetido) return { ok: false, error: repetido };

  const supabase = await supabaseServidor();
  const { error: errorBase } = await supabase.from("posicion_de_juego").insert({
    deporte_id: deporteId,
    nombre: validado.nombre,
    orden: actuales.length + 1,
  });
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
  const repetido = errorSiNombreRepetido(validado.nombre, actuales, posicionId);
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

  const actuales = await listaDelDeporte(fila.deporte_id);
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

export async function ofrecerPosicionDeJuego(
  posicionId: string,
  ofrecida: boolean,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const { data, error: errorBase } = await supabase
    .from("posicion_de_juego")
    .update({ ofrecida, actualizado_en: new Date().toISOString() })
    .eq("id", posicionId)
    .select("id");
  if (errorBase || !data?.length) {
    return { ok: false, error: "No se pudo actualizar la posición de juego. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}

export async function borrarPosicionDeJuego(
  posicionId: string,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso();
  if (error) return { ok: false, error };

  const supabaseUso = await supabaseServidor();
  const [{ count, error: errorUso }, { count: enHistorial, error: errorHistorial }] =
    await Promise.all([
      supabaseUso
        .from("posicion_de_juego_persona")
        .select("posicion_id", { count: "exact", head: true })
        .eq("posicion_id", posicionId),
      supabaseUso
        .from("posicion_de_juego_persona_evento")
        .select("posicion_id", { count: "exact", head: true })
        .eq("posicion_id", posicionId),
    ]);
  if (errorUso || errorHistorial) {
    return { ok: false, error: "No se pudo borrar la posición de juego. Probá de nuevo." };
  }
  const bloqueo = errorAlBorrarPosicion({
    enUso: (count ?? 0) > 0,
    enHistorial: (enHistorial ?? 0) > 0,
  });
  if (bloqueo) return { ok: false, error: bloqueo };

  const supabase = await supabaseServidor();
  const { error: errorBase } = await supabase
    .from("posicion_de_juego")
    .delete()
    .eq("id", posicionId);
  if (errorBase) {
    return { ok: false, error: "No se pudo borrar la posición de juego. Probá de nuevo." };
  }

  revalidatePath(RUTA_DETALLE, "page");
  return { ok: true };
}
