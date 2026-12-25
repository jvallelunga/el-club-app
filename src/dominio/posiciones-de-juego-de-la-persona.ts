/**
 * Lista de posiciones de juego de la Persona, por deporte (#192 / #92).
 * Es plana y opcional: no hay principal ni alternativas.
 */

import type { PosicionDeJuego } from "./posiciones-de-juego";

export const PERMISO_GESTIONAR_POSICIONES_DE_JUEGO =
  "divisiones_anio.gestionar_posiciones_de_juego";

export type EventoHistorialPosicionVista = {
  id: string;
  fecha: string;
  titulo: string;
  detalle: string;
};

/** Un deporte en la ficha: lista actual, catálogo, historial y si se puede editar. */
export type DeporteConPosiciones = {
  deporteId: string;
  nombre: string;
  posiciones: PosicionDeJuego[];
  catalogo: PosicionDeJuego[];
  puedeEditar: boolean;
  historial: EventoHistorialPosicionVista[];
};

const SIN_PLANTEL =
  "Solo se cargan posiciones de juego a quien alguna vez estuvo en un plantel de ese deporte.";
const SOLO_LECTURA =
  "Este deporte está en solo lectura: la lista se ve y no se edita.";

export function errorAlSumarPosicionDeLaPersona(input: {
  estuvoEnPlantel: boolean;
  deporteEditable: boolean;
  ofrecida: boolean;
  yaLaTiene: boolean;
  mismoDeporte: boolean;
}): string | null {
  if (!input.estuvoEnPlantel) return SIN_PLANTEL;
  if (!input.deporteEditable) return SOLO_LECTURA;
  if (!input.mismoDeporte) return "Esa posición de juego no es de este deporte.";
  if (!input.ofrecida) return "Esa posición de juego ya no está en el catálogo.";
  if (input.yaLaTiene) return "Esa posición de juego ya está en la lista.";
  return null;
}

export function errorAlQuitarPosicionDeLaPersona(input: {
  estuvoEnPlantel: boolean;
  deporteEditable: boolean;
  laTiene: boolean;
}): string | null {
  if (!input.estuvoEnPlantel) return SIN_PLANTEL;
  if (!input.deporteEditable) return SOLO_LECTURA;
  if (!input.laTiene) return "Esa posición de juego no está en la lista.";
  return null;
}

/**
 * Admin de Club / Super Admin (permiso a nivel club) editan aunque este año
 * no esté en un plantel. El DT solo si la Persona juega este año en una
 * división-año donde tiene el permiso.
 */
export function puedeEditarListaDePosiciones(input: {
  deporteEditable: boolean;
  permisoClub: boolean;
  permisoEnDivisionDondeJuega: boolean;
  enPlantelDelAnioEnCurso: boolean;
}): boolean {
  if (!input.deporteEditable) return false;
  if (input.permisoClub) return true;
  return input.enPlantelDelAnioEnCurso && input.permisoEnDivisionDondeJuega;
}

/** Año pasado: la pantalla muestra la lista y no la edita. La foto del 31/12 es #193. */
export function pantallaPermiteEditarLista(input: {
  anio: number;
  anioEnCurso: number;
}): boolean {
  return input.anio >= input.anioEnCurso;
}

export function mapaPuedeEditarListas(input: {
  personaIds: readonly string[];
  deporteEditable: boolean;
  pantallaEditable: boolean;
  permisoClub: boolean;
  plantelesDelAnioEnCurso: readonly { personaId: string; divisionAnioId: string }[];
  tienePermisoEnDivision: (divisionAnioId: string) => boolean;
}): Record<string, boolean> {
  const mapa: Record<string, boolean> = {};
  for (const personaId of input.personaIds) {
    const deLaPersona = input.plantelesDelAnioEnCurso.filter((fila) => fila.personaId === personaId);
    mapa[personaId] =
      input.pantallaEditable &&
      puedeEditarListaDePosiciones({
        deporteEditable: input.deporteEditable,
        permisoClub: input.permisoClub,
        permisoEnDivisionDondeJuega: deLaPersona.some((fila) =>
          input.tienePermisoEnDivision(fila.divisionAnioId),
        ),
        enPlantelDelAnioEnCurso: deLaPersona.length > 0,
      });
  }
  return mapa;
}
