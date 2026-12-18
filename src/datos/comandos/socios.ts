"use server";

import { revalidatePath } from "next/cache";
import type { Sexo } from "@/dominio/condicion";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  BUCKET_FOTOS_SOCIOS,
  rutaFotoSocio,
  validarAltaSocio,
  validarArchivoFoto,
  type AltaSocio,
} from "@/dominio/socios";
import { supabaseServidor } from "../supabase-servidor";

const YA_ESTABA = "23505";

function sexoDe(valor: FormDataEntryValue | null): AltaSocio["sexo"] {
  return valor === "M" || valor === "F" ? valor : "";
}

function archivoFoto(valor: FormDataEntryValue | null): File | null {
  if (!(valor instanceof File) || valor.size === 0) return null;
  return valor;
}

function altaDesdeFormData(formData: FormData): AltaSocio {
  return {
    nombre: String(formData.get("nombre") ?? ""),
    apellido: String(formData.get("apellido") ?? ""),
    documento: String(formData.get("documento") ?? ""),
    nacimiento: String(formData.get("nacimiento") ?? ""),
    sexo: sexoDe(formData.get("sexo")),
  };
}

async function revalidar(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/socios`);
    // Al borrar un socio, la cascada corta sus vínculos: «Jugadores (N)» baja.
    revalidatePath(`/c/${data.slug}/deportes`, "layout");
  }
}

export async function cargarSocio(
  clubId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "personas.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const alta = altaDesdeFormData(formData);
  const archivo = archivoFoto(formData.get("foto"));
  if (archivo) {
    const errorFoto = validarArchivoFoto(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
  }

  const supabase = await supabaseServidor();
  const { data: existentes, error: errorLista } = await supabase
    .from("persona")
    .select("documento")
    .eq("club_id", clubId);
  if (errorLista) return { ok: false, error: "No se pudieron leer las personas. Probá de nuevo." };

  const errores = validarAltaSocio(
    alta,
    (existentes ?? []).map((fila) => fila.documento),
  );
  const mensaje = Object.values(errores).find((texto) => texto);
  if (mensaje) return { ok: false, error: mensaje };
  if (alta.sexo !== "M" && alta.sexo !== "F") {
    return { ok: false, error: "Elegí masculino o femenino." };
  }
  const sexo: Sexo = alta.sexo;
  const id = crypto.randomUUID();
  let fotoRuta: string | null = null;
  if (archivo) {
    fotoRuta = rutaFotoSocio(clubId, id, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_SOCIOS)
      .upload(fotoRuta, archivo, { contentType: archivo.type, upsert: false });
    if (errorSubida) return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
  }

  const { error } = await supabase.from("persona").insert({
    id,
    club_id: clubId,
    nombre: alta.nombre.trim(),
    apellido: alta.apellido.trim(),
    documento: alta.documento.trim(),
    nacimiento: alta.nacimiento,
    sexo,
    foto_ruta: fotoRuta,
  });
  if (error) {
    if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_SOCIOS).remove([fotoRuta]);
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ya hay una persona con ese documento." };
    }
    return { ok: false, error: "No se pudo cargar la persona. Probá de nuevo." };
  }

  await revalidar(clubId);
  return { ok: true };
}

export async function editarSocio(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "personas.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const alta = altaDesdeFormData(formData);
  const archivo = archivoFoto(formData.get("foto"));
  const quitarFoto = String(formData.get("quitarFoto") ?? "") === "1";

  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("persona")
    .select("id, documento, foto_ruta")
    .eq("id", personaId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (errorActual) {
    return { ok: false, error: "No se pudo guardar la persona. Probá de nuevo." };
  }
  if (!actual) {
    return { ok: false, error: "Esa persona ya no está en el club." };
  }

  const { data: existentes, error: errorLista } = await supabase
    .from("persona")
    .select("documento")
    .eq("club_id", clubId);
  if (errorLista) {
    return { ok: false, error: "No se pudieron leer las personas. Probá de nuevo." };
  }

  const errores = validarAltaSocio(
    alta,
    (existentes ?? []).map((fila) => fila.documento),
    actual.documento,
  );
  const mensaje = Object.values(errores).find((texto) => texto);
  if (mensaje) return { ok: false, error: mensaje };
  if (alta.sexo !== "M" && alta.sexo !== "F") {
    return { ok: false, error: "Elegí masculino o femenino." };
  }
  const sexo: Sexo = alta.sexo;

  let fotoRuta: string | null | undefined = undefined;
  let rutaNueva: string | null = null;

  if (archivo) {
    const errorFoto = validarArchivoFoto(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
    rutaNueva = rutaFotoSocio(clubId, personaId, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_SOCIOS)
      .upload(rutaNueva, archivo, { contentType: archivo.type, upsert: true });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
    }
    fotoRuta = rutaNueva;
  } else if (quitarFoto) {
    fotoRuta = null;
  }

  const { data, error } = await supabase
    .from("persona")
    .update({
      nombre: alta.nombre.trim(),
      apellido: alta.apellido.trim(),
      documento: alta.documento.trim(),
      nacimiento: alta.nacimiento,
      sexo,
      ...(fotoRuta !== undefined ? { foto_ruta: fotoRuta } : {}),
    })
    .eq("id", personaId)
    .eq("club_id", clubId)
    .select("id");
  if (error) {
    if (rutaNueva) await supabase.storage.from(BUCKET_FOTOS_SOCIOS).remove([rutaNueva]);
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ya hay una persona con ese documento." };
    }
    return { ok: false, error: "No se pudo guardar la persona. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Esa persona ya no está en el club." };
  }

  if (
    (fotoRuta !== undefined || quitarFoto) &&
    actual.foto_ruta &&
    actual.foto_ruta !== fotoRuta
  ) {
    await supabase.storage.from(BUCKET_FOTOS_SOCIOS).remove([actual.foto_ruta]);
  }

  await revalidar(clubId);
  return { ok: true };
}

export async function borrarSocio(clubId: string, personaId: string): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "personas.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("persona")
    .delete()
    .eq("id", personaId)
    .eq("club_id", clubId)
    .select("foto_ruta");
  if (error) return { ok: false, error: "No se pudo borrar la persona. Probá de nuevo." };
  if (!data?.length) return { ok: false, error: "Esa persona ya no está en el club." };

  const fotoRuta = data[0]?.foto_ruta;
  if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_SOCIOS).remove([fotoRuta]);

  await revalidar(clubId);
  return { ok: true };
}
