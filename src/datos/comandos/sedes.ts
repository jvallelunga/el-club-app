"use server";

import { revalidatePath } from "next/cache";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import {
  instalacionParaGuardar,
  sedeParaGuardar,
  validarInstalacion,
  validarSede,
} from "@/dominio/sedes";
import { supabaseServidor } from "../supabase-servidor";

function primerMensaje(
  errores: Record<string, string | undefined>,
): string | undefined {
  return Object.values(errores).find((valor): valor is string => Boolean(valor));
}

function textoForm(formData: FormData, clave: string): string {
  const valor = formData.get(clave);
  return typeof valor === "string" ? valor : "";
}

async function slugDelClub(clubId: string): Promise<string | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase
    .from("club")
    .select("slug")
    .eq("id", clubId)
    .maybeSingle();
  return data?.slug ?? null;
}

function revalidarClub(slug: string) {
  revalidatePath(`/c/${slug}`);
  revalidatePath(`/c/${slug}/club/general`);
  revalidatePath(`/c/${slug}/club/sedes`);
  revalidatePath(`/super-admin/clubes/${slug}`);
}

export async function crearSede(
  clubId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const input = {
    nombre: textoForm(formData, "nombre"),
    direccion: textoForm(formData, "direccion"),
    mapsUrl: textoForm(formData, "maps_url"),
  };
  const mensaje = primerMensaje(validarSede(input));
  if (mensaje) return { ok: false, error: mensaje };

  const fila = sedeParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("sede")
    .insert({
      club_id: clubId,
      nombre: fila.nombre,
      direccion: fila.direccion,
      maps_url: fila.maps_url,
    })
    .select("id")
    .maybeSingle();
  if (error || !data) {
    return { ok: false, error: "No se pudo crear la sede. Probá de nuevo." };
  }

  const slug = await slugDelClub(clubId);
  if (slug) {
    revalidarClub(slug);
    revalidatePath(`/c/${slug}/club/sedes/${data.id}`);
  }
  return { ok: true, id: data.id };
}

export async function actualizarSede(
  clubId: string,
  sedeId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const input = {
    nombre: textoForm(formData, "nombre"),
    direccion: textoForm(formData, "direccion"),
    mapsUrl: textoForm(formData, "maps_url"),
  };
  const mensaje = primerMensaje(validarSede(input));
  if (mensaje) return { ok: false, error: mensaje };

  const fila = sedeParaGuardar(input);
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("sede")
    .update({
      nombre: fila.nombre,
      direccion: fila.direccion,
      maps_url: fila.maps_url,
    })
    .eq("id", sedeId)
    .eq("club_id", clubId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: "No se pudo guardar la sede. Probá de nuevo." };
  }
  if (!data) {
    return { ok: false, error: "No encontramos esa sede." };
  }

  const slug = await slugDelClub(clubId);
  if (slug) {
    revalidarClub(slug);
    revalidatePath(`/c/${slug}/club/sedes/${sedeId}`);
  }
  return { ok: true };
}

export async function crearInstalacion(
  clubId: string,
  sedeId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const input = {
    tipo: textoForm(formData, "tipo"),
    nombre: textoForm(formData, "nombre"),
    notas: textoForm(formData, "notas"),
  };
  const mensaje = primerMensaje(validarInstalacion(input));
  if (mensaje) return { ok: false, error: mensaje };
  const guardado = instalacionParaGuardar(input);

  const supabase = await supabaseServidor();
  const { data: sede } = await supabase
    .from("sede")
    .select("id")
    .eq("id", sedeId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (!sede) return { ok: false, error: "No encontramos esa sede." };

  const { data, error } = await supabase
    .from("instalacion")
    .insert({
      sede_id: sedeId,
      tipo: guardado.tipo,
      nombre: guardado.nombre,
      notas: guardado.notas,
    })
    .select("id")
    .maybeSingle();
  if (error || !data) {
    return { ok: false, error: "No se pudo agregar la instalación. Probá de nuevo." };
  }

  const slug = await slugDelClub(clubId);
  if (slug) {
    revalidarClub(slug);
    revalidatePath(`/c/${slug}/club/sedes/${sedeId}`);
  }
  return { ok: true, id: data.id };
}

export async function actualizarInstalacion(
  clubId: string,
  sedeId: string,
  instalacionId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const input = {
    tipo: textoForm(formData, "tipo"),
    nombre: textoForm(formData, "nombre"),
    notas: textoForm(formData, "notas"),
  };
  const mensaje = primerMensaje(validarInstalacion(input));
  if (mensaje) return { ok: false, error: mensaje };
  const guardado = instalacionParaGuardar(input);

  const supabase = await supabaseServidor();
  const { data: sede } = await supabase
    .from("sede")
    .select("id")
    .eq("id", sedeId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (!sede) return { ok: false, error: "No encontramos esa sede." };

  const { data, error } = await supabase
    .from("instalacion")
    .update({
      tipo: guardado.tipo,
      nombre: guardado.nombre,
      notas: guardado.notas,
    })
    .eq("id", instalacionId)
    .eq("sede_id", sedeId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: "No se pudo guardar la instalación. Probá de nuevo." };
  }
  if (!data) return { ok: false, error: "No encontramos esa instalación." };

  const slug = await slugDelClub(clubId);
  if (slug) {
    revalidarClub(slug);
    revalidatePath(`/c/${slug}/club/sedes/${sedeId}`);
  }
  return { ok: true };
}

export async function eliminarInstalacion(
  clubId: string,
  sedeId: string,
  instalacionId: string,
): Promise<ResultadoSimple> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();
  const { data: sede } = await supabase
    .from("sede")
    .select("id")
    .eq("id", sedeId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (!sede) return { ok: false, error: "No encontramos esa sede." };

  const { data, error } = await supabase
    .from("instalacion")
    .delete()
    .eq("id", instalacionId)
    .eq("sede_id", sedeId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: "No se pudo eliminar. Probá de nuevo." };
  }
  if (!data) return { ok: false, error: "No encontramos esa instalación." };

  const slug = await slugDelClub(clubId);
  if (slug) {
    revalidarClub(slug);
    revalidatePath(`/c/${slug}/club/sedes/${sedeId}`);
  }
  return { ok: true };
}

