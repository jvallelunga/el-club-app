/**
 * Pase de asistencia de una sesión (#150 / #151 / #132). Presencia,
 * participación y justificación van separados. Sin marca queda Sin cargar.
 * No hay estado Lesionado: el badge operativo sugiere la participación.
 * El staff no entra.
 */

import type { EstadoOperativo } from "./lesiones";

export const PRESENCIAS = ["presente", "ausente"] as const;
export type Presencia = (typeof PRESENCIAS)[number];

export const PARTICIPACIONES = ["normal", "diferenciado", "no_entreno"] as const;
export type Participacion = (typeof PARTICIPACIONES)[number];

export const ETIQUETAS_PARTICIPACION: Record<Participacion, string> = {
  normal: "Normal",
  diferenciado: "Diferenciado",
  no_entreno: "No entrenó",
};

/** Vista de la UI de #128 hasta que #151 traiga la nueva. */
export const ESTADOS_ASISTENCIA = ["presente", "ausente", "justificado"] as const;
export type EstadoAsistencia = (typeof ESTADOS_ASISTENCIA)[number];

export const MENSAJE_PRESENCIA_INVALIDA =
  "La presencia tiene que ser Presente o Ausente.";

export const MENSAJE_PARTICIPACION_INVALIDA =
  "Si está Presente, la participación tiene que ser Normal, Diferenciado o No entrenó.";

export const MENSAJE_PARTICIPACION_EN_AUSENTE =
  "Si está Ausente, no puede tener participación.";

export const MENSAJE_JUSTIFICADA_EN_PRESENTE =
  "Si está Presente, no puede quedar Justificado.";

export const MENSAJE_JUSTIFICADA_EN_AUSENTE =
  "Si está Ausente, hay que indicar si está Justificado o Sin justificar.";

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
  presencia: Presencia;
  participacion: Participacion | null;
  justificada: boolean | null;
  nota: string | null;
};

export type FilaDePase = {
  personaId: string;
  nombre: string;
  enConflicto: boolean;
  /** Null es Sin cargar. Vista legacy para la UI de #128. */
  estado: EstadoAsistencia | null;
  presencia: Presencia | null;
  participacion: Participacion | null;
  justificada: boolean | null;
  nota: string;
};

export type ConteosAsistencia = {
  presentes: number;
  normales: number;
  diferenciados: number;
  noEntreno: number;
  /** Ausentes sin justificar (compat con la UI de #128). */
  ausentes: number;
  justificados: number;
  sinJustificar: number;
  sinCargar: number;
};

export function esPresencia(valor: string): valor is Presencia {
  return (PRESENCIAS as readonly string[]).includes(valor);
}

export function esParticipacion(valor: string): valor is Participacion {
  return (PARTICIPACIONES as readonly string[]).includes(valor);
}

export function esEstadoAsistencia(valor: string): valor is EstadoAsistencia {
  return (ESTADOS_ASISTENCIA as readonly string[]).includes(valor);
}

/** Presente → normal; Ausente → sin justificar; Justificado → ausente justificado. */
export function desdeEstadoLegacy(estado: EstadoAsistencia): {
  presencia: Presencia;
  participacion: Participacion | null;
  justificada: boolean | null;
} {
  if (estado === "presente") {
    return { presencia: "presente", participacion: "normal", justificada: false };
  }
  if (estado === "justificado") {
    return { presencia: "ausente", participacion: null, justificada: true };
  }
  return { presencia: "ausente", participacion: null, justificada: false };
}

/** Compat UI #128: cualquier Presente se ve Presente; Ausente justificado → Justificado. */
export function aEstadoLegacy(
  marca: Pick<MarcaAsistencia, "presencia" | "justificada">,
): EstadoAsistencia {
  if (marca.presencia === "presente") return "presente";
  return marca.justificada ? "justificado" : "ausente";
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
  const porPersona = new Map(marcas.map((marca) => [marca.personaId, marca]));
  return plantel.map((jugador) => {
    const marca = porPersona.get(jugador.personaId);
    if (!marca) {
      return {
        personaId: jugador.personaId,
        nombre: jugador.nombre,
        enConflicto: jugador.enConflicto,
        estado: null,
        presencia: null,
        participacion: null,
        justificada: null,
        nota: "",
      };
    }
    return {
      personaId: jugador.personaId,
      nombre: jugador.nombre,
      enConflicto: jugador.enConflicto,
      estado: aEstadoLegacy(marca),
      presencia: marca.presencia,
      participacion: marca.participacion,
      justificada: marca.justificada,
      nota: marca.nota ?? "",
    };
  });
}

