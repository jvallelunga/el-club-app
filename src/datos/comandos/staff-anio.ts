"use server";

import { revalidatePath } from "next/cache";
import { almacenAsignacionRoles } from "../almacen-asignacion-roles";
import {
  asignarRolPersona,
  revocarAsignacionPersona,
} from "../asignacion-roles";
import { listarRolesAsignables } from "../consultas/asignacion-roles";
import { claveRolDesdePuestoStaff, fechaHoyIso } from "@/dominio/asignacion-roles";
import { anioSoloLectura } from "@/dominio/division-anio";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { MENSAJE_STAFF_SOLO_LECTURA } from "@/dominio/staff-anio";
import {
  BUCKET_FOTOS_STAFF,
  esClavePuestoStaff,
  MENSAJE_ASIGNACION_REPETIDA,
  resolverPersonaStaff,
  rutaFotoStaff,
  validarArchivoFotoStaff,
  type EntradaAsignacionStaff,
  type FichaStaffInput,
} from "@/dominio/staff";
import { personasParaStaff } from "../consultas/staff-referencias";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { cargarSesion } from "../consultas/sesion";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenStaffAnio } from "../almacen-staff-anio";
import { materializarDivisionAnio } from "../division-anio";
import { traerStaffEnDivisionAnio } from "../staff-anio";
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
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/socios`);
  }
}

async function errorSiNoGestionaStaffEnDivision(
  clubId: string,
  divisionAnioId: string,
): Promise<string | null> {
  const { error } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_staff",
    divisionAnioId,
  });
  return error;
}

async function idDivisionAnio(
  clubId: string,
  divisionId: string,
  anio: number,
): Promise<string | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id")
    .eq("club_id", clubId)
    .eq("division_id", divisionId)
    .eq("anio", anio)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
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

async function personaResueltaAId(
  clubId: string,
  resolucion: Exclude<ReturnType<typeof resolverPersonaStaff>, { tipo: "error" }>,
  archivo: File | null,
): Promise<{ ok: true; personaId: string } | { ok: false; error: string }> {
  if (resolucion.tipo === "persona") {
    return { ok: true, personaId: resolucion.personaId };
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

  const { error } = await supabase.from("persona").insert({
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
    foto_bucket: fotoRuta ? "fotos-staff" : "fotos-socios",
  });
  if (error) {
    if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_STAFF).remove([fotoRuta]);
    if (error.code === YA_ESTABA) {
      return {
        ok: false,
        error: "Ya hay una persona con ese documento. Abrí su ficha en lugar de duplicarla.",
      };
    }
    return { ok: false, error: "No se pudo crear la persona. Probá de nuevo." };
  }
  return { ok: true, personaId: id };
}

/** Asigna un puesto del staff en esa división-año (socio o ficha propia). */
export async function asignarStaffADivisionAnio(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  formData: FormData,
): Promise<ResultadoConId> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_staff",
    enAlgunAlcance: true,
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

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
  if (modo === "persona" || modo === "socio") {
    entrada = {
      modo: "persona",
      personaId: String(formData.get("personaId") ?? formData.get("socioId") ?? ""),
      puesto: puestoRaw,
    };
  } else if (modo === "ficha") {
    entrada = {
      modo: "ficha",
      ficha: fichaDesdeFormData(formData),
      puesto: puestoRaw,
    };
  } else {
    return { ok: false, error: "Elegí una persona o cargá una ficha." };
  }

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }

    const personas = await personasParaStaff(clubId);
    const resolucion = resolverPersonaStaff(entrada, { personas });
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
    const fuera = await errorSiNoGestionaStaffEnDivision(clubId, anioAbierto.id);
    if (fuera) return { ok: false, error: fuera };

    const ids = await personaResueltaAId(clubId, resolucion, archivo);
    if (!ids.ok) return ids;

    let rolId = String(formData.get("rolId") ?? "");
    if (!rolId) {
      if (!esClavePuestoStaff(puestoRaw)) {
        return { ok: false, error: "Elegí un rol de la lista." };
      }
      const clave = claveRolDesdePuestoStaff(puestoRaw);
      const catalogo = await listarRolesAsignables(clubId);
      rolId = catalogo.find((r) => r.clave === clave)?.id ?? "";
    }
    if (!rolId) {
      return { ok: false, error: "Elegí un rol de la lista." };
    }

    const resultado = await asignarRolPersona(
      {
        clubId,
        personaId: ids.personaId,
        rolId,
        divisionAnioId: anioAbierto.id,
        alta: "",
        anioEnCurso,
        actorUsuarioId: sesion.usuarioId,
      },
      almacenAsignacionRoles(supabase),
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
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_staff",
    enAlgunAlcance: true,
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }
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
    const divisionAnioId = await idDivisionAnio(clubId, divisionId, anio);
    if (!divisionAnioId) {
      return { ok: false, error: "Esa división-año no está abierta." };
    }
    const fuera = await errorSiNoGestionaStaffEnDivision(clubId, divisionAnioId);
    if (fuera) return { ok: false, error: fuera };
    const supabase = await supabaseServidor();
    const { data: fila } = await supabase
      .from("asignacion_rol")
      .select("persona_id")
      .eq("id", asignacionId)
      .eq("club_id", clubId)
      .maybeSingle();
    if (!fila) {
      return { ok: false, error: "Esa asignación ya no está en este año." };
    }
    const resultado = await revocarAsignacionPersona(
      {
        clubId,
        personaId: fila.persona_id,
        asignacionId,
        baja: fechaHoyIso(),
        anioEnCurso: new Date().getFullYear(),
        actorUsuarioId: sesion.usuarioId,
      },
      almacenAsignacionRoles(supabase),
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
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_staff",
    enAlgunAlcance: true,
  });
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
    const divisionAnioId = await idDivisionAnio(clubId, divisionId, anio);
    if (!divisionAnioId) {
      return { ok: false, error: "Esa división-año no está abierta." };
    }
    const fuera = await errorSiNoGestionaStaffEnDivision(clubId, divisionAnioId);
    if (fuera) return { ok: false, error: fuera };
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
    const anioAbierto = await almacenStaffAnio(supabase).buscarAnio(divisionId, anio);
    if (anioAbierto) {
      const copiados = await almacenStaffAnio(supabase).listar(anioAbierto.id);
      const catalogo = await listarRolesAsignables(clubId);
      const sesion = await cargarSesion();
      if (sesion) {
        for (const fila of copiados) {
          const clave = claveRolDesdePuestoStaff(fila.puesto);
          const rol = catalogo.find((r) => r.clave === clave);
          if (!rol) continue;
          await asignarRolPersona(
            {
              clubId,
              personaId: fila.personaId,
              rolId: rol.id,
              divisionAnioId: anioAbierto.id,
              alta: "",
              anioEnCurso: anio,
              actorUsuarioId: sesion.usuarioId,
            },
            almacenAsignacionRoles(supabase),
          );
        }
      }
    }
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch (error) {
    if (esUnico(error)) return { ok: true };
    return { ok: false, error: "No se pudo traer el staff. Probá de nuevo." };
  }
}
