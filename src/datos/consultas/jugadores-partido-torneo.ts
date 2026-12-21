import "server-only";

import {
  claveJugadoresDelPartido,
  type EquipoParaJugadores,
  type JugadorDelDeporte,
  type JugadoresDePartidos,
} from "@/dominio/jugador-partido-torneo";
import { sexoGuardado } from "./socios";
import { supabaseServidor } from "../supabase-servidor";

export async function jugadoresDePartidosDelTorneo(params: {
  torneoId: string;
  clubId: string;
  partidos: readonly { id: string; localId: string; visitanteId: string }[];
}): Promise<JugadoresDePartidos> {
  const supabase = await supabaseServidor();
  const { data: invitaciones, error } = await supabase
    .from("invitacion_torneo")
    .select("id, nombre_visible, division_anio_id, estado")
    .eq("torneo_id", params.torneoId)
    .eq("club_id", params.clubId)
    .eq("estado", "aceptada");
  if (error) throw error;

  const equipos: EquipoParaJugadores[] = [];
  const divisionIds = [
    ...new Set(
      (invitaciones ?? [])
        .map((fila) => fila.division_anio_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const nombreDivision = new Map<string, string>();
  if (divisionIds.length > 0) {
    const { data: anios, error: errorAnios } = await supabase
      .from("division_anio")
      .select("id, division_id")
      .in("id", divisionIds);
    if (errorAnios) throw errorAnios;
    const idsDivision = [...new Set((anios ?? []).map((fila) => fila.division_id))];
    const { data: divisiones, error: errorDivisiones } = await supabase
      .from("division")
      .select("id, nombre")
      .in("id", idsDivision);
    if (errorDivisiones) throw errorDivisiones;
    const nombrePorDivision = new Map((divisiones ?? []).map((fila) => [fila.id, fila.nombre]));
    for (const fila of anios ?? []) {
      nombreDivision.set(fila.id, nombrePorDivision.get(fila.division_id) ?? "División");
    }
  }

  for (const fila of invitaciones ?? []) {
    if (!fila.division_anio_id) continue;
    equipos.push({
      invitacionId: fila.id,
      nombre: fila.nombre_visible,
      divisionAnioId: fila.division_anio_id,
      divisionNombre: nombreDivision.get(fila.division_anio_id) ?? "División",
    });
  }

  const jugadoresPorEquipo: Record<string, JugadorDelDeporte[]> = {};

  for (const equipo of equipos) {
    const partidoDelEquipo = params.partidos.find(
      (partido) =>
        partido.localId === equipo.invitacionId ||
        partido.visitanteId === equipo.invitacionId,
    );
    if (!partidoDelEquipo) {
      jugadoresPorEquipo[equipo.invitacionId] = [];
      continue;
    }
    const { data, error: errorJugadores } = await supabase.rpc(
      "jugadores_del_deporte_para_partido",
      {
        p_partido_id: partidoDelEquipo.id,
        p_invitacion_id: equipo.invitacionId,
      },
    );
    if (errorJugadores) throw errorJugadores;
    jugadoresPorEquipo[equipo.invitacionId] = (data ?? []).map((fila) => ({
      personaId: fila.persona_id,
      nombre: fila.nombre,
      apellido: fila.apellido,
      nacimiento: fila.nacimiento,
      sexo: sexoGuardado(fila.sexo),
      divisionAnioIds: fila.division_anio_ids,
      divisionNombres: fila.division_nombres,
      enConflicto: fila.en_conflicto,
    }));
  }

  const elegidos: Record<string, string[]> = {};
  if (params.partidos.length > 0 && equipos.length > 0) {
    const { data: filas, error: errorElegidos } = await supabase
      .from("jugador_partido_torneo")
      .select("partido_id, invitacion_id, persona_id")
      .in(
        "partido_id",
        params.partidos.map((partido) => partido.id),
      )
      .in(
        "invitacion_id",
        equipos.map((equipo) => equipo.invitacionId),
      );
    if (errorElegidos) throw errorElegidos;
    for (const fila of filas ?? []) {
      const clave = claveJugadoresDelPartido(fila.partido_id, fila.invitacion_id);
      const lista = elegidos[clave] ?? [];
      lista.push(fila.persona_id);
      elegidos[clave] = lista;
    }
  }

  return { equipos, jugadoresPorEquipo, elegidos };
}