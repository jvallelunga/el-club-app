/**
 * Jugadores de un partido del torneo (#205).
 * Solo el DT de la división-año elige. La condición del torneo es la única
 * regla para poder jugar. Un elegido que deja de cumplirla no se saca solo.
 */

import { cumpleCondicion, type Condicion, type Sexo } from "./condicion";
import type { PermisosEfectivos } from "./permisos-efectivos";
import type { ResultadoSimple } from "./resultado";

export const PERMISO_ELEGIR_JUGADORES = "torneos.elegir_jugadores";

export type JugadorDelDeporte = {
  personaId: string;
  nombre: string;
  apellido: string;
  nacimiento: string;
  sexo: Sexo;
  divisionAnioIds: string[];
  divisionNombres: string[];
  enConflicto: boolean;
};

export type JugadorEnLista = JugadorDelDeporte & {
  cumpleCondicion: boolean;
  yaNoCumple: boolean;
};

export type OcupacionDelDia = {
  personaId: string;
  fecha: string;
  participanteId: string;
  participanteNombre: string;
};

export type EquipoParaJugadores = {
  invitacionId: string;
  nombre: string;
  divisionAnioId: string;
  divisionNombre: string;
};

export type JugadoresDePartidos = {
  equipos: EquipoParaJugadores[];
  jugadoresPorEquipo: Record<string, JugadorDelDeporte[]>;
  elegidos: Record<string, string[]>;
};

export function claveJugadoresDelPartido(partidoId: string, invitacionId: string): string {
  return `${partidoId}:${invitacionId}`;
}

/** Divisiones-año donde el rol vigente puede elegir. El permiso de club no alcanza. */
export function divisionesDondeEligeJugadores(
  efectivos: PermisosEfectivos,
): string[] {
  const ids: string[] = [];
  for (const [id, permisos] of efectivos.porDivisionAnio) {
    if (permisos.has(PERMISO_ELEGIR_JUGADORES)) ids.push(id);
  }
  return ids;
}

export function puedeElegirJugadores(params: {
  divisionAnioId: string;
  divisionesDondeElige: readonly string[];
  soloLectura: boolean;
}): boolean {
  if (params.soloLectura) return false;
  return params.divisionesDondeElige.includes(params.divisionAnioId);
}

function ordenar(jugadores: readonly JugadorEnLista[]): JugadorEnLista[] {
  return [...jugadores].sort(
    (a, b) =>
      a.apellido.localeCompare(b.apellido, "es") ||
      a.nombre.localeCompare(b.nombre, "es") ||
      a.personaId.localeCompare(b.personaId),
  );
}

function enLista(
  jugador: JugadorDelDeporte,
  condicion: Condicion,
  anio: number,
  elegidos: ReadonlySet<string>,
): JugadorEnLista {
  const cumple = cumpleCondicion(
    condicion,
    { sexo: jugador.sexo, fechaNacimiento: jugador.nacimiento },
    anio,
  );
  return {
    ...jugador,
    cumpleCondicion: cumple,
    yaNoCumple: elegidos.has(jugador.personaId) && !cumple,
  };
}

/**
 * Primero el plantel de la división-año anotada. Después, quienes están en
 * otra división-año del deporte ese año y cumplen la condición, o ya estaban
 * elegidos y dejaron de cumplirla.
 */
export function jugadoresParaElPartido(params: {
  jugadores: readonly JugadorDelDeporte[];
  divisionAnioId: string;
  condicion: Condicion;
  anio: number;
  elegidos: readonly string[];
}): { deLaDivision: JugadorEnLista[]; delDeporte: JugadorEnLista[] } {
  const elegidos = new Set(params.elegidos);
  const deLaDivision: JugadorEnLista[] = [];
  const delDeporte: JugadorEnLista[] = [];
  for (const jugador of params.jugadores) {
    const fila = enLista(jugador, params.condicion, params.anio, elegidos);
    if (jugador.divisionAnioIds.includes(params.divisionAnioId)) {
      deLaDivision.push(fila);
      continue;
    }
    if (fila.cumpleCondicion || fila.yaNoCumple) delDeporte.push(fila);
  }
  return { deLaDivision: ordenar(deLaDivision), delDeporte: ordenar(delDeporte) };
}

export function equipoOcupadoEseDia(params: {
  personaId: string;
  fecha: string;
  participanteId: string;
  ocupaciones: readonly OcupacionDelDia[];
}): string | null {
  const otra = params.ocupaciones.find(
    (item) =>
      item.personaId === params.personaId &&
      item.fecha === params.fecha &&
      item.participanteId !== params.participanteId,
  );
  return otra?.participanteNombre ?? null;
}

export function validarEleccion(params: {
  puedeElegir: boolean;
  cumpleCondicion: boolean;
  yaElegido: boolean;
  ocupadoEn: string | null;
}): ResultadoSimple {
  if (!params.puedeElegir) {
    return { ok: false, error: "Solo el DT de la división-año elige a los jugadores." };
  }
  if (params.yaElegido) return { ok: true };
  if (!params.cumpleCondicion) {
    return { ok: false, error: "Ese jugador no cumple la condición del torneo." };
  }
  if (params.ocupadoEn) {
    return {
      ok: false,
      error: `Ese jugador ya está en ${params.ocupadoEn} ese día.`,
    };
  }
  return { ok: true };
}
