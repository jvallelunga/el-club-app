/**
 * Plan del día de entrenamiento (#184 / #90).
 * Objetivos del día y filas con bloque, minutos, intensidad, objetivo,
 * actividad y puntos a tener en cuenta. Sin tiempo acumulado.
 * Un plan puede abarcar varias divisiones-año y se vincula a la sesión
 * de cada una en esa fecha. El cuerpo (objetivos y filas) se reutiliza
 * en las rutinas de ratos libres (#185).
 */

export const PERMISO_VER_PLAN = "entrenamientos.ver_plan";
export const PERMISO_GESTIONAR_PLAN = "entrenamientos.gestionar_plan";

export const INTENSIDADES_PLAN = ["MEDIA", "ALTA", "POR DIVISIÓN"] as const;
export type IntensidadPlan = (typeof INTENSIDADES_PLAN)[number];

const OBJETIVO_DIA_MAX = 200;
const BLOQUE_MAX = 40;
const TEXTO_FILA_MAX = 500;
const MINUTOS_MAX = 300;

export type FilaPlanInput = {
  bloque: string;
  minutos: number | string;
  intensidad: string;
  objetivo: string;
  actividad: string;
  puntos: string;
  contenidoId: string | null;
};

export type FilaPlanValidada = {
  bloque: string;
  minutos: number;
  intensidad: IntensidadPlan;
  objetivo: string;
  actividad: string;
  puntos: string;
  contenidoId: string | null;
};

export type CuerpoPlanInput = {
  objetivos: readonly string[];
  filas: readonly FilaPlanInput[];
};

export type CuerpoPlanValidado = {
  objetivos: string[];
  filas: FilaPlanValidada[];
};

export type ResultadoCuerpoPlan =
  | { ok: true; datos: CuerpoPlanValidado }
  | { ok: false; error: string };

export type ResultadoFechaPlan =
  | { ok: true; fecha: string }
  | { ok: false; error: string };

export type SesionParaVinculo = {
  id: string;
  fecha: string;
};

export type DivisionParaVinculo = {
  divisionAnioId: string;
  sesiones: readonly SesionParaVinculo[];
};

export type VinculoPlanSesion = {
  divisionAnioId: string;
  sesionId: string;
};

export type ResultadoVinculosPlan =
  | { ok: true; vinculos: VinculoPlanSesion[] }
  | { ok: false; error: string };

