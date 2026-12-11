/**
 * Divisiones de un deporte del club (#111–#112): agrupaciones con nombre propio,
 * orden de visualización y condición. Las crea el Admin; el nombre es solo
 * descriptivo. Condición vacía = todos los jugadores de ese deporte. Quién
 * entra a cada una se deriva de la condición (#112): sin vínculo guardado.
 */

import { cumpleCondicion, validarCondicion, type Condicion } from "./condicion";
import {
  jugadorDelDeporte,
  personaDelSocio,
  type JugadorDelDeporte,
  type SocioParaJugar,
} from "./jugadores";

export const LARGO_MAXIMO_NOMBRE_DIVISION = 60;

export const MENSAJE_NOMBRE_DIVISION_REPETIDO =
  "Ya hay una división con ese nombre en este deporte.";

/** Una división de un deporte del club. */
export type Division = {
  id: string;
  clubId: string;
  deporteId: string;
  nombre: string;
  /** Lugar en la lista (1, 2, 3…). */
  orden: number;
  condicion: Condicion;
};

export type DivisionInput = {
  nombre: string;
  /** Sin leer todavía: viene de un form (JSON) y la valida `validarCondicion`. */
  condicion: unknown;
};

export type ErroresDivision = {
  nombre?: string;
  condicion?: string;
};

export type OpcionesValidarDivision = {
  /** Nombres ya usados en el mismo deporte del club. */
  nombresExistentes?: readonly string[];
  /** Al editar, el nombre actual no cuenta como repetido. */
  nombreActual?: string;
};

function mismoNombre(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), "es", { sensitivity: "accent" }) === 0;
}

export function validarDivision(
  input: DivisionInput,
  opciones: OpcionesValidarDivision = {},
): ErroresDivision {
  const errores: ErroresDivision = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné un nombre, por ejemplo «Los Charitos» o «M18».";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_DIVISION) {
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_DIVISION} caracteres.`;
  } else {
    const actual = opciones.nombreActual?.trim() ?? "";
    const repetido = (opciones.nombresExistentes ?? []).some(
      (existente) =>
        mismoNombre(existente, nombre) &&
        !(actual && mismoNombre(existente, actual)),
    );
    if (repetido) errores.nombre = MENSAJE_NOMBRE_DIVISION_REPETIDO;
  }

  const condicion = validarCondicion(input.condicion);
  if (!condicion.ok) {
    errores.condicion = condicion.error;
  }
  return errores;
}

/** Solo para un input que pasó `validarDivision`. */
export function divisionParaGuardar(input: DivisionInput): {
  nombre: string;
  condicion: Condicion;
} {
  const condicion = validarCondicion(input.condicion);
  if (!condicion.ok) {
    throw new Error(`Condición inválida: ${condicion.error}`);
  }
  return {
    nombre: input.nombre.trim(),
    condicion: condicion.condicion,
  };
}

/** Las divisiones en el orden de visualización. A igual orden, por id. */
export function ordenarDivisiones(divisiones: readonly Division[]): Division[] {
  return [...divisiones].sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));
}

/** Deja el orden corrido 1..n respetando el orden actual. */
export function renumerarDivisiones(divisiones: readonly Division[]): Division[] {
  return ordenarDivisiones(divisiones).map((division, indice) => ({
    ...division,
    orden: indice + 1,
  }));
}

/** Sube (−1) o baja (+1) un lugar una división. */
export function moverDivision(
  divisiones: readonly Division[],
  id: string,
  delta: -1 | 1,
): Division[] {
  const ordenada = renumerarDivisiones(divisiones);
  const indice = ordenada.findIndex((division) => division.id === id);
  const destino = indice + delta;
  if (indice < 0 || destino < 0 || destino >= ordenada.length) return ordenada;
  const copia = [...ordenada];
  const [movida] = copia.splice(indice, 1);
  copia.splice(destino, 0, movida!);
  return copia.map((division, i) => ({ ...division, orden: i + 1 }));
}

/** Orden para una división nueva: al final de la lista. */
export function siguienteOrden(divisiones: readonly { orden: number }[]): number {
  if (divisiones.length === 0) return 1;
  return Math.max(...divisiones.map((division) => division.orden)) + 1;
}

/** «0 divisiones», «1 división», «3 divisiones». */
export function textoCantidadDivisiones(cantidad: number): string {
  return cantidad === 1 ? "1 división" : `${cantidad} divisiones`;
}

/** Una división con los jugadores del deporte que cumplen su condición. */
export type DivisionConJugadores = {
  division: Division;
  jugadores: JugadorDelDeporte[];
};

/**
 * Pertenencia derivada (#112): cada jugador del deporte entra en todas las
 * divisiones cuya condición cumple; si no cumple ninguna, queda sin división.
 * Condición vacía = todos. Al cambiar el año o las condiciones, se recalcula.
 */
export type JugadoresPorDivisiones = {
  porDivision: DivisionConJugadores[];
  sinDivision: JugadorDelDeporte[];
};

export function jugadoresPorDivisiones(
  divisiones: readonly Division[],
  socios: readonly SocioParaJugar[],
  anioActual: number,
): JugadoresPorDivisiones {
  const ordenadas = ordenarDivisiones(divisiones);
  const porDivision: DivisionConJugadores[] = ordenadas.map((division) => ({
    division,
    jugadores: socios
      .filter((socio) =>
        cumpleCondicion(division.condicion, personaDelSocio(socio), anioActual),
      )
      .map((socio) => jugadorDelDeporte(socio, anioActual)),
  }));

  const sinDivision = socios
    .filter((socio) => {
      const persona = personaDelSocio(socio);
      return !ordenadas.some((division) =>
        cumpleCondicion(division.condicion, persona, anioActual),
      );
    })
    .map((socio) => jugadorDelDeporte(socio, anioActual));

  return { porDivision, sinDivision };
}

/**
 * Aviso cuando hay ≥1 división y jugadores del deporte que no entran en ninguna.
 * Null si no hay divisiones aún (todos quedan “sin división” por vacío) o si
 * nadie queda afuera.
 */
export function textoAvisoSinDivision(
  cantidadSinDivision: number,
  cantidadDivisiones: number,
): string | null {
  if (cantidadDivisiones < 1 || cantidadSinDivision <= 0) return null;
  if (cantidadSinDivision === 1) {
    return "1 jugador del deporte no entra en ninguna división: revisá las condiciones.";
  }
  return `${cantidadSinDivision} jugadores del deporte no entran en ninguna división: revisá las condiciones.`;
}