export function conteosDe(
  filas: readonly Pick<FilaDePase, "presencia" | "participacion" | "justificada">[],
): ConteosAsistencia {
  const conteos: ConteosAsistencia = {
    presentes: 0,
    normales: 0,
    diferenciados: 0,
    noEntreno: 0,
    ausentes: 0,
    justificados: 0,
    sinJustificar: 0,
    sinCargar: 0,
  };
  for (const fila of filas) {
    if (fila.presencia === "presente") {
      conteos.presentes += 1;
      if (fila.participacion === "normal") conteos.normales += 1;
      else if (fila.participacion === "diferenciado") conteos.diferenciados += 1;
      else if (fila.participacion === "no_entreno") conteos.noEntreno += 1;
    } else if (fila.presencia === "ausente") {
      if (fila.justificada) {
        conteos.justificados += 1;
      } else {
        conteos.ausentes += 1;
        conteos.sinJustificar += 1;
      }
    } else {
      conteos.sinCargar += 1;
    }
  }
  return conteos;
}

/** Presentes / (Presentes + Ausentes cargados). Null si nadie está cargado. */
export function porcentajeDeSesion(conteos: ConteosAsistencia): number | null {
  const cargados = conteos.presentes + conteos.justificados + conteos.sinJustificar;
  if (cargados === 0) return null;
  return Math.round((conteos.presentes / cargados) * 100);
}

/**
 * Cabecera de sesión / listado: % · Presentes con desglose · Ausentes con
 * desglose. Sin cargar solo si queda alguno.
 */
export function textoConteos(conteos: ConteosAsistencia): string {
  const pct = porcentajeDeSesion(conteos);
  const ausentes = conteos.justificados + conteos.sinJustificar;
  const partes = [
    pct === null ? "—" : `${pct} %`,
    `Presentes ${conteos.presentes} (N ${conteos.normales} · D ${conteos.diferenciados} · No ${conteos.noEntreno})`,
    `Ausentes ${ausentes} (J ${conteos.justificados} · S ${conteos.sinJustificar})`,
  ];
  if (conteos.sinCargar > 0) partes.push(`Sin cargar ${conteos.sinCargar}`);
  return partes.join(" · ");
}

/** Reposo → No entrenó; Diferenciado → Diferenciado; sin lesión → Normal. */
export function participacionSugeridaPorLesion(
  estado: EstadoOperativo | null | undefined,
): Participacion {
  if (estado === "reposo_total") return "no_entreno";
  if (estado === "diferenciado") return "diferenciado";
  return "normal";
}

function conCamposLegacy(fila: FilaDePase): FilaDePase {
  if (fila.presencia === null) {
    return { ...fila, estado: null };
  }
  return {
    ...fila,
    estado: aEstadoLegacy({
      presencia: fila.presencia,
      justificada: fila.justificada,
    }),
  };
}

/**
 * Toque Presente / Ausente. Si ya estaba en esa presencia, vuelve a Sin cargar.
 * Al pasar a Presente, preselecciona participación por lesión. Al pasar a
 * Ausente, default Sin justificar. La nota queda.
 */
export function aplicarPresencia(
  fila: FilaDePase,
  presencia: Presencia,
  lesion?: EstadoOperativo | null,
): FilaDePase {
  if (fila.presencia === presencia) {
    return conCamposLegacy({
      ...fila,
      presencia: null,
      participacion: null,
      justificada: null,
    });
  }
  if (presencia === "presente") {
    return conCamposLegacy({
      ...fila,
      presencia: "presente",
      participacion: participacionSugeridaPorLesion(lesion),
      justificada: false,
    });
  }
  return conCamposLegacy({
    ...fila,
    presencia: "ausente",
    participacion: null,
    justificada: false,
  });
}

export function cambiarParticipacion(
  fila: FilaDePase,
  participacion: Participacion,
): FilaDePase {
  if (fila.presencia !== "presente") return fila;
  return conCamposLegacy({ ...fila, participacion, justificada: false });
}

export function cambiarJustificada(fila: FilaDePase, justificada: boolean): FilaDePase {
  if (fila.presencia !== "ausente") return fila;
  return conCamposLegacy({ ...fila, participacion: null, justificada });
}

