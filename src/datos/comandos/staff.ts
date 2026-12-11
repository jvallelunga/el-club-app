"use server";

import { revalidatePath } from "next/cache";
import { errorSiNoPuedeAdministrarDivisiones } from "@/dominio/permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  BUCKET_FOTOS_STAFF,
  esClavePuestoStaff,
  fichaStaffParaGuardar,
  MENSAJE_ASIGNACION_REPETIDA,
  resolverPersonaStaff,
  rutaFotoStaff,
  validarArchivoFotoStaff,
  validarAsignacionStaff,
  validarFichaStaff,
  type AsignacionExistente,
  type ClavePuestoStaff,
  type EntradaAsignacionStaff,
  type FichaStaffInput,
} from "@/dominio/staff";
import {
  fichasStaffDelClub,
  sociosParaStaff,
} from "../consultas/staff";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const YA_ESTABA = "23505";

function sexoDe(valor: FormDataEntryValue | null): FichaStaffInput["sexo"] {
  return valor === "M" || valor === "F" ? valor : "";
}

function archivoFoto(valor: FormDataEntryValue | null): File | null {
  if (!(valor instanceof File) || valor.size === 0) return null;
  return valor;
}

function fichaDesdeFormData(formData: FormData): FichaStaffInput {
  return {
    nombre: String(formData.get("nombre") ?? ""),
    apellido: String(formData.get("apellido") ?? ""),
    documento: String(formData.get("documento") ?? ""),
    nacimiento: String(formData.get("nacimiento") ?? ""),
    sexo: sexoDe(formData.get("sexo")),
    email: String(formData.get("email") ?? ""),
    telefono: String(formData.get("telefono") ?? ""),
  };
}

