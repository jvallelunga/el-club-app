"use server";

import { revalidatePath } from "next/cache";
import type { Sexo } from "@/dominio/condicion";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import {
  BUCKET_FOTOS_PERSONAS,
  MENSAJE_DOCUMENTO_EXISTENTE,
  rutaFotoPersona,
  validarAltaPersona,
  validarArchivoFoto,
  validarBajaMembresia,
  validarReAltaMembresia,
  type AltaPersona,
  type PeriodoMembresia,
} from "@/dominio/personas";
import type { ResultadoSimple } from "@/dominio/resultado";
import { supabaseServidor } from "../supabase-servidor";

const YA_ESTABA = "23505";

function sexoDe(valor: FormDataEntryValue | null): AltaPersona["sexo"] {
  return valor === "M" || valor === "F" ? valor : "";
}

function archivoFoto(valor: FormDataEntryValue | null): File | null {
  if (!(valor instanceof File) || valor.size === 0) return null;
  return valor;
}

function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function altaDesdeFormData(formData: FormData): AltaPersona {
  const comoSocioRaw = String(formData.get("comoSocio") ?? "1");
  const comoSocio = comoSocioRaw === "1" || comoSocioRaw === "true" || comoSocioRaw === "socio";
  return {
    nombre: String(formData.get("nombre") ?? ""),
    apellido: String(formData.get("apellido") ?? ""),
    documento: String(formData.get("documento") ?? ""),
    nacimiento: String(formData.get("nacimiento") ?? ""),
    sexo: sexoDe(formData.get("sexo")),
    email: String(formData.get("email") ?? ""),
    telefono: String(formData.get("telefono") ?? ""),
    comoSocio,
    fechaAlta: String(formData.get("fechaAlta") ?? (comoSocio ? hoyIso() : "")),
  };
}

async function revalidar(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/socios`);
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/deportes`, "layout");
  }
}

async function periodosDePersona(
  clubId: string,
  personaId: string,
): Promise<PeriodoMembresia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("membresia_socio")
    .select("id, alta, baja, motivo_baja")
    .eq("club_id", clubId)
    .eq("persona_id", personaId)
    .order("alta");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    alta: fila.alta,
    baja: fila.baja,
    motivoBaja: fila.motivo_baja,
  }));
}

export async function cargarPersona(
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
  if (errorLista) {
    return { ok: false, error: "No se pudieron leer las personas. Probá de nuevo." };
  }

  const errores = validarAltaPersona(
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
    fotoRuta = rutaFotoPersona(clubId, id, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_PERSONAS)
      .upload(fotoRuta, archivo, { contentType: archivo.type, upsert: false });
    if (errorSubida) return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
  }

  const email = alta.email.trim() || null;
  const telefono = alta.telefono.trim() || null;

  const { error } = await supabase.from("persona").insert({
    id,
    club_id: clubId,
    nombre: alta.nombre.trim(),
    apellido: alta.apellido.trim(),
    documento: alta.documento.trim(),
    nacimiento: alta.nacimiento,
    sexo,
    email,
    telefono,
    foto_ruta: fotoRuta,
    foto_bucket: "fotos-socios",
  });
  if (error) {
    if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_PERSONAS).remove([fotoRuta]);
    if (error.code === YA_ESTABA) {
      return { ok: false, error: MENSAJE_DOCUMENTO_EXISTENTE };
    }
    return { ok: false, error: "No se pudo cargar la persona. Probá de nuevo." };
  }

  if (alta.comoSocio) {
    const { error: errorPeriodo } = await supabase.from("membresia_socio").insert({
      club_id: clubId,
      persona_id: id,
      alta: alta.fechaAlta || hoyIso(),
    });
    if (errorPeriodo) {
      await supabase.from("persona").delete().eq("id", id);
      if (fotoRuta) await supabase.storage.from(BUCKET_FOTOS_PERSONAS).remove([fotoRuta]);
      return { ok: false, error: "No se pudo registrar la membresía. Probá de nuevo." };
    }
  }

  await revalidar(clubId);
  return { ok: true };
}

