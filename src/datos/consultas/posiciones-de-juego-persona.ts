import "server-only";

import {
  fechaEnArgentina,
  posicionesAlCierreDelAnio,
  textoEventoPosicionDeLaPersona,
  type EventoPosicionDeLaPersona,
  type TipoEventoPosicionDeLaPersona,
} from "@/dominio/historial-posiciones-de-juego";
import { posicionesOrdenadas, type PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import type { EventoHistorialPosicionVista } from "@/dominio/posiciones-de-juego-de-la-persona";
import { supabaseServidor } from "../supabase-servidor";

export type ListaDePosiciones = {
  personaId: string;
  deporteId: string;
  posiciones: PosicionDeJuego[];
};

/** Listas del club. Con deporte, solo ese deporte. */
export async function listasDePosicionesDelClub(
  clubId: string,
  deporteId?: string,
): Promise<ListaDePosiciones[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("posicion_de_juego_persona")
    .select("persona_id, deporte_id, posicion_id")
    .eq("club_id", clubId);
  if (deporteId) consulta = consulta.eq("deporte_id", deporteId);
  const { data: filas, error } = await consulta;
  if (error) throw error;
  if (!filas?.length) return [];

  const posicionIds = [...new Set(filas.map((fila) => fila.posicion_id))];
  const { data: posiciones, error: errorPos } = await supabase
    .from("posicion_de_juego")
    .select("id, nombre, orden, ofrecida")
    .in("id", posicionIds);
  if (errorPos) throw errorPos;
  const porId = new Map((posiciones ?? []).map((fila) => [fila.id, fila]));

  const grupos = new Map<string, ListaDePosiciones>();
  for (const fila of filas) {
    const posicion = porId.get(fila.posicion_id);
    if (!posicion) continue;
    const clave = `${fila.persona_id}:${fila.deporte_id}`;
    const grupo = grupos.get(clave) ?? {
      personaId: fila.persona_id,
      deporteId: fila.deporte_id,
      posiciones: [],
    };
    grupo.posiciones.push({
      id: posicion.id,
      nombre: posicion.nombre,
      orden: posicion.orden,
      ofrecida: posicion.ofrecida,
    });
    grupos.set(clave, grupo);
  }

  return [...grupos.values()].map((grupo) => ({
    ...grupo,
    posiciones: posicionesOrdenadas(grupo.posiciones),
  }));
}

export function mapaDeListas(
  listas: readonly ListaDePosiciones[],
): Record<string, PosicionDeJuego[]> {
  const mapa: Record<string, PosicionDeJuego[]> = {};
  for (const lista of listas) {
    mapa[lista.personaId] = lista.posiciones;
  }
  return mapa;
}

/** Por Persona, los deportes en los que alguna vez estuvo en un plantel. */
export async function deportesJugadosPorPersona(
  clubId: string,
): Promise<Record<string, string[]>> {
  const supabase = await supabaseServidor();
  const [{ data: plantel, error: errorPlantel }, { data: historial, error: errorHistorial }] =
    await Promise.all([
      supabase.from("plantel_jugador").select("persona_id, division_anio_id").eq("club_id", clubId),
      supabase
        .from("historial_persona")
        .select("persona_id, division_anio_id")
        .eq("club_id", clubId)
        .in("tipo", ["alta_plantel", "reincorporacion"]),
    ]);
  if (errorPlantel) throw errorPlantel;
  if (errorHistorial) throw errorHistorial;

  const filas = [...(plantel ?? []), ...(historial ?? [])];
  const anioIds = [...new Set(filas.map((fila) => fila.division_anio_id))];
  if (anioIds.length === 0) return {};

  const { data: anios, error } = await supabase
    .from("division_anio")
    .select("id, deporte_id")
    .eq("club_id", clubId)
    .in("id", anioIds);
  if (error) throw error;
  const deportePorAnio = new Map((anios ?? []).map((fila) => [fila.id, fila.deporte_id]));

  const mapa: Record<string, Set<string>> = {};
  for (const fila of filas) {
    const deporteId = deportePorAnio.get(fila.division_anio_id);
    if (!deporteId) continue;
    const set = mapa[fila.persona_id] ?? new Set<string>();
    set.add(deporteId);
    mapa[fila.persona_id] = set;
  }

  // Quitar del plantel borra el alta de esa división-año. Si ya hay lista, la ficha la sigue mostrando.
  const [{ data: listas, error: errorListas }, { data: eventos, error: errorEventos }] =
    await Promise.all([
      supabase
        .from("posicion_de_juego_persona")
        .select("persona_id, deporte_id")
        .eq("club_id", clubId),
      supabase
        .from("posicion_de_juego_persona_evento")
        .select("persona_id, deporte_id")
        .eq("club_id", clubId),
    ]);
  if (errorListas) throw errorListas;
  if (errorEventos) throw errorEventos;
  for (const fila of [...(listas ?? []), ...(eventos ?? [])]) {
    const set = mapa[fila.persona_id] ?? new Set<string>();
    set.add(fila.deporte_id);
    mapa[fila.persona_id] = set;
  }
  return Object.fromEntries(
    Object.entries(mapa).map(([personaId, deportes]) => [personaId, [...deportes]]),
  );
}

/** Deportes en los que la Persona alguna vez estuvo en un plantel. */
export async function deportesDondeJugoLaPersona(
  clubId: string,
  personaId: string,
): Promise<string[]> {
  const supabase = await supabaseServidor();
  const [{ data: plantel, error: errorPlantel }, { data: historial, error: errorHistorial }] =
    await Promise.all([
      supabase
        .from("plantel_jugador")
        .select("division_anio_id")
        .eq("club_id", clubId)
        .eq("persona_id", personaId),
      supabase
        .from("historial_persona")
        .select("division_anio_id")
        .eq("club_id", clubId)
        .eq("persona_id", personaId)
        .in("tipo", ["alta_plantel", "reincorporacion"]),
    ]);
  if (errorPlantel) throw errorPlantel;
  if (errorHistorial) throw errorHistorial;

  const [{ data: listas, error: errorListas }, { data: eventos, error: errorEventos }] =
    await Promise.all([
      supabase
        .from("posicion_de_juego_persona")
        .select("deporte_id")
        .eq("club_id", clubId)
        .eq("persona_id", personaId),
      supabase
        .from("posicion_de_juego_persona_evento")
        .select("deporte_id")
        .eq("club_id", clubId)
        .eq("persona_id", personaId),
    ]);
  if (errorListas) throw errorListas;
  if (errorEventos) throw errorEventos;

  const anioIds = [
    ...new Set([
      ...(plantel ?? []).map((fila) => fila.division_anio_id),
      ...(historial ?? []).map((fila) => fila.division_anio_id),
    ]),
  ];
  const deListas = [...(listas ?? []), ...(eventos ?? [])].map((fila) => fila.deporte_id);
  if (anioIds.length === 0) return [...new Set(deListas)];

  const { data: anios, error } = await supabase
    .from("division_anio")
    .select("deporte_id")
    .eq("club_id", clubId)
    .in("id", anioIds);
  if (error) throw error;
  return [...new Set([...(anios ?? []).map((fila) => fila.deporte_id), ...deListas])];
}

export async function plantelesActualesDelDeporte(params: {
  clubId: string;
  deporteId: string;
  anio: number;
}): Promise<{ personaId: string; divisionAnioId: string }[]> {
  const supabase = await supabaseServidor();
  const { data: anios, error } = await supabase
    .from("division_anio")
    .select("id")
    .eq("club_id", params.clubId)
    .eq("deporte_id", params.deporteId)
    .eq("anio", params.anio);
  if (error) throw error;
  const ids = (anios ?? []).map((fila) => fila.id);
  if (ids.length === 0) return [];

  const { data: plantel, error: errorPlantel } = await supabase
    .from("plantel_jugador")
    .select("persona_id, division_anio_id")
    .eq("club_id", params.clubId)
    .in("division_anio_id", ids);
  if (errorPlantel) throw errorPlantel;
  return (plantel ?? []).map((fila) => ({
    personaId: fila.persona_id,
    divisionAnioId: fila.division_anio_id,
  }));
}

export type EventoPosicionCargado = EventoPosicionDeLaPersona & {
  nombrePosicion: string;
  nombreDeporte: string;
  quien: string | null;
};

/** Eventos de alta y baja. Con deporte, solo ese deporte. */
export async function eventosDePosicionesDelClub(
  clubId: string,
  deporteId?: string,
): Promise<EventoPosicionCargado[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("posicion_de_juego_persona_evento")
    .select("id, persona_id, deporte_id, posicion_id, tipo, ocurrido_en, actor_usuario_id")
    .eq("club_id", clubId)
    .order("ocurrido_en", { ascending: true });
  if (deporteId) consulta = consulta.eq("deporte_id", deporteId);
  const { data: filas, error } = await consulta;
  if (error) throw error;
  if (!filas?.length) return [];

  const posicionIds = [...new Set(filas.map((fila) => fila.posicion_id))];
  const deporteIds = [...new Set(filas.map((fila) => fila.deporte_id))];
  const actorIds = [
    ...new Set(filas.map((fila) => fila.actor_usuario_id).filter((id): id is string => Boolean(id))),
  ];
  const [{ data: posiciones, error: errorPos }, { data: deportes, error: errorDep }, actores] =
    await Promise.all([
      supabase.from("posicion_de_juego").select("id, nombre").in("id", posicionIds),
      supabase.from("deporte").select("id, nombre").in("id", deporteIds),
      actorIds.length
        ? supabase.from("usuario").select("id, nombre").in("id", actorIds)
        : Promise.resolve({ data: [] as { id: string; nombre: string }[], error: null }),
    ]);
  if (errorPos) throw errorPos;
  if (errorDep) throw errorDep;
  if (actores.error) throw actores.error;

  const nombrePosicion = new Map((posiciones ?? []).map((fila) => [fila.id, fila.nombre]));
  const nombreDeporte = new Map((deportes ?? []).map((fila) => [fila.id, fila.nombre]));
  const nombreActor = new Map((actores.data ?? []).map((fila) => [fila.id, fila.nombre]));

  return filas.flatMap((fila) => {
    if (fila.tipo !== "alta" && fila.tipo !== "baja") return [];
    const nombre = nombrePosicion.get(fila.posicion_id);
    const deporte = nombreDeporte.get(fila.deporte_id);
    if (!nombre || !deporte) return [];
    return [
      {
        id: fila.id,
        personaId: fila.persona_id,
        deporteId: fila.deporte_id,
        posicionId: fila.posicion_id,
        tipo: fila.tipo as TipoEventoPosicionDeLaPersona,
        ocurridoEn: fila.ocurrido_en,
        nombrePosicion: nombre,
        nombreDeporte: deporte,
        quien: fila.actor_usuario_id ? (nombreActor.get(fila.actor_usuario_id) ?? null) : null,
      },
    ];
  });
}

export function historialVisible(
  eventos: readonly EventoPosicionCargado[],
): EventoHistorialPosicionVista[] {
  return eventos.map((evento) => {
    const texto = textoEventoPosicionDeLaPersona({
      tipo: evento.tipo,
      nombrePosicion: evento.nombrePosicion,
      nombreDeporte: evento.nombreDeporte,
      quien: evento.quien,
    });
    return {
      id: evento.id,
      fecha: fechaEnArgentina(evento.ocurridoEn),
      titulo: texto.titulo,
      detalle: texto.detalle,
    };
  });
}

/** Listas al 31/12 23:59 ART de ese año. El nombre sale del catálogo actual. */
export async function listasDePosicionesAlCierre(params: {
  clubId: string;
  deporteId: string;
  anio: number;
  catalogo: readonly PosicionDeJuego[];
}): Promise<ListaDePosiciones[]> {
  const eventos = await eventosDePosicionesDelClub(params.clubId, params.deporteId);
  const foto = posicionesAlCierreDelAnio(eventos, params.anio);
  const porId = new Map(params.catalogo.map((posicion) => [posicion.id, posicion]));
  const grupos = new Map<string, ListaDePosiciones>();
  for (const fila of foto) {
    const posicion = porId.get(fila.posicionId);
    if (!posicion) continue;
    const grupo = grupos.get(fila.personaId) ?? {
      personaId: fila.personaId,
      deporteId: fila.deporteId,
      posiciones: [],
    };
    grupo.posiciones.push(posicion);
    grupos.set(fila.personaId, grupo);
  }
  return [...grupos.values()].map((grupo) => ({
    ...grupo,
    posiciones: posicionesOrdenadas(grupo.posiciones),
  }));
}
