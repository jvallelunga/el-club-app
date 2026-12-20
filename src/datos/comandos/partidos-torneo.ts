"use server";

import { revalidatePath } from "next/cache";
import {
  esLadoNoPresentado,
  esTipoLugar,
  marcadorDeNoPresentacion,
  validarMarcador,
  validarPartido,
  type LugarPartido,
  type MarcadorCorto,
  type ParticipanteParaPartido,
} from "@/dominio/partido-torneo";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  deporteRecibeReglasDeRugby,
  PERMISO_GESTIONAR_TORNEOS,
} from "@/dominio/torneo";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE = "No se pudo guardar. Probá de nuevo.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

function entero(form: FormData, campo: string): number | null {
  const crudo = texto(form, campo).trim();
  if (!crudo) return null;
  const valor = Number(crudo);
  return Number.isInteger(valor) ? valor : null;
}

async function exigirGestion(clubId: string | null): Promise<string | null> {
  if (clubId === null) {
    const sesion = await cargarSesion();
    if (!sesion?.esSuperAdmin) {
      return "Solo el Super Admin arma un torneo de una entidad externa.";
    }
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
  }
  revalidatePath("/super-admin/torneos");
  revalidatePath(`/super-admin/torneos/${torneoId}`);
  const supabase = await supabaseServidor();
  const { data } = await supabase
    .from("invitacion_torneo")
    .select("club_id, club:club_id (slug)")
    .eq("torneo_id", torneoId);
  for (const fila of data ?? []) {
    const club = Array.isArray(fila.club) ? fila.club[0] : fila.club;
    if (club?.slug) {
      revalidatePath(`/c/${club.slug}/torneos/${torneoId}`);
    }
  }
}

async function contextoTorneo(torneoId: string): Promise<
  | {
      ok: true;
      rugby: boolean;
      participantes: ParticipanteParaPartido[];
    }
  | { ok: false; error: string }
> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .select("id, deporte:deporte_id (nombre)")
    .eq("id", torneoId)
    .maybeSingle();
  if (error || !data) return { ok: false, error: MENSAJE };
  const deporte = Array.isArray(data.deporte) ? data.deporte[0] : data.deporte;
  const { data: participantes, error: errorParticipantes } = await supabase.rpc(
    "participantes_del_torneo",
    { p_torneo_id: torneoId },
  );
  if (errorParticipantes) return { ok: false, error: errorParticipantes.message || MENSAJE };
  return {
    ok: true,
    rugby: deporteRecibeReglasDeRugby(deporte?.nombre ?? ""),
    participantes: (participantes ?? []).map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      clubId: fila.club_id,
    })),
  };
}

function lugarDeForm(form: FormData): LugarPartido | null {
  const tipo = texto(form, "lugarTipo");
  if (!esTipoLugar(tipo)) return null;
  const sede = texto(form, "lugarId");
  return {
    tipo,
    sedeId: tipo === "sede_club" ? sede || null : null,
    rivalSedeId: tipo === "sede_rival" ? sede || null : null,
    texto: texto(form, "lugarTexto"),
  };
}

function marcadorDeForm(form: FormData, rugby: boolean): MarcadorCorto {
  return {
    puntosLocal: entero(form, "puntosLocal") ?? -1,
    puntosVisitante: entero(form, "puntosVisitante") ?? -1,
    triesLocal: rugby ? entero(form, "triesLocal") : null,
    triesVisitante: rugby ? entero(form, "triesVisitante") : null,
  };
}