function fechaReal(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [anio, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

export function validarFechaPlan(valor: string): ResultadoFechaPlan {
  const fecha = valor.trim();
  if (!fechaReal(fecha)) return { ok: false, error: "La fecha no es válida." };
  return { ok: true, fecha };
}

export function esIntensidadPlan(valor: string): valor is IntensidadPlan {
  return (INTENSIDADES_PLAN as readonly string[]).includes(valor);
}

function minutosDe(valor: number | string): number | null {
  const numero = typeof valor === "number" ? valor : Number(String(valor).trim());
  if (!Number.isInteger(numero) || numero < 1 || numero > MINUTOS_MAX) return null;
  return numero;
}

function textoObligatorio(valor: string, max: number): string | null {
  const limpio = valor.trim().replace(/\s+/g, " ");
  if (!limpio || limpio.length > max) return null;
  return limpio;
}

export function validarCuerpoPlan(input: CuerpoPlanInput): ResultadoCuerpoPlan {
  const objetivos = input.objetivos.map((o) => o.trim()).filter(Boolean);
  if (objetivos.length === 0) {
    return { ok: false, error: "El plan necesita al menos un objetivo del día." };
  }
  for (const objetivo of objetivos) {
    if (objetivo.length > OBJETIVO_DIA_MAX) {
      return {
        ok: false,
        error: `Cada objetivo del día puede tener hasta ${OBJETIVO_DIA_MAX} caracteres.`,
      };
    }
  }
  if (input.filas.length === 0) {
    return { ok: false, error: "El plan necesita al menos una actividad." };
  }

  const filas: FilaPlanValidada[] = [];
  for (const fila of input.filas) {
    const bloque = textoObligatorio(fila.bloque, BLOQUE_MAX);
    if (!bloque) return { ok: false, error: "Cada actividad necesita un bloque." };
    const minutos = minutosDe(fila.minutos);
    if (minutos === null) {
      return {
        ok: false,
        error: "Los minutos de cada actividad tienen que ser un entero mayor a cero.",
      };
    }
    const intensidad = fila.intensidad.trim().toUpperCase().replace(/\s+/g, " ");
    const intensidadNormal =
      intensidad === "POR DIVISION" ? "POR DIVISIÓN" : intensidad;
    if (!esIntensidadPlan(intensidadNormal)) {
      return {
        ok: false,
        error: "La intensidad tiene que ser MEDIA, ALTA o POR DIVISIÓN.",
      };
    }
    const objetivo = textoObligatorio(fila.objetivo, TEXTO_FILA_MAX);
    if (!objetivo) return { ok: false, error: "Cada fila necesita un objetivo." };
    const actividad = textoObligatorio(fila.actividad, TEXTO_FILA_MAX);
    if (!actividad) return { ok: false, error: "Cada fila necesita una actividad." };
    const puntos = textoObligatorio(fila.puntos, TEXTO_FILA_MAX);
    if (!puntos) {
      return { ok: false, error: "Cada fila necesita los puntos a tener en cuenta." };
    }
    const contenidoId = fila.contenidoId?.trim() ? fila.contenidoId.trim() : null;
    filas.push({
      bloque,
      minutos,
      intensidad: intensidadNormal,
      objetivo,
      actividad,
      puntos,
      contenidoId,
    });
  }

  return { ok: true, datos: { objetivos, filas } };
}

/**
 * Cada división-año del plan se vincula a su sesión de esa fecha.
 * Una sola sesión: se toma esa. Varias: hay que nombrar cuál.
 * Cero sesiones: el plan no se guarda y no se crea ninguna sesión.
 */
export function resolverVinculosDelPlan(input: {
  fecha: string;
  divisiones: readonly DivisionParaVinculo[];
  sesionesElegidas: Readonly<Record<string, string>>;
}): ResultadoVinculosPlan {
  if (input.divisiones.length === 0) {
    return { ok: false, error: "El plan necesita al menos una división." };
  }
  const vinculos: VinculoPlanSesion[] = [];
  const vistos = new Set<string>();
  for (const division of input.divisiones) {
    if (vistos.has(division.divisionAnioId)) {
      return { ok: false, error: "El plan no puede repetir una división." };
    }
    vistos.add(division.divisionAnioId);
    const delDia = division.sesiones.filter((sesion) => sesion.fecha === input.fecha);
    if (delDia.length === 0) {
      return {
        ok: false,
        error: "Cada división del plan necesita una sesión en esa fecha.",
      };
    }
    if (delDia.length === 1) {
      vinculos.push({
        divisionAnioId: division.divisionAnioId,
        sesionId: delDia[0]!.id,
      });
      continue;
    }
    const elegida = input.sesionesElegidas[division.divisionAnioId]?.trim() ?? "";
    if (!elegida || !delDia.some((sesion) => sesion.id === elegida)) {
      return {
        ok: false,
        error: "Hay más de una sesión en esa fecha: elegí a cuál se vincula el plan.",
      };
    }
    vinculos.push({ divisionAnioId: division.divisionAnioId, sesionId: elegida });
  }
  return { ok: true, vinculos };
}

/** Año de la división-año: el de la fecha del plan, porque las sesiones son de ese año. */
export function anioDeLaFechaPlan(fecha: string): number {
  return Number(fecha.slice(0, 4));
}

export type PlanDelDiaEnLista = {
  id: string;
  fecha: string;
  objetivos: string[];
  divisiones: { divisionAnioId: string; nombre: string }[];
};

export type PlanDelDiaVista = {
  id: string;
  fecha: string;
  cuerpo: CuerpoPlanValidado;
  vinculos: (VinculoPlanSesion & {
    divisionNombre: string;
    horaInicio: string;
    horaFin: string;
  })[];
};

export type DivisionParaArmarPlan = {
  id: string;
  nombre: string;
  deporteNombre: string;
};

export type SesionParaArmarPlan = {
  id: string;
  divisionId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

/** Contenido de la base, para asociarlo a una fila del plan o de la rutina. */
export type ContenidoParaPlan = {
  id: string;
  titulo: string;
};

/** Plan del día vinculado a una sesión. */
export type PlanDeLaSesion = {
  id: string;
  fecha: string;
};
