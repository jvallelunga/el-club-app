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
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { resolucionAlRetirar } from "@/dominio/archivado";
import { conteosDeDivision } from "../consultas/historial";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { supabaseServidor } from "../supabase-servidor";

/** Violación de unicidad de Postgres: nombre repetido en la actividad. */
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
  actividadId?: string,
): Promise<Division[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("division")
    .select("id, club_id, deporte_id, actividad_id, nombre, orden, condicion, archivado_en")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (actividadId) consulta = consulta.eq("actividad_id", actividadId);
  const { data, error } = await consulta;
  if (error) throw error;
  return ordenarDivisiones(
    (data ?? []).map((fila) => {
      const condicion = validarCondicion(fila.condicion);
      return {
        id: fila.id,
        clubId: fila.club_id,
        deporteId: fila.deporte_id,
        actividadId: fila.actividad_id,
        nombre: fila.nombre,
        orden: fila.orden,
        condicion: condicion.ok ? condicion.condicion : CONDICION_VACIA,
        archivada: fila.archivado_en !== null,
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
  actividadId: string,
  input: DivisionInput,
): Promise<ResultadoConId> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "deportes.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const archivado = await mensajeSiArchivado(supabase, { clubId, deporteId, actividadId });
  if (archivado) return { ok: false, error: archivado };

  const actividad = await supabase
    .from("actividad")
    .select("id")
    .eq("id", actividadId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (actividad.error || !actividad.data) {
    return { ok: false, error: "Esa actividad ya no está en el deporte." };
  }

  const existentes = await listarParaDominio(clubId, deporteId, actividadId);
  const mensaje = primerMensaje(
    validarDivision(input, {
      nombresExistentes: existentes.map((division) => division.nombre),
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const datos = divisionParaGuardar(input);
  const { data, error } = await supabase
    .from("division")
    .insert({
      club_id: clubId,
      deporte_id: deporteId,
      actividad_id: actividadId,
      nombre: datos.nombre,
      condicion: datos.condicion,
      orden: siguienteOrden(existentes.filter((division) => !division.archivada)),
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
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "deportes.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  const existentes = await listarParaDominio(clubId, deporteId);
  const actual = existentes.find((division) => division.id === divisionId);
  if (!actual) return { ok: false, error: "Esa división ya no está en el deporte." };

  const deLaActividad = existentes.filter(
    (division) => division.actividadId === actual.actividadId,
  );
  const mensaje = primerMensaje(
    validarDivision(input, {
      nombresExistentes: deLaActividad.map((division) => division.nombre),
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
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "deportes.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const archivado = await mensajeSiArchivado(supabase, { clubId, deporteId, divisionId });
  if (archivado) return { ok: false, error: archivado };

  const actuales = await listarParaDominio(clubId, deporteId);
  const actual = actuales.find((division) => division.id === divisionId);
  if (!actual) return { ok: false, error: "Esa división ya no estaba en el deporte." };

  const resolucion = resolucionAlRetirar(await conteosDeDivision(clubId, divisionId));
  if (resolucion === "archivar") {
    const { data, error } = await supabase
      .from("division")
      .update({ archivado_en: new Date().toISOString() })
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .is("archivado_en", null)
      .select("id");
    if (error) return { ok: false, error: "No se pudo archivar la división. Probá de nuevo." };
    if (!data?.length) {
      return { ok: false, error: "Esa división ya no estaba en el deporte." };
    }
    await revalidar(clubId, deporteId);
    return { ok: true };
  }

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

  const restantes = renumerarDivisiones(
    (await listarParaDominio(clubId, deporteId, actual.actividadId)).filter(
      (division) => !division.archivada,
    ),
  );
  const errorOrden = await persistirOrdenes(clubId, deporteId, restantes);
  if (errorOrden) return { ok: false, error: errorOrden };

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/** Sube (−1) o baja (+1) una división en la lista de su actividad. */
export async function reordenarDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  delta: -1 | 1,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "deportes.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  const todas = await listarParaDominio(clubId, deporteId);
  const actual = todas.find((division) => division.id === divisionId);
  if (!actual || actual.archivada) {
    return { ok: false, error: "Esa división ya no está en el deporte." };
  }

  const actuales = todas.filter(
    (division) => division.actividadId === actual.actividadId && !division.archivada,
  );
  const reordenadas = moverDivision(actuales, divisionId, delta);
  const errorOrden = await persistirOrdenes(clubId, deporteId, reordenadas);
  if (errorOrden) return { ok: false, error: errorOrden };

  await revalidar(clubId, deporteId);
  return { ok: true };
}