export async function editarPersona(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({ clubId, codigo: "personas.crear_editar" });
  if (permiso) return { ok: false, error: permiso };

  const alta = {
    ...altaDesdeFormData(formData),
    comoSocio: false,
    fechaAlta: "",
  };
  const archivo = archivoFoto(formData.get("foto"));
  if (archivo) {
    const errorFoto = validarArchivoFoto(archivo.type, archivo.size);
    if (errorFoto) return { ok: false, error: errorFoto };
  }

  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("persona")
    .select("id, documento, foto_ruta, foto_bucket")
    .eq("id", personaId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (errorActual || !actual) {
    return { ok: false, error: "Esa persona ya no está en el club." };
  }

  const { data: existentes, error: errorLista } = await supabase
    .from("persona")
    .select("documento")
    .eq("club_id", clubId);
  if (errorLista) {
    return { ok: false, error: "No se pudieron leer las personas. Probá de nuevo." };
  }

  const errores = validarAltaPersona(
    alta,
    (existentes ?? []).map((fila) => fila.documento),
    actual.documento,
  );
  const mensaje = Object.values(errores).find((texto) => texto);
  if (mensaje) return { ok: false, error: mensaje };
  if (alta.sexo !== "M" && alta.sexo !== "F") {
    return { ok: false, error: "Elegí masculino o femenino." };
  }

  let fotoRuta: string | undefined;
  if (archivo) {
    fotoRuta = rutaFotoPersona(clubId, personaId, archivo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS_PERSONAS)
      .upload(fotoRuta, archivo, { contentType: archivo.type, upsert: true });
    if (errorSubida) return { ok: false, error: "No se pudo subir la foto. Probá de nuevo." };
  }

  const { error } = await supabase
    .from("persona")
    .update({
      nombre: alta.nombre.trim(),
      apellido: alta.apellido.trim(),
      documento: alta.documento.trim(),
      nacimiento: alta.nacimiento,
      sexo: alta.sexo,
      email: alta.email.trim() || null,
      telefono: alta.telefono.trim() || null,
      ...(fotoRuta
        ? { foto_ruta: fotoRuta, foto_bucket: "fotos-socios" }
        : {}),
    })
    .eq("id", personaId)
    .eq("club_id", clubId);
  if (error) {
    if (error.code === YA_ESTABA) return { ok: false, error: MENSAJE_DOCUMENTO_EXISTENTE };
    return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  }

  await revalidar(clubId);
  return { ok: true };
}

export async function registrarBajaSocio(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "personas.gestionar_membresia",
  });
  if (permiso) return { ok: false, error: permiso };

  const fechaBaja = String(formData.get("fechaBaja") ?? hoyIso());
  const motivo = String(formData.get("motivo") ?? "").trim() || null;

  try {
    const periodos = await periodosDePersona(clubId, personaId);
    const error = validarBajaMembresia(periodos, fechaBaja);
    if (error) return { ok: false, error };

    const activo = periodos.find((p) => p.baja === null);
    if (!activo) return { ok: false, error: "No hay un período de socio activo para dar de baja." };

    const supabase = await supabaseServidor();
    const { error: errorUpdate } = await supabase
      .from("membresia_socio")
      .update({ baja: fechaBaja, motivo_baja: motivo })
      .eq("id", activo.id)
      .eq("club_id", clubId);
    if (errorUpdate) {
      return { ok: false, error: "No se pudo registrar la baja. Probá de nuevo." };
    }
    await revalidar(clubId);
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo registrar la baja. Probá de nuevo." };
  }
}

export async function registrarAltaOReAltaSocio(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "personas.gestionar_membresia",
  });
  if (permiso) return { ok: false, error: permiso };

  const fechaAlta = String(formData.get("fechaAlta") ?? hoyIso());

  try {
    const periodos = await periodosDePersona(clubId, personaId);
    const error = validarReAltaMembresia(periodos, fechaAlta);
    if (error) return { ok: false, error };

    const supabase = await supabaseServidor();
    const { error: errorInsert } = await supabase.from("membresia_socio").insert({
      club_id: clubId,
      persona_id: personaId,
      alta: fechaAlta,
    });
    if (errorInsert) {
      if (errorInsert.code === YA_ESTABA) {
        return { ok: false, error: "Los períodos de socio de una misma persona no se pueden solapar." };
      }
      return { ok: false, error: "No se pudo registrar el alta. Probá de nuevo." };
    }
    await revalidar(clubId);
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo registrar el alta. Probá de nuevo." };
  }
}
