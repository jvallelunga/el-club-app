/**
 * Archivado de un deporte del club o una división (#126). Si ya tuvo plantel
 * (jugadores, staff o eventos de historial) no se borra: deja de usarse para
 * armar el año en curso y los años pasados quedan en solo lectura. Sin
 * plantel, se borra del todo. Una división-año vacía no cuenta como plantel.
 * Una exclusión reincorporada tampoco: después de quitar no obliga a archivar.
 * Una exclusión que sigue abierta sí.
 */

export type ConteosDePlantel = {
  jugadores: number;
  staff: number;
  eventos: number;
};

export type ResolucionAlRetirar = "archivar" | "borrar";

/** Sigue abierta mientras `reincorporado_en` es null. Cerrada, no es historial. */
export function exclusionCuentaComoHistorial(reincorporadoEn: string | null): boolean {
  return reincorporadoEn === null;
}

/**
 * Eventos de historial más exclusiones que siguen abiertas. Una fila con
 * `reincorporado_en` no suma: quitar después de reincorporar deja el año
 * borrable si no queda plantel, staff ni otro historial.
 */
export function eventosQueArchivan(
  eventos: number,
  exclusiones: readonly { reincorporadoEn: string | null }[],
): number {
  const abiertas = exclusiones.filter((fila) =>
    exclusionCuentaComoHistorial(fila.reincorporadoEn),
  ).length;
  return eventos + abiertas;
}

export function resolucionAlRetirar(conteos: ConteosDePlantel): ResolucionAlRetirar {
  if (conteos.jugadores > 0 || conteos.staff > 0 || conteos.eventos > 0) return "archivar";
  return "borrar";
}

export function listasParaElAnioEnCurso<T extends { archivado: boolean }>(
  items: readonly T[],
  deporteArchivado: boolean,
): { paraArmar: T[]; archivados: T[] } {
  if (deporteArchivado) return { paraArmar: [], archivados: [...items] };
  return {
    paraArmar: items.filter((item) => !item.archivado),
    archivados: items.filter((item) => item.archivado),
  };
}

/** El año en curso y los futuros se arman, salvo que esté archivado. Un pasado no. */
export function sePuedeArmarElAnio(input: {
  anio: number;
  anioEnCurso: number;
  archivado: boolean;
}): boolean {
  if (input.archivado) return false;
  return input.anio >= input.anioEnCurso;
}

export const TEXTO_ARCHIVAR =
  "Se archiva. Deja de aparecer para armar el año en curso. El historial y los años pasados quedan, en solo lectura.";

export function textoAlRetirarDivision(tuvoPlantel: boolean): string {
  if (tuvoPlantel) return TEXTO_ARCHIVAR;
  return "Se borra del todo: nunca tuvo jugadores ni staff.";
}

export function textoAlRetirarDeporte(tuvoPlantel: boolean): string {
  if (tuvoPlantel) return TEXTO_ARCHIVAR;
  return "Se borra del club: nunca tuvo jugadores ni staff.";
}

export function textoAlRetirarActividad(tuvoPlantel: boolean): string {
  if (tuvoPlantel) {
    return "Se archiva. Sus divisiones se archivan con ella. Deja de aparecer para armar el año en curso. El historial y los años pasados quedan, en solo lectura.";
  }
  return "Se borra del todo: nunca tuvo jugadores ni staff. Sus divisiones se borran con ella.";
}

export const MENSAJE_ARCHIVADO_SOLO_LECTURA =
  "Archivado: se consulta en solo lectura.";
