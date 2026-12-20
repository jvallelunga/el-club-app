import "server-only";

import {
  esLadoNoPresentado,
  esTipoLugar,
  tablaDePosiciones,
  type FilaTablaPosiciones,
  type LugarDisponible,
  type MarcadorCorto,
  type ParticipanteParaPartido,
  type PartidoEnFicha,
  type PartidoParaTabla,
  type PropuestaResultado,
} from "@/dominio/partido-torneo";
import type { CriterioDesempate, PuntuacionTorneo } from "@/dominio/torneo";
import { supabaseServidor } from "../supabase-servidor";

export type PartidosDelTorneo = {
  participantes: ParticipanteParaPartido[];
  lugares: LugarDisponible[];
  partidos: PartidoEnFicha[];
  tabla: FilaTablaPosiciones[];
  idsConPartido: string[];
};

function horaCorta(hora: string): string {
  return hora.slice(0, 5);
}

function marcadorDe(fila: {
  puntos_local: number | null;
  puntos_visitante: number | null;
  tries_local: number | null;
  tries_visitante: number | null;
}): MarcadorCorto | null {
  if (fila.puntos_local === null || fila.puntos_visitante === null) return null;
  return {
    puntosLocal: fila.puntos_local,
    puntosVisitante: fila.puntos_visitante,
    triesLocal: fila.tries_local,
    triesVisitante: fila.tries_visitante,
  };
}

export async function partidosDelTorneo(params: {
  torneoId: string;
  clubId: string | null;
  esCreador: boolean;
  puntuacion: PuntuacionTorneo;
  desempate: readonly CriterioDesempate[];
}): Promise<PartidosDelTorneo> {
  const supabase = await supabaseServidor();
  const { data: participantesRpc, error: errorParticipantes } = await supabase.rpc(
    "participantes_del_torneo",
    { p_torneo_id: params.torneoId },
  );
  if (errorParticipantes) throw errorParticipantes;
  const participantes: ParticipanteParaPartido[] = (participantesRpc ?? []).map(
    (fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      clubId: fila.club_id,
    }),
  );

  let lugares: LugarDisponible[] = [];
  if (params.esCreador) {
    const { data, error } = await supabase.rpc("lugares_para_partido_torneo", {
      p_torneo_id: params.torneoId,
    });
    if (error) throw error;
    lugares = (data ?? [])
      .filter((fila) => fila.tipo === "sede_club" || fila.tipo === "sede_rival")
      .map((fila) => ({
        tipo: fila.tipo as LugarDisponible["tipo"],
        id: fila.id,
        nombre: fila.nombre,
        detalle: fila.detalle,
      }));
  }

  const { data: filas, error } = await supabase
    .from("partido_torneo")
    .select(
      "id, local_id, visitante_id, fecha, hora, lugar_tipo, sede_id, rival_sede_id, lugar_texto, puntos_local, puntos_visitante, tries_local, tries_visitante, no_presentado, confirmado_en",
    )
    .eq("torneo_id", params.torneoId)
    .order("fecha", { ascending: true })
    .order("hora", { ascending: true });
  if (error) throw error;

  const ids = (filas ?? []).map((fila) => fila.id);
  const propuestasPorPartido = new Map<string, PropuestaResultado[]>();
  if (ids.length > 0) {
    const { data: propuestas, error: errorPropuestas } = await supabase
      .from("propuesta_resultado")
      .select(
        "partido_id, club_id, puntos_local, puntos_visitante, tries_local, tries_visitante",
      )
      .in("partido_id", ids);
    if (errorPropuestas) throw errorPropuestas;
    const { data: nombres, error: errorNombres } = await supabase.rpc(
      "nombres_de_clubes_del_torneo",
      { p_torneo_id: params.torneoId },
    );
    if (errorNombres) throw errorNombres;
    const nombreClub = new Map((nombres ?? []).map((fila) => [fila.id, fila.nombre]));
    for (const propuesta of propuestas ?? []) {
      const lista = propuestasPorPartido.get(propuesta.partido_id) ?? [];
      lista.push({
        clubId: propuesta.club_id,
        clubNombre: nombreClub.get(propuesta.club_id) ?? "",
        puntosLocal: propuesta.puntos_local,
        puntosVisitante: propuesta.puntos_visitante,
        triesLocal: propuesta.tries_local,
        triesVisitante: propuesta.tries_visitante,
      });
      propuestasPorPartido.set(propuesta.partido_id, lista);
    }
  }

  const partidos: PartidoEnFicha[] = [];
  const paraTabla: PartidoParaTabla[] = [];
  const idsConPartido = new Set<string>();
  for (const fila of filas ?? []) {
    if (!esTipoLugar(fila.lugar_tipo)) continue;
    const confirmado = fila.confirmado_en !== null;
    const resultado = confirmado ? marcadorDe(fila) : null;
    const noPresentado =
      fila.no_presentado && esLadoNoPresentado(fila.no_presentado)
        ? fila.no_presentado
        : null;
    const propuestas = (propuestasPorPartido.get(fila.id) ?? []).filter(
      (propuesta) =>
        params.esCreador || propuesta.clubId === params.clubId,
    );
    partidos.push({
      id: fila.id,
      fecha: fila.fecha,
      hora: horaCorta(fila.hora),
      localId: fila.local_id,
      visitanteId: fila.visitante_id,
      lugar: {
        tipo: fila.lugar_tipo,
        sedeId: fila.sede_id,
        rivalSedeId: fila.rival_sede_id,
        texto: fila.lugar_texto,
      },
      resultado,
      noPresentado,
      propuestas: confirmado ? [] : propuestas,
    });
    idsConPartido.add(fila.local_id);
    idsConPartido.add(fila.visitante_id);
    if (resultado) {
      paraTabla.push({
        localId: fila.local_id,
        visitanteId: fila.visitante_id,
        puntosLocal: resultado.puntosLocal,
        puntosVisitante: resultado.puntosVisitante,
        triesLocal: resultado.triesLocal,
        triesVisitante: resultado.triesVisitante,
        noPresentado,
      });
    }
  }

  return {
    participantes,
    lugares,
    partidos,
    tabla: tablaDePosiciones({
      participantes,
      partidos: paraTabla,
      puntuacion: params.puntuacion,
      desempate: params.desempate,
    }),
    idsConPartido: [...idsConPartido],
  };
}
