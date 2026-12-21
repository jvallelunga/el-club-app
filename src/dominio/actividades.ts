/**
 * Actividad del club (#219): agrupa las divisiones de un deporte habilitado.
 * Tiene nombre, condición y un formato opcional del deporte. Toda división
 * pertenece a una actividad.
 */

import {
  CONDICION_VACIA,
  validarCondicion,
  type Condicion,
} from "./condicion";

export const LARGO_MAXIMO_NOMBRE_ACTIVIDAD = 60;

export const MENSAJE_NOMBRE_ACTIVIDAD_REPETIDO =
  "Ya hay una actividad con ese nombre en este deporte.";

export const MENSAJE_FORMATO_AJENO =
  "Elegí un formato de este deporte, o dejalo sin formato.";

export const MENSAJE_DEPORTE_NO_HABILITADO =
  "Ese deporte no está habilitado en el club.";

export type FormatoDelDeporte = {
  id: string;
  deporteId: string;
  nombre: string;
  tipoCancha: string | null;
};

export type Actividad = {
  id: string;
  clubId: string;
  deporteId: string;
  nombre: string;
  condicion: Condicion;
  formatoId: string | null;
  archivada?: boolean;
};

export type ActividadInput = {
  nombre: string;
  condicion: unknown;
  formatoId: string | null;
};

export type ErroresActividad = {
  nombre?: string;
  condicion?: string;
  formato?: string;
};

export type OpcionesValidarActividad = {
  formatosDelDeporte?: readonly FormatoDelDeporte[];
  nombresExistentes?: readonly string[];
  nombreActual?: string;
};

function mismoNombre(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), "es", { sensitivity: "accent" }) === 0;
}

export function formatoElegible(
  formatoId: string | null,
  formatos: readonly FormatoDelDeporte[],
  deporteId: string,
): boolean {
  if (formatoId === null || formatoId === "") return true;
  return formatos.some(
    (formato) => formato.id === formatoId && formato.deporteId === deporteId,
  );
}

export function puedeCrearActividadEnDeporte(deporte: {
  enClub: boolean;
  archivado: boolean;
}): boolean {
  return deporte.enClub && !deporte.archivado;
}

export function validarActividad(
  input: ActividadInput,
  opciones: OpcionesValidarActividad = {},
): ErroresActividad {
  const errores: ErroresActividad = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné un nombre, por ejemplo «Rugby infantil».";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_ACTIVIDAD) {
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_ACTIVIDAD} caracteres.`;
  } else {
    const actual = opciones.nombreActual?.trim() ?? "";
    const repetido = (opciones.nombresExistentes ?? []).some(
      (existente) =>
        mismoNombre(existente, nombre) && !(actual && mismoNombre(existente, actual)),
    );
    if (repetido) errores.nombre = MENSAJE_NOMBRE_ACTIVIDAD_REPETIDO;
  }

  const condicion = validarCondicion(input.condicion);
  if (!condicion.ok) errores.condicion = condicion.error;

  const formatoId = input.formatoId?.trim() ? input.formatoId.trim() : null;
  if (formatoId) {
    const formatos = opciones.formatosDelDeporte ?? [];
    const deporteId = formatos[0]?.deporteId;
    if (
      !deporteId ||
      !formatoElegible(formatoId, formatos, deporteId)
    ) {
      errores.formato = MENSAJE_FORMATO_AJENO;
    }
  }
  return errores;
}

/** Solo para un input que pasó `validarActividad`. */
export function actividadParaGuardar(input: ActividadInput): {
  nombre: string;
  condicion: Condicion;
  formatoId: string | null;
} {
  const condicion = validarCondicion(input.condicion);
  if (!condicion.ok) {
    throw new Error(`Condición inválida: ${condicion.error}`);
  }
  const formatoId = input.formatoId?.trim() ? input.formatoId.trim() : null;
  return {
    nombre: input.nombre.trim(),
    condicion: condicion.condicion,
    formatoId,
  };
}

/**
 * Al migrar, cada deporte del club recibe una actividad con el nombre del
 * deporte y solo la condición que el club le había sumado. La del catálogo
 * se descarta.
 */
export function actividadMigradaDesdeDeporteDelClub(
  nombreDeporte: string,
  condicionClub: Condicion,
): { nombre: string; condicion: Condicion; formatoId: null } {
  return {
    nombre: nombreDeporte.trim(),
    condicion: condicionClub,
    formatoId: null,
  };
}

export function textoCantidadActividades(cantidad: number): string {
  return cantidad === 1 ? "1 actividad" : `${cantidad} actividades`;
}

export { CONDICION_VACIA };
