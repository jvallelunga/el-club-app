/**
 * Staff de una división-año (#124): los puestos viven en el año, no en la
 * división a secas. Un año arranca vacío; traer el staff del anterior es una
 * acción aparte y no copia jugadores. El staff no se marca «en conflicto».
 * Los años pasados son solo lectura.
 */

import { anioSoloLectura } from "./division-anio";
import {
  validarAsignacionStaff,
  type AsignacionExistente,
  type ClavePuestoStaff,
  type PersonaStaffResuelta,
} from "./staff";

export const MENSAJE_STAFF_SOLO_LECTURA = "Año pasado: el staff es solo lectura.";

export const MENSAJE_SIN_STAFF_ANTERIOR =
  "El año anterior no tiene staff para traer.";

export const TEXTO_STAFF_VACIO = "Todavía no hay staff en este año.";

/** Puesto de una persona en una división-año. Sin estado «en conflicto». */
export type AsignacionStaffAnio = AsignacionExistente;

export type ResultadoTraerStaff =
  | { ok: true; copiados: AsignacionStaffAnio[] }
  | { ok: false; error: string };

function mismaAsignacion(a: AsignacionStaffAnio, b: AsignacionStaffAnio): boolean {
  return (
    a.puesto === b.puesto &&
    a.socioId === b.socioId &&
    a.staffPersonaId === b.staffPersonaId
  );
}

/**
 * Copia los puestos del año anterior que todavía no están en este.
 * No evalúa edad ni sexo: el staff no entra en conflicto.
 */
export function traerStaffDelAnioAnterior(input: {
  anio: number;
  anioEnCurso: number;
  anterior: readonly AsignacionStaffAnio[];
  actual: readonly AsignacionStaffAnio[];
}): ResultadoTraerStaff {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  if (input.anterior.length === 0) {
    return { ok: false, error: MENSAJE_SIN_STAFF_ANTERIOR };
  }
  const copiados = input.anterior.filter(
    (puesto) => !input.actual.some((ya) => mismaAsignacion(ya, puesto)),
  );
  return { ok: true, copiados: [...copiados] };
}

export type ResultadoAsignarStaff =
  | { ok: true; puesto: ClavePuestoStaff; persona: PersonaStaffResuelta }
  | { ok: false; error: string };

/** Alta de un puesto en el año. Falla en un año pasado o si ya estaba. */
export function asignarPuestoEnElAnio(input: {
  anio: number;
  anioEnCurso: number;
  puesto: string;
  persona: PersonaStaffResuelta;
  asignaciones: readonly AsignacionStaffAnio[];
}): ResultadoAsignarStaff {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  const error = validarAsignacionStaff({
    puesto: input.puesto,
    persona: input.persona,
    asignaciones: input.asignaciones,
  });
  if (error) return { ok: false, error };
  return {
    ok: true,
    puesto: input.puesto as ClavePuestoStaff,
    persona: input.persona,
  };
}

export type ResultadoQuitarStaff = { ok: true } | { ok: false; error: string };

/** Baja de un puesto de ese año. No borra la ficha ni el socio. */
export function quitarPuestoEnElAnio(input: {
  anio: number;
  anioEnCurso: number;
  asignacionId: string;
  idsEnElAnio: readonly string[];
}): ResultadoQuitarStaff {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) {
    return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
  }
  if (!input.idsEnElAnio.includes(input.asignacionId)) {
    return { ok: false, error: "Esa asignación ya no está en este año." };
  }
  return { ok: true };
}

/** Qué puede hacer el Admin con el staff de ese año. Nunca hay «en conflicto». */
export function accionesStaffDelAnio(
  anio: number,
  anioEnCurso: number,
): {
  soloLectura: boolean;
  puedeAsignar: boolean;
  puedeQuitar: boolean;
  puedeTraer: boolean;
} {
  const soloLectura = anioSoloLectura(anio, anioEnCurso);
  return {
    soloLectura,
    puedeAsignar: !soloLectura,
    puedeQuitar: !soloLectura,
    puedeTraer: !soloLectura,
  };
}
