"use server";

import { revalidatePath } from "next/cache";
import { cumpleCondicion, validarCondicion, CONDICION_VACIA } from "@/dominio/condicion";
import {
  divisionesDondeEligeJugadores,
  equipoOcupadoEseDia,
  puedeElegirJugadores,
  validarEleccion,
} from "@/dominio/jugador-partido-torneo";
import type { ResultadoSimple } from "@/dominio/resultado";
import { anioSoloLectura } from "@/dominio/division-anio";
import { permisosDelClubDelPedido } from "../consultas/permisos-efectivos";
import { sexoGuardado } from "../consultas/socios";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE = "No se pudo guardar. Probá de nuevo.";

function errorDeGuardado(mensaje: string | undefined): string {
  if (mensaje && (mensaje.startsWith("Ese ") || mensaje.startsWith("No está"))) {
    return mensaje;
  }
  return MENSAJE;
}

async function revalidar(torneoId: string, clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/torneos`);
    revalidatePath(`/c/${data.slug}/torneos/${torneoId}`);
  }
  revalidatePath(`/super-admin/torneos/${torneoId}`);
}

async function contexto(params: {
  clubId: string;
  torneoId: string;
  partidoId: string;
  invitacionId: string;
  personaId: string;
}) {
  const supabase = await supabaseServidor();
  const { data: torneo, error } = await supabase
    .from("torneo")
    .select("id, anio, condicion, deporte_id")
    .eq("id", params.torneoId)
    .maybeSingle();
  if (error || !torneo) return { ok: false as const, error: MENSAJE };

  const { data: invitacion, error: errorInvitacion } = await supabase
    .from("invitacion_torneo")
    .select("id, club_id, division_anio_id, estado, nombre_visible")
    .eq("id", params.invitacionId)
    .maybeSingle();
  if (errorInvitacion || !invitacion || invitacion.club_id !== params.clubId) {
    return { ok: false as const, error: "Ese equipo no es de este club." };
  }
  if (!invitacion.division_anio_id || invitacion.estado !== "aceptada") {
    return { ok: false as const, error: "Ese equipo no juega este torneo." };
  }

  const { data: partido, error: errorPartido } = await supabase
    .from("partido_torneo")
    .select("id, torneo_id, fecha, local_id, visitante_id")
    .eq("id", params.partidoId)
    .maybeSingle();
  if (errorPartido || !partido || partido.torneo_id !== params.torneoId) {
    return { ok: false as const, error: "No está ese partido." };
  }

  const efectivos = await permisosDelClubDelPedido(params.clubId);
  const puede = puedeElegirJugadores({
    divisionAnioId: invitacion.division_anio_id,
    divisionesDondeElige: divisionesDondeEligeJugadores(efectivos),
    soloLectura: anioSoloLectura(torneo.anio, new Date().getFullYear()),
  });

  return {
    ok: true as const,
    torneo,
    invitacion,
    partido,
    puede,
    supabase,
  };
}

export async function elegirJugadorPartido(
  clubId: string,
  torneoId: string,
  partidoId: string,
  invitacionId: string,
  personaId: string,
): Promise<ResultadoSimple> {
  const ctx = await contexto({ clubId, torneoId, partidoId, invitacionId, personaId });
  if (!ctx.ok) return ctx;

  const { data: persona, error: errorPersona } = await ctx.supabase
    .from("persona")
    .select("id, nacimiento, sexo")
    .eq("id", personaId)
    .maybeSingle();
  if (errorPersona || !persona) return { ok: false, error: "No está ese jugador." };

  const condicionLeida = validarCondicion(ctx.torneo.condicion);
  const condicion = condicionLeida.ok ? condicionLeida.condicion : CONDICION_VACIA;
  const cumple = cumpleCondicion(
    condicion,
    { sexo: sexoGuardado(persona.sexo), fechaNacimiento: persona.nacimiento },
    ctx.torneo.anio,
  );

  const { data: ya } = await ctx.supabase
    .from("jugador_partido_torneo")
    .select("persona_id")
    .eq("partido_id", partidoId)
    .eq("invitacion_id", invitacionId)
    .eq("persona_id", personaId)
    .maybeSingle();

  const { data: delDia, error: errorDia } = await ctx.supabase
    .from("partido_torneo")
    .select("id")
    .eq("torneo_id", torneoId)
    .eq("fecha", ctx.partido.fecha);
  if (errorDia) return { ok: false, error: MENSAJE };
  const idsDia = (delDia ?? []).map((fila) => fila.id);
  const { data: ocupados, error: errorOcupados } = await ctx.supabase
    .from("jugador_partido_torneo")
    .select("partido_id, invitacion_id, persona_id")
    .eq("persona_id", personaId)
    .in("partido_id", idsDia.length > 0 ? idsDia : [partidoId]);
  if (errorOcupados) return { ok: false, error: MENSAJE };

  const invitacionIds = [
    ...new Set((ocupados ?? []).map((fila) => fila.invitacion_id)),
  ];
  const nombres = new Map<string, string>();
  if (invitacionIds.length > 0) {
    const { data: equipos } = await ctx.supabase
      .from("invitacion_torneo")
      .select("id, nombre_visible")
      .in("id", invitacionIds);
    for (const equipo of equipos ?? []) nombres.set(equipo.id, equipo.nombre_visible);
  }

  const ocupadoEn = equipoOcupadoEseDia({
    personaId,
    fecha: ctx.partido.fecha,
    participanteId: invitacionId,
    ocupaciones: (ocupados ?? []).map((fila) => ({
      personaId: fila.persona_id,
      fecha: ctx.partido.fecha,
      participanteId: fila.invitacion_id,
      participanteNombre: nombres.get(fila.invitacion_id) ?? "otro equipo",
    })),
  });

  const validado = validarEleccion({
    puedeElegir: ctx.puede,
    cumpleCondicion: cumple,
    yaElegido: Boolean(ya),
    ocupadoEn,
  });
  if (!validado.ok) return validado;
  if (ya) return { ok: true };

  const { error } = await ctx.supabase.from("jugador_partido_torneo").insert({
    partido_id: partidoId,
    invitacion_id: invitacionId,
    persona_id: personaId,
  });
  if (error) return { ok: false, error: errorDeGuardado(error.message) };
  await revalidar(torneoId, clubId);
  return { ok: true };
}

export async function sacarJugadorPartido(
  clubId: string,
  torneoId: string,
  partidoId: string,
  invitacionId: string,
  personaId: string,
): Promise<ResultadoSimple> {
  const ctx = await contexto({ clubId, torneoId, partidoId, invitacionId, personaId });
  if (!ctx.ok) return ctx;
  if (!ctx.puede) {
    return { ok: false, error: "Solo el DT de la división-año elige a los jugadores." };
  }
  const { error } = await ctx.supabase
    .from("jugador_partido_torneo")
    .delete()
    .eq("partido_id", partidoId)
    .eq("invitacion_id", invitacionId)
    .eq("persona_id", personaId);
  if (error) return { ok: false, error: errorDeGuardado(error.message) };
  await revalidar(torneoId, clubId);
  return { ok: true };
}