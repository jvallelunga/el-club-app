/**
 * Rutinas para ratos libres por grupo de jugadores (#185 / #90).
 * El cuerpo es el mismo que el plan del día. Los jugadores se eligen
 * en el momento; no hay entidad grupo. No lleva fecha ni sesión.
 */

import type { CuerpoPlanValidado } from "./plan-del-dia";

export type JugadorDeRutinaInput = {
  personaId: string;
  divisionAnioId: string;
};

export type JugadorDeRutinaValidado = {
  personaId: string;
  divisionAnioId: string;
};

export type ResultadoJugadoresDeRutina =
  | { ok: true; jugadores: JugadorDeRutinaValidado[] }
  | { ok: false; error: string };

export function validarJugadoresDeRutina(
  jugadores: readonly JugadorDeRutinaInput[],
): ResultadoJugadoresDeRutina {
  const validados: JugadorDeRutinaValidado[] = [];
  const vistos = new Set<string>();
  for (const jugador of jugadores) {
    const personaId = jugador.personaId.trim();
    const divisionAnioId = jugador.divisionAnioId.trim();
    if (!personaId || !divisionAnioId) continue;
    if (vistos.has(personaId)) {
      return { ok: false, error: "La rutina no puede repetir un jugador." };
    }
    vistos.add(personaId);
    validados.push({ personaId, divisionAnioId });
  }
  if (validados.length === 0) {
    return { ok: false, error: "La rutina necesita al menos un jugador." };
  }
  return { ok: true, jugadores: validados };
}

export type JugadorParaArmarRutina = {
  personaId: string;
  divisionAnioId: string;
  nombre: string;
  divisionNombre: string;
};

export type RutinaRatosLibresEnLista = {
  id: string;
  objetivos: string[];
  jugadores: { personaId: string; nombre: string; divisionNombre: string }[];
};

export type RutinaRatosLibresVista = {
  id: string;
  cuerpo: CuerpoPlanValidado;
  jugadores: { personaId: string; nombre: string; divisionNombre: string }[];
};
