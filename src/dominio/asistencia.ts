/**
 * Pase de asistencia de una sesión (#132). Solo jugadores del plantel:
 * Presente, Ausente o Justificado, con nota opcional. Sin estado queda
 * Sin cargar. No hay estado Lesionado. El staff no entra en este pase.
 */

export const ESTADOS_ASISTENCIA = ["presente", "ausente", "justificado"] as const;

export type EstadoAsistencia = (typeof ESTADOS_ASISTENCIA)[number];

export const MENSAJE_ESTADO_INVALIDO =
  "El estado tiene que ser Presente, Ausente o Justificado.";

export const MENSAJE_SOLO_PLANTEL = "La asistencia es solo de jugadores del plantel.";

export const MENSAJE_NOTA_LARGA = "La nota puede tener hasta 200 caracteres.";

export const MENSAJE_ASISTENCIA_GUARDADA = "Asistencia guardada.";

const NOTA_MAX = 200;

export type JugadorParaPase = {
  personaId: string;
  nombre: string;
  enConflicto: boolean;
};

export type MarcaAsistencia = {
  personaId: string;
  estado: EstadoAsistencia;
  nota: string | null;
};

export type FilaDePase = {
  personaId: string;
  nombre: string;
  enConflicto: boolean;
  /** Null es Sin cargar. */
  estado: EstadoAsistencia | null;
  nota: string;
};

export type ConteosAsistencia = {
  presentes: number;
  ausentes: number;
  justificados: number;
  sinCargar: number;
};

export function esEstadoAsistencia(valor: string): valor is EstadoAsistencia {
  return (ESTADOS_ASISTENCIA as readonly string[]).includes(valor);
}

/** Al menos una marca: el esquema no borra ni pisa esa sesión. */
export function sesionTieneAsistencia(cantidadDeMarcas: number): boolean {
  return cantidadDeMarcas > 0;
}

/**
 * El pase es el plantel, en el orden que llega. Una marca de alguien que no
 * está no se muestra. Sin marca, el jugador queda Sin cargar.
 */
export function armarPase(
  plantel: readonly JugadorParaPase[],
  marcas: readonly MarcaAsistencia[],
): FilaDePase[] {
  const porSocio = new Map(marcas.map((marca) => [marca.personaId, marca]));
  return plantel.map((jugador) => {
    const marca = porSocio.get(jugador.personaId);
    return {
      personaId: jugador.personaId,
      nombre: jugador.nombre,
      enConflicto: jugador.enConflicto,
      estado: marca?.estado ?? null,
      nota: marca?.nota ?? "",
    };
  });
}

export function conteosDe(filas: readonly Pick<FilaDePase, "estado">[]): ConteosAsistencia {
  const conteos: ConteosAsistencia = {
    presentes: 0,
    ausentes: 0,
    justificados: 0,
    sinCargar: 0,
  };
  for (const fila of filas) {
    if (fila.estado === "presente") conteos.presentes += 1;
    else if (fila.estado === "ausente") conteos.ausentes += 1;
    else if (fila.estado === "justificado") conteos.justificados += 1;
    else conteos.sinCargar += 1;
  }
  return conteos;
}

export function textoConteos(conteos: ConteosAsistencia): string {
  return `Presentes ${conteos.presentes} · Ausentes ${conteos.ausentes} · Justificados ${conteos.justificados} · Sin cargar ${conteos.sinCargar}`;
}

/** Pone Presente a todos. La nota de cada uno queda. */
export function marcarTodosPresente(filas: readonly FilaDePase[]): FilaDePase[] {
  return filas.map((fila) => ({ ...fila, estado: "presente" }));
}

export function textoAvisoSesionSuspendida(motivo: string | null): string {
  const limpio = motivo?.trim() ?? "";
  if (limpio.length > 0) return `Sesión suspendida (${limpio}). No se pasa asistencia.`;
  return "Sesión suspendida. No se pasa asistencia.";
}

/**
 * Conteos guardados de cada sesión, contando solo jugadores que siguen en
 * el plantel. Quien no tiene marca está Sin cargar.
 */
export function conteosPorSesion(
  plantelIds: readonly string[],
  marcas: readonly { sesionId: string; personaId: string; estado: EstadoAsistencia }[],
  sesionIds: readonly string[],
): Record<string, ConteosAsistencia> {
  const enPlantel = new Set(plantelIds);
  const porSesion = new Map<string, { estado: EstadoAsistencia | null }[]>();
  for (const sesionId of sesionIds) {
    porSesion.set(
      sesionId,
      plantelIds.map(() => ({ estado: null })),
    );
  }
  const vistos = new Map<string, Set<string>>();
  for (const marca of marcas) {
    if (!enPlantel.has(marca.personaId)) continue;
    const filas = porSesion.get(marca.sesionId);
    if (!filas) continue;
    const ya = vistos.get(marca.sesionId) ?? new Set<string>();
    if (ya.has(marca.personaId)) continue;
    ya.add(marca.personaId);
    vistos.set(marca.sesionId, ya);
    const indice = plantelIds.indexOf(marca.personaId);
    if (indice >= 0) filas[indice] = { estado: marca.estado };
  }
  const resultado: Record<string, ConteosAsistencia> = {};
  for (const [sesionId, filas] of porSesion) resultado[sesionId] = conteosDe(filas);
  return resultado;
}

export function validarMarcasDeAsistencia(input: {
  plantelIds: readonly string[];
  marcas: readonly { personaId: string; estado: string; nota: string }[];
}): { ok: true; marcas: MarcaAsistencia[] } | { ok: false; error: string } {
  const enPlantel = new Set(input.plantelIds);
  const vistos = new Set<string>();
  const marcas: MarcaAsistencia[] = [];
  for (const marca of input.marcas) {
    if (!enPlantel.has(marca.personaId)) return { ok: false, error: MENSAJE_SOLO_PLANTEL };
    if (vistos.has(marca.personaId)) {
      return { ok: false, error: "Cada jugador se marca una sola vez." };
    }
    vistos.add(marca.personaId);
    if (!esEstadoAsistencia(marca.estado)) return { ok: false, error: MENSAJE_ESTADO_INVALIDO };
    const nota = marca.nota.trim();
    if (nota.length > NOTA_MAX) return { ok: false, error: MENSAJE_NOTA_LARGA };
    marcas.push({
      personaId: marca.personaId,
      estado: marca.estado,
      nota: nota.length > 0 ? nota : null,
    });
  }
  return { ok: true, marcas };
}
