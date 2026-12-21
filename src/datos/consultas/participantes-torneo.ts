import "server-only";

import {
  CONDICION_VACIA,
  cumpleCondicion,
  validarCondicion,
  type Condicion,
} from "@/dominio/condicion";
import {
  esEstadoInvitacion,
  type ClubParaInvitar,
  type DivisionAnioParaTorneo,
  type InvitacionEnTabla,
  type JugadorMarcadoTorneo,
  type RivalEnTorneo,
  type RivalParaSumar,
} from "@/dominio/invitacion-torneo";
import { supabaseServidor } from "../supabase-servidor";
import { listarClubesNoAfiliadosParaTorneo } from "./rivales-externos";
import { sexoGuardado } from "./socios";

export type ParticipantesDelTorneo = {
  invitaciones: InvitacionEnTabla[];
  rivales: RivalEnTorneo[];
  clubes: ClubParaInvitar[];
  divisionesPorClub: Record<string, DivisionAnioParaTorneo[]>;
  rivalesDisponibles: RivalParaSumar[];
  planteles: Record<string, JugadorMarcadoTorneo[]>;
};

function condicionDe(valor: unknown): Condicion {
  const leida = validarCondicion(valor);
  return leida.ok ? leida.condicion : CONDICION_VACIA;
}

export async function participantesDelTorneo(params: {
  torneoId: string;
  clubId: string | null;
  esCreador: boolean;
  condicion: unknown;
  anio: number;
  deporteId: string;
}): Promise<ParticipantesDelTorneo> {
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("invitacion_torneo")
    .select("id, club_id, nombre_visible, estado, division_anio_id")
    .eq("torneo_id", params.torneoId)
    .order("creado_en", { ascending: true });
  if (!params.esCreador && params.clubId) {
    consulta = consulta.eq("club_id", params.clubId);
  }
  const { data: filas, error } = await consulta;
  if (error) throw error;

  const { data: nombres, error: errorNombres } = await supabase.rpc(
    "nombres_de_clubes_del_torneo",
    { p_torneo_id: params.torneoId },
  );
  if (errorNombres) throw errorNombres;
  const nombreClub = new Map((nombres ?? []).map((fila) => [fila.id, fila.nombre]));

  const clubesInvitados = [...new Set((filas ?? []).map((fila) => fila.club_id))];
  const divisionesPorClub: Record<string, DivisionAnioParaTorneo[]> = {};
  for (const clubId of clubesInvitados) {
    const { data, error: errorDivisiones } = await supabase.rpc(
      "divisiones_anio_de_club_en_torneo",
      { p_torneo_id: params.torneoId, p_club_id: clubId },
    );
    if (errorDivisiones) throw errorDivisiones;
    divisionesPorClub[clubId] = data ?? [];
  }

  const nombreDivision = new Map<string, string>();
  for (const lista of Object.values(divisionesPorClub)) {
    for (const division of lista) nombreDivision.set(division.id, division.nombre);
  }

  const invitaciones: InvitacionEnTabla[] = [];
  for (const fila of filas ?? []) {
    if (!esEstadoInvitacion(fila.estado)) continue;
    invitaciones.push({
      id: fila.id,
      clubId: fila.club_id,
      clubNombre: nombreClub.get(fila.club_id) ?? "",
      nombreVisible: fila.nombre_visible,
      estado: fila.estado,
      divisionAnioId: fila.division_anio_id,
      divisionNombre: fila.division_anio_id
        ? (nombreDivision.get(fila.division_anio_id) ?? null)
        : null,
    });
  }

  const { data: rivalesTorneo, error: errorRivales } = await supabase
    .from("torneo_rival_externo")
    .select(
      "id, rival_externo_id, rival:rival_externo_id (nombre, estado, creado_por_club_id)",
    )
    .eq("torneo_id", params.torneoId)
    .order("creado_en", { ascending: true });
  if (errorRivales) throw errorRivales;

  const rivales: RivalEnTorneo[] = (rivalesTorneo ?? []).map((fila) => {
    const rival = Array.isArray(fila.rival) ? fila.rival[0] : fila.rival;
    return {
      id: fila.id,
      rivalId: fila.rival_externo_id,
      nombre: rival?.nombre ?? "",
      estado:
        rival?.estado === "propuesto" || rival?.estado === "descartado"
          ? rival.estado
          : "aprobado",
      creadoPorClubId: rival?.creado_por_club_id ?? null,
    };
  });

  let clubes: ClubParaInvitar[] = [];
  let rivalesDisponibles: RivalParaSumar[] = [];
  if (params.esCreador) {
    const { data: listaClubes, error: errorClubes } = await supabase.rpc(
      "clubes_para_invitar_torneo",
      { p_torneo_id: params.torneoId },
    );
    if (errorClubes) throw errorClubes;
    clubes = listaClubes ?? [];
    for (const club of clubes) {
      if (divisionesPorClub[club.id]) continue;
      const { data, error: errorDivisiones } = await supabase.rpc(
        "divisiones_anio_de_club_en_torneo",
        { p_torneo_id: params.torneoId, p_club_id: club.id },
      );
      if (errorDivisiones) throw errorDivisiones;
      divisionesPorClub[club.id] = data ?? [];
    }
    const ya = new Set(rivales.map((rival) => rival.rivalId));
    const listaRivales = await listarClubesNoAfiliadosParaTorneo({
      deporteId: params.deporteId,
      clubCreadorId: params.clubId,
    });
    rivalesDisponibles = listaRivales.filter((rival) => !ya.has(rival.id));
  }

  const planteles: Record<string, JugadorMarcadoTorneo[]> = {};
  const condicion = condicionDe(params.condicion);
  if (params.clubId) {
    for (const invitacion of invitaciones) {
      if (invitacion.clubId !== params.clubId || invitacion.estado !== "aceptada") {
        continue;
      }
      const { data, error: errorPlantel } = await supabase.rpc("plantel_de_invitacion", {
        p_invitacion_id: invitacion.id,
      });
      if (errorPlantel) throw errorPlantel;
      planteles[invitacion.id] = (data ?? []).map((jugador) => ({
        personaId: jugador.persona_id,
        nombre: jugador.nombre,
        apellido: jugador.apellido,
        cumple: cumpleCondicion(
          condicion,
          {
            sexo: sexoGuardado(jugador.sexo),
            fechaNacimiento: jugador.nacimiento,
          },
          params.anio,
        ),
      }));
    }
  }

  return {
    invitaciones,
    rivales,
    clubes,
    divisionesPorClub,
    rivalesDisponibles,
    planteles,
  };
}