async function revalidar(clubId: string, deporteId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones`);
  }
}

async function asignacionesDeLaDivision(
  clubId: string,
  divisionId: string,
): Promise<AsignacionExistente[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("staff_division")
    .select("puesto, socio_id, staff_persona_id")
    .eq("club_id", clubId)
    .eq("division_id", divisionId);
  if (error) throw error;
  return (data ?? []).flatMap((fila) => {
    if (!esClavePuestoStaff(fila.puesto)) return [];
    return [
      {
        puesto: fila.puesto,
        socioId: fila.socio_id,
        staffPersonaId: fila.staff_persona_id,
      },
    ];
  });
}

async function personaResueltaAIds(
  clubId: string,
  resolucion: Exclude<
    ReturnType<typeof resolverPersonaStaff>,
    { tipo: "error" }
  >,
  archivo: File | null,
): Promise<
  | { ok: true; socioId: string | null; staffPersonaId: string | null }
  | { ok: false; error: string }
> {
  if (resolucion.tipo === "socio") {
    return { ok: true, socioId: resolucion.socioId, staffPersonaId: null };
  }
  if (resolucion.tipo === "staff_existente") {
    return { ok: true, socioId: null, staffPersonaId: resolucion.staffPersonaId };
  }

  const supabase = await supabaseServidor();
  const id = crypto.randomUUID();
  let fotoRuta: string | null = null;
  if (archivo) {
    const errorFoto = validarArchivoFotoStaff(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
    fotoRuta = rutaFotoStaff(clubId, id, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_STAFF)
      .upload(fotoRuta, archivo, { contentType: archivo.type, upsert: false });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
    }
  }

  const { error } = await supabase.from("staff_persona").insert({
    id,
    club_id: clubId,
    nombre: resolucion.ficha.nombre,
    apellido: resolucion.ficha.apellido,
    documento: resolucion.ficha.documento,
    nacimiento: resolucion.ficha.nacimiento,
    sexo: resolucion.ficha.sexo,
    email: resolucion.ficha.email,
    telefono: resolucion.ficha.telefono,
    foto_ruta: fotoRuta,
  });
  if (error) {
    if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_STAFF).remove([fotoRuta]);
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ya hay alguien del staff con ese documento." };
    }
    return { ok: false, error: "No se pudo crear la ficha. Probá de nuevo." };
  }
  return { ok: true, socioId: null, staffPersonaId: id };
}

/** Asigna un integrante del staff a una división (socio o ficha propia). */
export async function asignarStaffADivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const puestoRaw = String(formData.get("puesto") ?? "");
  const modo = String(formData.get("modo") ?? "");
  const archivo = archivoFoto(formData.get("foto"));

  let entrada: EntradaAsignacionStaff;
  if (modo === "socio") {
    entrada = {
      modo: "socio",
      socioId: String(formData.get("socioId") ?? ""),
      puesto: puestoRaw,
    };
  } else if (modo === "ficha") {
    entrada = {
      modo: "ficha",
      ficha: fichaDesdeFormData(formData),
      puesto: puestoRaw,
    };
  } else {
    return { ok: false, error: "Elegí un socio o cargá una ficha." };
  }

  const [socios, fichas, asignaciones] = await Promise.all([
    sociosParaStaff(clubId),
    fichasStaffDelClub(clubId),
    asignacionesDeLaDivision(clubId, divisionId),
  ]);

  const resolucion = resolverPersonaStaff(entrada, {
    socios,
    fichasStaff: fichas,
  });
  if (resolucion.tipo === "error") return { ok: false, error: resolucion.error };

  const persona =
    resolucion.tipo === "socio"
      ? ({ tipo: "socio", socioId: resolucion.socioId } as const)
      : resolucion.tipo === "staff_existente"
        ? ({
            tipo: "staff_persona",
            staffPersonaId: resolucion.staffPersonaId,
          } as const)
        : null;

  // ficha_nueva se valida al insertar; para repetición usamos ids tras crear.
  if (persona) {
    const repetida = validarAsignacionStaff({
      puesto: puestoRaw,
      persona,
      asignaciones,
    });
    if (repetida) return { ok: false, error: repetida };
  }

  if (!esClavePuestoStaff(puestoRaw)) {
    return { ok: false, error: "Elegí un puesto de la lista." };
  }
  const puesto: ClavePuestoStaff = puestoRaw;

  const ids = await personaResueltaAIds(clubId, resolucion, archivo);
  if (!ids.ok) return ids;

  if (!persona) {
    const repetida = validarAsignacionStaff({
      puesto,
      persona: {
        tipo: "staff_persona",
        staffPersonaId: ids.staffPersonaId!,
      },
      asignaciones,
    });
    if (repetida) return { ok: false, error: repetida };
  }

  const supabase = await supabaseServidor();
  const { data: division, error: errorDiv } = await supabase
    .from("division")
    .select("id")
    .eq("id", divisionId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (errorDiv) {
    return { ok: false, error: "No se pudo asignar el staff. Probá de nuevo." };
  }
  if (!division) {
    return { ok: false, error: "Esa división ya no está en el deporte." };
  }

  const { data, error } = await supabase
    .from("staff_division")
    .insert({
      club_id: clubId,
      division_id: divisionId,
      puesto,
      socio_id: ids.socioId,
      staff_persona_id: ids.staffPersonaId,
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === YA_ESTABA) {
      return { ok: false, error: MENSAJE_ASIGNACION_REPETIDA };
    }
    return { ok: false, error: "No se pudo asignar el staff. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true, id: data.id };
}

/** Quita una asignación de staff de la división (no borra la ficha ni el socio). */
export async function quitarStaffDeDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  asignacionId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("staff_division")
    .delete()
    .eq("id", asignacionId)
    .eq("club_id", clubId)
    .eq("division_id", divisionId)
    .select("id");
  if (error) {
    return { ok: false, error: "No se pudo quitar al integrante. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa asignación ya no está en la división." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/** Edita la ficha propia de alguien del staff (no socios). */
export async function editarFichaStaff(
  clubId: string,
  deporteId: string,
  staffPersonaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const ficha = fichaDesdeFormData(formData);
  const archivo = archivoFoto(formData.get("foto"));
  const quitarFoto = String(formData.get("quitarFoto") ?? "") === "1";

  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("staff_persona")
    .select("id, documento, foto_ruta")
    .eq("id", staffPersonaId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (errorActual) {
    return { ok: false, error: "No se pudo guardar la ficha. Probá de nuevo." };
  }
  if (!actual) {
    return { ok: false, error: "Esa ficha ya no está en el club." };
  }

  const [socios, fichas] = await Promise.all([
    sociosParaStaff(clubId),
    fichasStaffDelClub(clubId),
  ]);
  const errores = validarFichaStaff(ficha, {
    documentosStaff: fichas.map((item) => item.documento),
    documentosSocios: socios.map((item) => item.documento),
    documentoActual: actual.documento,
  });
  const mensaje = Object.values(errores).find((texto) => texto);
  if (mensaje) return { ok: false, error: mensaje };

  const datos = fichaStaffParaGuardar(ficha);
  let fotoRuta: string | null | undefined = undefined;
  let rutaNueva: string | null = null;

  if (archivo) {
    const errorFoto = validarArchivoFotoStaff(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
    rutaNueva = rutaFotoStaff(clubId, staffPersonaId, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_STAFF)
      .upload(rutaNueva, archivo, { contentType: archivo.type, upsert: true });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
    }
    fotoRuta = rutaNueva;
  } else if (quitarFoto) {
    fotoRuta = null;
  }

  const { data, error } = await supabase
    .from("staff_persona")
    .update({
      nombre: datos.nombre,
      apellido: datos.apellido,
      documento: datos.documento,
      nacimiento: datos.nacimiento,
      sexo: datos.sexo,
      email: datos.email,
      telefono: datos.telefono,
      ...(fotoRuta !== undefined ? { foto_ruta: fotoRuta } : {}),
    })
    .eq("id", staffPersonaId)
    .eq("club_id", clubId)
    .select("id");
  if (error) {
    if (rutaNueva) await supabase.storage.from(BUCKET_FOTOS_STAFF).remove([rutaNueva]);
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ya hay alguien del staff con ese documento." };
    }
    return { ok: false, error: "No se pudo guardar la ficha. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa ficha ya no está en el club." };
  }

  if (
    (fotoRuta !== undefined || quitarFoto) &&
    actual.foto_ruta &&
    actual.foto_ruta !== fotoRuta
  ) {
    await supabase.storage.from(BUCKET_FOTOS_STAFF).remove([actual.foto_ruta]);
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}