export async function cargarPartidoTorneo(
  clubId: string | null,
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const contexto = await contextoTorneo(torneoId);
  if (!contexto.ok) return contexto;
  const lugar = lugarDeForm(formData);
  if (!lugar) return { ok: false, error: "Elegí una sede o escribí el lugar." };
  const input = {
    localId: texto(formData, "localId"),
    visitanteId: texto(formData, "visitanteId"),
    fecha: texto(formData, "fecha"),
    hora: texto(formData, "hora").slice(0, 5),
    lugar,
  };
  const errorValidacion = validarPartido(input, contexto.participantes);
  if (errorValidacion) return { ok: false, error: errorValidacion };
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("partido_torneo").insert({
    torneo_id: torneoId,
    local_id: input.localId,
    visitante_id: input.visitanteId,
    fecha: input.fecha,
    hora: input.hora,
    lugar_tipo: lugar.tipo,
    sede_id: lugar.sedeId,
    rival_sede_id: lugar.rivalSedeId,
    lugar_texto: lugar.texto.trim(),
  });
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function editarPartidoTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const contexto = await contextoTorneo(torneoId);
  if (!contexto.ok) return contexto;
  const lugar = lugarDeForm(formData);
  if (!lugar) return { ok: false, error: "Elegí una sede o escribí el lugar." };
  const input = {
    localId: texto(formData, "localId"),
    visitanteId: texto(formData, "visitanteId"),
    fecha: texto(formData, "fecha"),
    hora: texto(formData, "hora").slice(0, 5),
    lugar,
  };
  const errorValidacion = validarPartido(input, contexto.participantes);
  if (errorValidacion) return { ok: false, error: errorValidacion };
  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("partido_torneo")
    .select("confirmado_en, local_id, visitante_id")
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .maybeSingle();
  if (errorActual || !actual) return { ok: false, error: MENSAJE };
  if (
    actual.local_id !== input.localId ||
    actual.visitante_id !== input.visitanteId
  ) {
    if (actual.confirmado_en) {
      return {
        ok: false,
        error: "Para cambiar los participantes hay que borrar antes el resultado.",
      };
    }
    const { count, error: errorPropuestas } = await supabase
      .from("propuesta_resultado")
      .select("id", { count: "exact", head: true })
      .eq("partido_id", partidoId);
    if (errorPropuestas) return { ok: false, error: errorPropuestas.message || MENSAJE };
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        error: "Para cambiar los participantes hay que descartar antes las propuestas.",
      };
    }
  }
  const { data, error } = await supabase
    .from("partido_torneo")
    .update({
      local_id: input.localId,
      visitante_id: input.visitanteId,
      fecha: input.fecha,
      hora: input.hora,
      lugar_tipo: lugar.tipo,
      sede_id: lugar.sedeId,
      rival_sede_id: lugar.rivalSedeId,
      lugar_texto: lugar.texto.trim(),
    })
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .select("id");
  if (error) return { ok: false, error: error.message || MENSAJE };
  if (!data?.length) return { ok: false, error: "Solo el creador edita el partido." };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function borrarPartidoTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("partido_torneo")
    .delete()
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .select("id");
  if (error) return { ok: false, error: error.message || MENSAJE };
  if (!data?.length) return { ok: false, error: "Solo el creador borra el partido." };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function enviarResultadoTorneo(
  clubId: string,
  torneoId: string,
  partidoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const contexto = await contextoTorneo(torneoId);
  if (!contexto.ok) return contexto;
  const marcador = marcadorDeForm(formData, contexto.rugby);
  const errorMarcador = validarMarcador(marcador, contexto.rugby);
  if (errorMarcador) return { ok: false, error: errorMarcador };
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("propuesta_resultado").upsert(
    {
      partido_id: partidoId,
      club_id: clubId,
      puntos_local: marcador.puntosLocal,
      puntos_visitante: marcador.puntosVisitante,
      tries_local: marcador.triesLocal,
      tries_visitante: marcador.triesVisitante,
    },
    { onConflict: "partido_id,club_id" },
  );
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function confirmarResultadoTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const contexto = await contextoTorneo(torneoId);
  if (!contexto.ok) return contexto;
  const marcador = marcadorDeForm(formData, contexto.rugby);
  const errorMarcador = validarMarcador(marcador, contexto.rugby);
  if (errorMarcador) return { ok: false, error: errorMarcador };
  const supabase = await supabaseServidor();
  const { data: actual, error: errorActual } = await supabase
    .from("partido_torneo")
    .select("no_presentado")
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .maybeSingle();
  if (errorActual || !actual) return { ok: false, error: MENSAJE };
  const { data, error } = await supabase
    .from("partido_torneo")
    .update({
      puntos_local: marcador.puntosLocal,
      puntos_visitante: marcador.puntosVisitante,
      tries_local: marcador.triesLocal,
      tries_visitante: marcador.triesVisitante,
      no_presentado: actual.no_presentado,
      confirmado_en: new Date().toISOString(),
    })
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .select("id");
  if (error) return { ok: false, error: error.message || MENSAJE };
  if (!data?.length) return { ok: false, error: "Solo el creador confirma el resultado." };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function borrarResultadoTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("partido_torneo")
    .update({
      puntos_local: null,
      puntos_visitante: null,
      tries_local: null,
      tries_visitante: null,
      no_presentado: null,
      confirmado_en: null,
    })
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .select("id");
  if (error) return { ok: false, error: error.message || MENSAJE };
  if (!data?.length) return { ok: false, error: "Solo el creador borra el resultado." };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function descartarPropuestasTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { data: partido, error: errorPartido } = await supabase
    .from("partido_torneo")
    .select("id")
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .maybeSingle();
  if (errorPartido || !partido) return { ok: false, error: MENSAJE };
  const { error } = await supabase
    .from("propuesta_resultado")
    .delete()
    .eq("partido_id", partidoId);
  if (error) return { ok: false, error: error.message || MENSAJE };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function marcarNoPresentacionTorneo(
  clubId: string | null,
  torneoId: string,
  partidoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestion(clubId);
  if (permiso) return { ok: false, error: permiso };
  const contexto = await contextoTorneo(torneoId);
  if (!contexto.ok) return contexto;
  const lado = texto(formData, "noPresentado");
  if (!esLadoNoPresentado(lado)) {
    return { ok: false, error: "Marcá quién no se presentó." };
  }
  const otro =
    !contexto.rugby && texto(formData, "cargarOtro") === "si"
      ? marcadorDeForm(formData, false)
      : null;
  if (otro) {
    const errorOtro = validarMarcador(otro, false);
    if (errorOtro) return { ok: false, error: errorOtro };
  }
  const marcador = marcadorDeNoPresentacion({
    noPresentado: lado,
    rugby: contexto.rugby,
    otro,
  });
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("partido_torneo")
    .update({
      puntos_local: marcador.puntosLocal,
      puntos_visitante: marcador.puntosVisitante,
      tries_local: marcador.triesLocal,
      tries_visitante: marcador.triesVisitante,
      no_presentado: lado,
      confirmado_en: new Date().toISOString(),
    })
    .eq("id", partidoId)
    .eq("torneo_id", torneoId)
    .select("id");
  if (error) return { ok: false, error: error.message || MENSAJE };
  if (!data?.length) return { ok: false, error: "Solo el creador marca la no presentación." };
  await revalidar(torneoId, clubId);
  return { ok: true };
}
