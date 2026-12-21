"use server";

import { revalidatePath } from "next/cache";
import {
  actividadParaGuardar,
  MENSAJE_DEPORTE_NO_HABILITADO,
  MENSAJE_NOMBRE_ACTIVIDAD_REPETIDO,
  puedeCrearActividadEnDeporte,
  validarActividad,
  type ActividadInput,
} from "@/dominio/actividades";
import { resolucionAlRetirar } from "@/dominio/archivado";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { actividadesDelDeporte } from "../consultas/actividades";
import { formatosDelDeporte } from "../consultas/formatos";
import { conteosDeActividad } from "../consultas/historial";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { supabaseServidor } from "../supabase-servidor";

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

async function deporteHabilitado(
  clubId: string,
  deporteId: string,
): Promise<boolean> {
  const supabase = await supabaseServidor();
  const { data } = await supabase
    .from("club_deporte")
    .select("archivado_en")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  return puedeCrearActividadEnDeporte({
    enClub: data !== null,
    archivado: data?.archivado_en != null,
  });
}

export async function crearActividad(
  clubId: string,
  deporteId: string,
  input: ActividadInput,
): Promise<ResultadoConId> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "deportes.crear_editar",
  });
  if (permiso) return { ok: false, error: permiso };

  if (!(await deporteHabilitado(clubId, deporteId))) {
    return { ok: false, error: MENSAJE_DEPORTE_NO_HABILITADO };
  }

  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
  });
  if (archivado) return { ok: false, error: archivado };

  const [existentes, formatos] = await Promise.all([
    actividadesDelDeporte(clubId, deporteId),
    formatosDelDeporte(deporteId),
  ]);
  const mensaje = primerMensaje(
    validarActividad(input, {
      formatosDelDeporte: formatos,
      nombresExistentes: existentes.map((actividad) => actividad.nombre),
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const datos = actividadParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .insert({
      club_id: clubId,
      deporte_id: deporteId,
      nombre: datos.nombre,
      condicion: datos.condicion,
      formato_id: datos.formatoId,
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_ACTIVIDAD_REPETIDO };
    }
    return { ok: false, error: "No se pudo crear la actividad. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true, id: data.id };
}

export async function editarActividad(
  clubId: string,
  deporteId: string,
  actividadId: string,
  input: ActividadInput,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "deportes.crear_editar",
  });
  if (permiso) return { ok: false, error: permiso };

  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    actividadId,
  });
  if (archivado) return { ok: false, error: archivado };

  const [existentes, formatos] = await Promise.all([
    actividadesDelDeporte(clubId, deporteId),
    formatosDelDeporte(deporteId),
  ]);
  const actual = existentes.find((actividad) => actividad.id === actividadId);
  if (!actual) return { ok: false, error: "Esa actividad ya no está en el deporte." };

  const mensaje = primerMensaje(
    validarActividad(input, {
      formatosDelDeporte: formatos,
      nombresExistentes: existentes.map((actividad) => actividad.nombre),
      nombreActual: actual.nombre,
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const datos = actividadParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .update({
      nombre: datos.nombre,
      condicion: datos.condicion,
      formato_id: datos.formatoId,
    })
    .eq("id", actividadId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .select("id");
  if (error) {
    if (error.code === NOMBRE_REPETIDO) {
      return { ok: false, error: MENSAJE_NOMBRE_ACTIVIDAD_REPETIDO };
    }
    return { ok: false, error: "No se pudo guardar la actividad. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa actividad ya no está en el deporte." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

export async function borrarActividad(
  clubId: string,
  deporteId: string,
  actividadId: string,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "deportes.crear_editar",
  });
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const archivado = await mensajeSiArchivado(supabase, {
    clubId,
    deporteId,
    actividadId,
  });
  if (archivado) return { ok: false, error: archivado };

  const resolucion = resolucionAlRetirar(await conteosDeActividad(clubId, actividadId));
  if (resolucion === "archivar") {
    const { data, error } = await supabase
      .from("actividad")
      .update({ archivado_en: new Date().toISOString() })
      .eq("id", actividadId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .is("archivado_en", null)
      .select("id");
    if (error) return { ok: false, error: "No se pudo archivar la actividad. Probá de nuevo." };
    if (!data?.length) {
      return { ok: false, error: "Esa actividad ya no estaba en el deporte." };
    }
    await revalidar(clubId, deporteId);
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("actividad")
    .delete()
    .eq("id", actividadId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .select("id");
  if (error) {
    return { ok: false, error: "No se pudo borrar la actividad. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa actividad ya no estaba en el deporte." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}
