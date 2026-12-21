"use server";

import { revalidatePath } from "next/cache";
import { validarNombreVisible } from "@/dominio/invitacion-torneo";
import type { ResultadoSimple } from "@/dominio/resultado";
import { PERMISO_GESTIONAR_TORNEOS } from "@/dominio/torneo";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE = "No se pudo guardar. Probá de nuevo.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

async function exigirGestion(clubId: string | null): Promise<string | null> {
  if (clubId === null) {
    const sesion = await cargarSesion();
    if (!sesion?.esSuperAdmin) return "Solo el Super Admin arma un torneo de una entidad externa.";
    return null;
  }
  const { error } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_GESTIONAR_TORNEOS,
  });
  return error;
}

async function slugDelClub(clubId: string): Promise<string | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  return data?.slug ?? null;
}

async function revalidar(torneoId: string, clubId: string | null) {
  if (clubId) {
    const slug = await slugDelClub(clubId);
    if (slug) {
      revalidatePath(`/c/${slug}/torneos`);
      revalidatePath(`/c/${slug}/torneos/${torneoId}`);
    }
    return;
  }
  revalidatePath("/super-admin/torneos");
  revalidatePath(`/super-admin/torneos/${torneoId}`);
}

export async function invitarClubAlTorneo(
  clubCreadorId: string | null,
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubCreadorId);
  if (permiso) return { ok: false, error: permiso };
  const clubId = texto(formData, "clubId");
  const nombre = texto(formData, "nombreVisible");
  const errorNombre = validarNombreVisible(nombre);
  if (!clubId) return { ok: false, error: "Elegí el club a invitar." };
  if (errorNombre) return { ok: false, error: errorNombre };
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("invitacion_torneo").insert({
    torneo_id: torneoId,
    club_id: clubId,
    nombre_visible: nombre.trim(),
  });
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubCreadorId);
  return { ok: true };
}

export async function retirarInvitacion(
  clubCreadorId: string | null,
  torneoId: string,
  invitacionId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubCreadorId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("invitacion_torneo")
    .update({ estado: "retirada" })
    .eq("id", invitacionId)
    .eq("torneo_id", torneoId);
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubCreadorId);
  return { ok: true };
}

export async function aceptarInvitacion(
  clubId: string,
  torneoId: string,
  invitacionId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const divisionAnioId = texto(formData, "divisionAnioId");
  if (!divisionAnioId) return { ok: false, error: "Elegí la división-año." };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("invitacion_torneo")
    .update({ estado: "aceptada", division_anio_id: divisionAnioId })
    .eq("id", invitacionId)
    .eq("club_id", clubId)
    .eq("torneo_id", torneoId);
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function rechazarInvitacion(
  clubId: string,
  torneoId: string,
  invitacionId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("invitacion_torneo")
    .update({ estado: "rechazada" })
    .eq("id", invitacionId)
    .eq("club_id", clubId)
    .eq("torneo_id", torneoId);
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function renombrarInvitacion(
  clubId: string | null,
  torneoId: string,
  comoCreador: boolean,
  invitacionId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const nombre = texto(formData, "nombreVisible");
  const errorNombre = validarNombreVisible(nombre);
  if (errorNombre) return { ok: false, error: errorNombre };
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("invitacion_torneo")
    .update({ nombre_visible: nombre.trim() })
    .eq("id", invitacionId)
    .eq("torneo_id", torneoId);
  if (!comoCreador && clubId) consulta = consulta.eq("club_id", clubId);
  const { error } = await consulta;
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function sacarEquipoDelTorneo(
  clubId: string | null,
  torneoId: string,
  comoCreador: boolean,
  invitacionId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("invitacion_torneo")
    .update({ estado: "pendiente" })
    .eq("id", invitacionId)
    .eq("torneo_id", torneoId);
  if (!comoCreador && clubId) consulta = consulta.eq("club_id", clubId);
  const { error } = await consulta;
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function sumarRivalAlTorneo(
  clubCreadorId: string | null,
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubCreadorId);
  if (permiso) return { ok: false, error: permiso };
  const rivalId = texto(formData, "rivalId");
  if (!rivalId) return { ok: false, error: "Elegí el club no afiliado." };
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("torneo_rival_externo").insert({
    torneo_id: torneoId,
    rival_externo_id: rivalId,
  });
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubCreadorId);
  return { ok: true };
}

export async function sacarRivalDelTorneo(
  clubCreadorId: string | null,
  torneoId: string,
  participanteId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubCreadorId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("torneo_rival_externo")
    .delete()
    .eq("id", participanteId)
    .eq("torneo_id", torneoId);
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubCreadorId);
  return { ok: true };
}
