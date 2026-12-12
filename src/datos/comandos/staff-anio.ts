"use server";

import { revalidatePath } from "next/cache";
import { anioSoloLectura } from "@/dominio/division-anio";
import { errorSiNoPuedeAdministrarDivisiones } from "@/dominio/permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { MENSAJE_STAFF_SOLO_LECTURA } from "@/dominio/staff-anio";
import {
  BUCKET_FOTOS_STAFF,
  esClavePuestoStaff,
  MENSAJE_ASIGNACION_REPETIDA,
  resolverPersonaStaff,
  rutaFotoStaff,
  validarArchivoFotoStaff,
  validarAsignacionStaff,
  type ClavePuestoStaff,
  type EntradaAsignacionStaff,
  type FichaStaffInput,
} from "@/dominio/staff";
import { fichasStaffDelClub, sociosParaStaff } from "../consultas/staff-referencias";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { cargarSesion } from "../consultas/sesion";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenStaffAnio } from "../almacen-staff-anio";
import { materializarDivisionAnio } from "../division-anio";
import {
  asignarStaffEnDivisionAnio,
  quitarStaffEnDivisionAnio,
  traerStaffEnDivisionAnio,
} from "../staff-anio";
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

function esUnico(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === YA_ESTABA
  );
}

async function revalidar(clubId: string, deporteId: string, divisionId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones`);
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones/${divisionId}`);
  }
}

async function divisionDelDeporte(
  clubId: string,
  deporteId: string,
  divisionId: string,
): Promise<boolean> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select("id")
    .eq("id", divisionId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function personaResueltaAIds(
  clubId: string,
  resolucion: Exclude<ReturnType<typeof resolverPersonaStaff>, { tipo: "error" }>,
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

/** Asigna un puesto del staff en esa división-año (socio o ficha propia). */
export async function asignarStaffADivisionAnio(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  formData: FormData,
): Promise<ResultadoConId> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const anioEnCurso = new Date().getFullYear();
  if (anioSoloLectura(anio, anioEnCurso)) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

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

  if (!esClavePuestoStaff(puestoRaw)) {
    return { ok: false, error: "Elegí un puesto de la lista." };
  }
  const puesto: ClavePuestoStaff = puestoRaw;

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }

    const [socios, fichas] = await Promise.all([
      sociosParaStaff(clubId),
      fichasStaffDelClub(clubId),
    ]);
    const resolucion = resolverPersonaStaff(entrada, { socios, fichasStaff: fichas });
    if (resolucion.tipo === "error") return { ok: false, error: resolucion.error };

    const supabase = await supabaseServidor();
    await materializarDivisionAnio(
      { id: divisionId, clubId, deporteId },
      anio,
      almacenDivisionAnio(supabase),
    );
    const almacen = almacenStaffAnio(supabase);
    const anioAbierto = await almacen.buscarAnio(divisionId, anio);
    if (!anioAbierto) return { ok: false, error: "Esa división-año no está abierta." };

    const persona =
      resolucion.tipo === "socio"
        ? ({ tipo: "socio", socioId: resolucion.socioId } as const)
        : resolucion.tipo === "staff_existente"
          ? ({ tipo: "staff_persona", staffPersonaId: resolucion.staffPersonaId } as const)
          : null;
    if (persona) {
      const repetida = validarAsignacionStaff({
        puesto,
        persona,
        asignaciones: await almacen.listar(anioAbierto.id),
      });
      if (repetida) return { ok: false, error: repetida };
    }

    const ids = await personaResueltaAIds(clubId, resolucion, archivo);
    if (!ids.ok) return ids;

    const resultado = await asignarStaffEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso,
        puesto,
        persona: ids.socioId
          ? { tipo: "socio", socioId: ids.socioId }
          : { tipo: "staff_persona", staffPersonaId: ids.staffPersonaId! },
      },
      almacen,
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch (error) {
    if (esUnico(error)) return { ok: false, error: MENSAJE_ASIGNACION_REPETIDA };
    return { ok: false, error: "No se pudo asignar el staff. Probá de nuevo." };
  }
}

/** Quita un puesto de esa división-año. No borra la ficha ni el socio. */
export async function quitarStaffDeDivisionAnio(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  asignacionId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };
  if (anioSoloLectura(anio, new Date().getFullYear())) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const resultado = await quitarStaffEnDivisionAnio(
      {
        divisionId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        asignacionId,
      },
      almacenStaffAnio(await supabaseServidor()),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo quitar al integrante. Probá de nuevo." };
  }
}

/** Copia el staff del año anterior. No trae jugadores. */
export async function traerStaffDeDivisionAnio(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };
  if (anioSoloLectura(anio, new Date().getFullYear())) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return { ok: false, error: archivado };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const supabase = await supabaseServidor();
    await materializarDivisionAnio(
      { id: divisionId, clubId, deporteId },
      anio,
      almacenDivisionAnio(supabase),
    );
    const resultado = await traerStaffEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
      },
      almacenStaffAnio(supabase),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch (error) {
    if (esUnico(error)) return { ok: true };
    return { ok: false, error: "No se pudo traer el staff. Probá de nuevo." };
  }
}
