/**
 * Rutinas para ratos libres por posición de juego o varias (#186 / #90).
 * Las posiciones se eligen en el momento. No hay grupos de posiciones.
 * El cuerpo es el mismo que el plan del día. No lleva fecha ni sesión.
 */

import type { CuerpoPlanValidado } from "./plan-del-dia";

export type ResultadoPosicionesDeRutina =
  | { ok: true; posicionesIds: string[] }
  | { ok: false; error: string };

export function validarPosicionesDeRutina(
  posicionesIds: readonly string[],
): ResultadoPosicionesDeRutina {
  const ids: string[] = [];
  const vistos = new Set<string>();
  for (const valor of posicionesIds) {
    const id = valor.trim();
    if (!id) continue;
    if (vistos.has(id)) {
      return { ok: false, error: "La rutina no puede repetir una posición de juego." };
    }
    vistos.add(id);
    ids.push(id);
  }
  if (ids.length === 0) {
    return { ok: false, error: "La rutina necesita al menos una posición de juego." };
  }
  return { ok: true, posicionesIds: ids };
}

export type DivisionDeRutinaPorPosicion = {
  divisionAnioId: string;
  deporteId: string;
};

export type ResultadoDivisionesDeRutinaPorPosicion =
  | { ok: true; divisiones: DivisionDeRutinaPorPosicion[] }
  | { ok: false; error: string };

export function validarDivisionesDeRutinaPorPosicion(
  divisiones: readonly DivisionDeRutinaPorPosicion[],
): ResultadoDivisionesDeRutinaPorPosicion {
  const validadas: DivisionDeRutinaPorPosicion[] = [];
  const vistos = new Set<string>();
  for (const division of divisiones) {
    const divisionAnioId = division.divisionAnioId.trim();
    const deporteId = division.deporteId.trim();
    if (!divisionAnioId || !deporteId) continue;
    if (vistos.has(divisionAnioId)) continue;
    vistos.add(divisionAnioId);
    validadas.push({ divisionAnioId, deporteId });
  }
  if (validadas.length === 0) {
    return { ok: false, error: "La rutina necesita al menos una división." };
  }
  const deporteId = validadas[0]?.deporteId;
  if (validadas.some((division) => division.deporteId !== deporteId)) {
    return {
      ok: false,
      error: "Las divisiones de la rutina tienen que ser del mismo deporte.",
    };
  }
  return { ok: true, divisiones: validadas };
}

export type JugadorDelPlantelParaPosicion = {
  personaId: string;
  divisionAnioId: string;
  nombre: string;
  divisionNombre: string;
  posicionesIds: readonly string[];
};

export type JugadorAlcanzadoPorPosicion = {
  personaId: string;
  divisionAnioId: string;
  nombre: string;
  divisionNombre: string;
  posicionesQueCorresponden: string[];
};

export type ResultadoAlcancePorPosicion =
  | { ok: true; jugadores: JugadorAlcanzadoPorPosicion[] }
  | { ok: false; error: string };

export function alcanzarJugadoresPorPosiciones(input: {
  divisiones: readonly (DivisionDeRutinaPorPosicion & { nombre: string })[];
  posicionesIds: readonly string[];
  plantel: readonly JugadorDelPlantelParaPosicion[];
}): ResultadoAlcancePorPosicion {
  const divisionIds = new Set(input.divisiones.map((d) => d.divisionAnioId));
  const elegidas = new Set(input.posicionesIds);
  const jugadores: JugadorAlcanzadoPorPosicion[] = [];
  for (const jugador of input.plantel) {
    if (!divisionIds.has(jugador.divisionAnioId)) continue;
    const corresponden = jugador.posicionesIds.filter((id) => elegidas.has(id));
    if (corresponden.length === 0) continue;
    jugadores.push({
      personaId: jugador.personaId,
      divisionAnioId: jugador.divisionAnioId,
      nombre: jugador.nombre,
      divisionNombre: jugador.divisionNombre,
      posicionesQueCorresponden: [...corresponden],
    });
  }
  const alcanzadas = new Set(jugadores.map((j) => j.divisionAnioId));
  const vacia = input.divisiones.find((division) => !alcanzadas.has(division.divisionAnioId));
  if (vacia) {
    return {
      ok: false,
      error: `${vacia.nombre} no tiene jugadores con esas posiciones de juego. La rutina no se guarda vacía.`,
    };
  }
  return { ok: true, jugadores };
}

export type DivisionParaArmarRutinaPorPosicion = {
  divisionAnioId: string;
  nombre: string;
  deporteId: string;
  deporteNombre: string;
};

export type PosicionParaArmarRutina = {
  id: string;
  nombre: string;
  deporteId: string;
};

export type JugadorParaArmarRutinaPorPosicion = {
  personaId: string;
  divisionAnioId: string;
  nombre: string;
  divisionNombre: string;
  posicionesIds: string[];
};

export type RutinaPorPosicionEnLista = {
  id: string;
  objetivos: string[];
  posiciones: string[];
  divisiones: string[];
};

export type RutinaPorPosicionVista = {
  id: string;
  cuerpo: CuerpoPlanValidado;
  posiciones: string[];
  divisiones: string[];
  jugadores: {
    personaId: string;
    nombre: string;
    divisionNombre: string;
    posicionesQueCorresponden: string[];
  }[];
};