/**
 * Pone Presente a todos. Sin mapa de lesiones → Normal; con lesión activa
 * preselecciona como el toque individual. La nota de cada uno queda.
 */
export function marcarTodosPresente(
  filas: readonly FilaDePase[],
  lesiones?: Readonly<Record<string, EstadoOperativo | null | undefined>>,
): FilaDePase[] {
  return filas.map((fila) =>
    aplicarPresencia(
      { ...fila, presencia: null, participacion: null, justificada: null },
      "presente",
      lesiones?.[fila.personaId],
    ),
  );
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
  marcas: readonly {
    sesionId: string;
    personaId: string;
    presencia: Presencia;
    participacion: Participacion | null;
    justificada: boolean | null;
  }[],
  sesionIds: readonly string[],
): Record<string, ConteosAsistencia> {
  const enPlantel = new Set(plantelIds);
  const porSesion = new Map<
    string,
    Pick<FilaDePase, "presencia" | "participacion" | "justificada">[]
  >();
  for (const sesionId of sesionIds) {
    porSesion.set(
      sesionId,
      plantelIds.map(() => ({
        presencia: null,
        participacion: null,
        justificada: null,
      })),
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
    if (indice >= 0) {
      filas[indice] = {
        presencia: marca.presencia,
        participacion: marca.participacion,
        justificada: marca.justificada,
      };
    }
  }
  const resultado: Record<string, ConteosAsistencia> = {};
  for (const [sesionId, filas] of porSesion) resultado[sesionId] = conteosDe(filas);
  return resultado;
}

export function validarCoherenciaDeMarca(input: {
  presencia: string;
  participacion: string | null;
  justificada: boolean | null;
}): { ok: true } | { ok: false; error: string } {
  if (!esPresencia(input.presencia)) {
    return { ok: false, error: MENSAJE_PRESENCIA_INVALIDA };
  }
  if (input.presencia === "presente") {
    if (input.participacion === null || !esParticipacion(input.participacion)) {
      return { ok: false, error: MENSAJE_PARTICIPACION_INVALIDA };
    }
    if (input.justificada === true) {
      return { ok: false, error: MENSAJE_JUSTIFICADA_EN_PRESENTE };
    }
    return { ok: true };
  }
  if (input.participacion !== null) {
    return { ok: false, error: MENSAJE_PARTICIPACION_EN_AUSENTE };
  }
  if (input.justificada !== true && input.justificada !== false) {
    return { ok: false, error: MENSAJE_JUSTIFICADA_EN_AUSENTE };
  }
  return { ok: true };
}

export function validarMarcasDeAsistencia(input: {
  plantelIds: readonly string[];
  marcas: readonly {
    personaId: string;
    presencia: string;
    participacion: string | null;
    justificada: boolean | null;
    nota: string;
  }[];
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
    const coherencia = validarCoherenciaDeMarca(marca);
    if (!coherencia.ok) return coherencia;
    const nota = marca.nota.trim();
    if (nota.length > NOTA_MAX) return { ok: false, error: MENSAJE_NOTA_LARGA };
    marcas.push({
      personaId: marca.personaId,
      presencia: marca.presencia as Presencia,
      participacion: marca.participacion as Participacion | null,
      justificada: marca.justificada,
      nota: nota.length > 0 ? nota : null,
    });
  }
  return { ok: true, marcas };
}

/** Entrada de la UI #128: estado Presente / Ausente / Justificado + nota. */
export function validarMarcasLegacyDeAsistencia(input: {
  plantelIds: readonly string[];
  marcas: readonly { personaId: string; estado: string; nota: string }[];
}): { ok: true; marcas: MarcaAsistencia[] } | { ok: false; error: string } {
  const convertidas: {
    personaId: string;
    presencia: string;
    participacion: string | null;
    justificada: boolean | null;
    nota: string;
  }[] = [];
  for (const marca of input.marcas) {
    if (!esEstadoAsistencia(marca.estado)) {
      return { ok: false, error: MENSAJE_ESTADO_INVALIDO };
    }
    const campos = desdeEstadoLegacy(marca.estado);
    convertidas.push({
      personaId: marca.personaId,
      presencia: campos.presencia,
      participacion: campos.participacion,
      justificada: campos.justificada,
      nota: marca.nota,
    });
  }
  return validarMarcasDeAsistencia({ plantelIds: input.plantelIds, marcas: convertidas });
}
