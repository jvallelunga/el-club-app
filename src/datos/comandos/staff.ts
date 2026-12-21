"use server";

import { revalidatePath } from "next/cache";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  BUCKET_FOTOS_STAFF,
  fichaStaffParaGuardar,
  rutaFotoStaff,
  validarArchivoFotoStaff,
  validarFichaStaff,
  type FichaStaffInput,
} from "@/dominio/staff";
import { personasParaStaff } from "../consultas/staff-referencias";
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
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones`, "layout");
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/socios`);
  }
}

/** Edita los datos de una Persona del staff. */
export async function editarFichaStaff(
  clubId: string,
  deporteId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "divisiones_anio.gestionar_staff",
    enAlgunAlcance: true,
  });
  if (permiso) return { ok: false, error: permiso };

  const ficha = fichaDesdeFormData(formData);
  const archivo = archivoFoto(formData.get("foto"));
  const quitarFoto = String(formData.get("quitarFoto") ?? "") === "1";

  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("persona")
    .select("id, documento, foto_ruta, foto_bucket")
    .eq("id", personaId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (errorActual) {
    return { ok: false, error: "No se pudo guardar la ficha. Probá de nuevo." };
  }
  if (!actual) {
    return { ok: false, error: "Esa persona ya no está en el club." };
  }

  const personas = await personasParaStaff(clubId);
  const errores = validarFichaStaff(ficha, {
    documentosPersonas: personas.map((item) => item.documento),
    documentoActual: actual.documento,
  });
  const mensaje = Object.values(errores).find((texto) => texto);
  if (mensaje) return { ok: false, error: mensaje };

  const datos = fichaStaffParaGuardar(ficha);
  let fotoRuta: string | null | undefined = undefined;
  let rutaNueva: string | null = null;
  let fotoBucket: string | undefined;

  if (archivo) {
    const errorFoto = validarArchivoFotoStaff(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
    rutaNueva = rutaFotoStaff(clubId, personaId, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_STAFF)
      .upload(rutaNueva, archivo, { contentType: archivo.type, upsert: true });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
    }
    fotoRuta = rutaNueva;
    fotoBucket = "fotos-staff";
  } else if (quitarFoto) {
    fotoRuta = null;
  }

  const { data, error } = await supabase
    .from("persona")
    .update({
      nombre: datos.nombre,
      apellido: datos.apellido,
      documento: datos.documento,
      nacimiento: datos.nacimiento,
      sexo: datos.sexo,
      email: datos.email,
      telefono: datos.telefono,
      ...(fotoRuta !== undefined ? { foto_ruta: fotoRuta } : {}),
      ...(fotoBucket ? { foto_bucket: fotoBucket } : {}),
    })
    .eq("id", personaId)
    .eq("club_id", clubId)
    .select("id");
  if (error) {
    if (rutaNueva) await supabase.storage.from(BUCKET_FOTOS_STAFF).remove([rutaNueva]);
    if (error.code === YA_ESTABA) {
      return {
        ok: false,
        error: "Ya hay una persona con ese documento. Abrí su ficha en lugar de duplicarla.",
      };
    }
    return { ok: false, error: "No se pudo guardar la ficha. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa persona ya no está en el club." };
  }

  if (
    (fotoRuta !== undefined || quitarFoto) &&
    actual.foto_ruta &&
    actual.foto_ruta !== fotoRuta
  ) {
    const bucket = actual.foto_bucket || BUCKET_FOTOS_STAFF;
    await supabase.storage.from(bucket).remove([actual.foto_ruta]);
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}
