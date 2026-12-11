"use server";

import { revalidatePath } from "next/cache";
import {
  divisionParaGuardar,
  MENSAJE_NOMBRE_DIVISION_REPETIDO,
  moverDivision,
  ordenarDivisiones,
  renumerarDivisiones,
  siguienteOrden,
  validarDivision,
  type Division,
  type DivisionInput,
} from "@/dominio/divisiones";
import { CONDICION_VACIA, validarCondicion } from "@/dominio/condicion";
import { errorSiNoPuedeAdministrarDivisiones } from "@/dominio/permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

/** Violación de unicidad de Postgres: nombre repetido en el deporte del club. */
const NOMBRE_REPETIDO = "23505";

async function revalidar(clubId: string, deporteId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes`);
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones`);
  }
}

function primerMensaje(
  errores: Record<string, string | undefined>,
): string | undefined {
  return Object.values(errores).find((valor): valor is string => Boolean(valor));
}

async function listarParaDominio(
  clubId: string,
  deporteId: string,
): Promise<Division[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select("id, club_id, deporte_id, nombre, orden, condicion")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (error) throw error;
  return ordenarDivisiones(
    (data ?? []).map((fila) => {
      const condicion = validarCondicion(fila.condicion);
      return {
        id: fila.id,
        clubId: fila.club_id,
        deporteId: fila.deporte_id,
        nombre: fila.nombre,
        orden: fila.orden,
        condicion: condicion.ok ? condicion.condicion : CONDICION_VACIA,
      };
    }),
  );
}

async function persistirOrdenes(
  clubId: string,
  deporteId: string,
  divisiones: readonly Division[],
): Promise<string | null> {
  const supabase = await supabaseServidor();
  for (const division of divisiones) {
    const { error } = await supabase
      .from("division")
      .update({ orden: division.orden })
      .eq("id", division.id)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId);
    if (error) return "No se pudo reordenar. Probá de nuevo.";
  }
  return null;
}

export async function crearDivision(
  clubId: string,
  deporteId: string,
  input: DivisionInput,
): Promise<ResultadoConId> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const existentes = await listarParaDominio(clubId, deporteId);
  const mensaje = primerMensaje(
    validarDivision(input, {
      nombresExistentes: existentes.map((division) => division.nombre),
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const datos = divisionParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .insert({
      club_id: clubId,
      deporte_id: deporteId,
      nombre: datos.nombre,
      condicion: datos.condicion,
      orden: siguienteOrden(existentes),
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_DIVISION_REPETIDO };
    }
    return { ok: false, error: "No se pudo crear la división. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true, id: data.id };
}

export async function editarDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  input: DivisionInput,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const existentes = await listarParaDominio(clubId, deporteId);
  const actual = existentes.find((division) => division.id === divisionId);
  if (!actual) return { ok: false, error: "Esa división ya no está en el deporte." };

  const mensaje = primerMensaje(
    validarDivision(input, {
      nombresExistentes: existentes.map((division) => division.nombre),
      nombreActual: actual.nombre,
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const datos = divisionParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .update({ nombre: datos.nombre, condicion: datos.condicion })
    .eq("id", divisionId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .select("id");
  if (error) {
    if (error.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_DIVISION_REPETIDO };
    }
    return { ok: false, error: "No se pudo guardar la división. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa división ya no está en el deporte." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

export async function borrarDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .delete()
    .eq("id", divisionId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .select("id");
  if (error) {
    return { ok: false, error: "No se pudo borrar la división. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa división ya no estaba en el deporte." };
  }

  const restantes = renumerarDivisiones(await listarParaDominio(clubId, deporteId));
  const errorOrden = await persistirOrdenes(clubId, deporteId, restantes);
  if (errorOrden) return { ok: false, error: errorOrden };

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/** Sube (−1) o baja (+1) una división en la lista del deporte del club. */
export async function reordenarDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  delta: -1 | 1,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const actuales = await listarParaDominio(clubId, deporteId);
  if (!actuales.some((division) => division.id === divisionId)) {
    return { ok: false, error: "Esa división ya no está en el deporte." };
  }

  const reordenadas = moverDivision(actuales, divisionId, delta);
  const errorOrden = await persistirOrdenes(clubId, deporteId, reordenadas);
  if (errorOrden) return { ok: false, error: errorOrden };

  await revalidar(clubId, deporteId);
  return { ok: true };
}
