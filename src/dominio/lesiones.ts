/**
 * Lesiones de una Persona (#146, parte de #129). Es historial de la Persona,
 * separado del pase de asistencia (no hay estado «Lesionado» en la asistencia).
 *
 * Estados de actividad: reposo total, diferenciado (carga reducida) y alta
 * médica (lesión cerrada). Una Persona puede tener varias lesiones activas.
 * La evolución de cada lesión es una línea de tiempo de solo agregado.
 */

import { fechaHoyIso } from "./asignacion-roles";
import type { Resultado } from "./resultado";

export const ESTADOS_LESION = ["reposo_total", "diferenciado", "alta"] as const;
export type EstadoLesion = (typeof ESTADOS_LESION)[number];

/** Estados con los que se puede abrir una lesión. */
export const ESTADOS_INICIALES_LESION = ["reposo_total", "diferenciado"] as const;

/** Badge operativo: el estado más restrictivo activo, o ninguno. */
export type EstadoOperativo = Exclude<EstadoLesion, "alta">;

export const ZONAS_CUERPO = [
  "cabeza_cuello",
  "hombro",
  "brazo_codo_muneca_mano",
  "espalda_lumbar",
  "cadera_ingle",
  "muslo",
  "rodilla",
  "pierna_gemelo",
  "tobillo",
  "pie",
  "otra",
] as const;
export type ZonaCuerpo = (typeof ZONAS_CUERPO)[number];

export const LATERALIDADES = ["izquierda", "derecha", "bilateral", "no_aplica"] as const;
export type Lateralidad = (typeof LATERALIDADES)[number];

export const ORIGENES_LESION = ["entrenamiento", "partido", "fuera_del_club"] as const;
export type OrigenLesion = (typeof ORIGENES_LESION)[number];

export const SEVERIDADES = ["leve", "moderada", "grave"] as const;
export type Severidad = (typeof SEVERIDADES)[number];

export const ETIQUETAS_ESTADO_LESION: Record<EstadoLesion, string> = {
  reposo_total: "Reposo total",
  diferenciado: "Diferenciado",
  alta: "Alta médica",
};

export const ETIQUETAS_ZONA_CUERPO: Record<ZonaCuerpo, string> = {
  cabeza_cuello: "Cabeza / cuello",
  hombro: "Hombro",
  brazo_codo_muneca_mano: "Brazo / codo / muñeca / mano",
  espalda_lumbar: "Espalda / lumbar",
  cadera_ingle: "Cadera / ingle",
  muslo: "Muslo",
  rodilla: "Rodilla",
  pierna_gemelo: "Pierna / gemelo",
  tobillo: "Tobillo",
  pie: "Pie",
  otra: "Otra",
};

export const MENSAJE_ESTADO_INICIAL_INVALIDO =
  "Al crear la lesión el estado tiene que ser Reposo total o Diferenciado.";
export const MENSAJE_FECHA_INICIO_INVALIDA = "Ingresá una fecha de inicio válida.";
export const MENSAJE_ZONA_INVALIDA = "Elegí la zona del cuerpo de la lista.";
export const MENSAJE_DESCRIPCION_OBLIGATORIA = "Contá el diagnóstico o una descripción corta.";
export const MENSAJE_DESCRIPCION_LARGA = "La descripción puede tener hasta 200 caracteres.";
export const MENSAJE_NOTAS_LARGAS = "Las notas pueden tener hasta 1000 caracteres.";
export const MENSAJE_NOTA_EVOLUCION_LARGA = "La nota puede tener hasta 1000 caracteres.";
export const MENSAJE_LATERALIDAD_INVALIDA = "La lateralidad elegida no es válida.";
export const MENSAJE_ORIGEN_INVALIDO = "El origen elegido no es válido.";
export const MENSAJE_SEVERIDAD_INVALIDA = "La severidad elegida no es válida.";
export const MENSAJE_ESTIMADA_INVALIDA =
  "La fecha estimada de alta tiene que ser válida y no anterior al inicio.";
export const MENSAJE_EVOLUCION_VACIA = "Cargá un cambio de estado o una nota.";
export const MENSAJE_ESTADO_EVOLUCION_INVALIDO = "El estado elegido no es válido.";
export const MENSAJE_MISMO_ESTADO = "La lesión ya está en ese estado.";
export const MENSAJE_LESION_CERRADA = "La lesión ya tiene el alta: no se puede volver a abrir.";
export const MENSAJE_ALTA_REAL_INVALIDA =
  "La fecha de alta tiene que ser válida y no anterior al inicio de la lesión.";
export const MENSAJE_ALTA_REAL_SIN_ALTA = "La fecha de alta solo va al dar el alta médica.";

const DESCRIPCION_MAX = 200;
const NOTAS_MAX = 1000;

export type Lesion = {
  id: string;
  clubId: string;
  personaId: string;
  fechaInicio: string;
  estado: EstadoLesion;
  zonaCuerpo: ZonaCuerpo;
  descripcion: string;
  lateralidad: Lateralidad | null;
  origen: OrigenLesion | null;
  severidad: Severidad | null;
  fechaEstimadaAlta: string | null;
  fechaAltaReal: string | null;
  notas: string | null;
};

export type DatosAltaLesion = {
  fechaInicio: string;
  estado: EstadoLesion;
  zonaCuerpo: ZonaCuerpo;
  descripcion: string;
  lateralidad: Lateralidad | null;
  origen: OrigenLesion | null;
  severidad: Severidad | null;
  fechaEstimadaAlta: string | null;
  notas: string | null;
};

export type EntradaEvolucion = {
  fechaHora: string;
  estadoAnterior: EstadoLesion | null;
  estadoNuevo: EstadoLesion | null;
  nota: string | null;
};

/** Entrada de la línea de tiempo ya guardada, con su autor. */
export type EntradaPersistida = EntradaEvolucion & {
  lesionId: string;
  autorId: string;
  autorNombre: string | null;
};

export type LesionConEvolucion = Lesion & { evolucion: EntradaPersistida[] };

/** Lo que ve quien tiene `lesiones.ver` sobre una Persona; `puedeGestionar` habilita las acciones. */
export type FichaDeLesiones = { lesiones: LesionConEvolucion[]; puedeGestionar: boolean };

function esFechaIso(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

function enCatalogo<T extends string>(catalogo: readonly T[], valor: string): valor is T {
  return (catalogo as readonly string[]).includes(valor);
}

function textoOpcional(valor: string | null | undefined): string | null {
  const limpio = (valor ?? "").trim();
  return limpio === "" ? null : limpio;
}

export type EntradaAltaLesion = {
  fechaInicio?: string | null;
  estado?: string | null;
  zonaCuerpo?: string | null;
  descripcion?: string | null;
  lateralidad?: string | null;
  origen?: string | null;
  severidad?: string | null;
  fechaEstimadaAlta?: string | null;
  notas?: string | null;
};

export function validarAltaLesion(
  entrada: EntradaAltaLesion,
): Resultado<{ valor: DatosAltaLesion }> {
  const fechaInicio = (entrada.fechaInicio ?? "").trim();
  if (!esFechaIso(fechaInicio)) return { ok: false, error: MENSAJE_FECHA_INICIO_INVALIDA };

  const estado = (entrada.estado ?? "").trim();
  if (!enCatalogo(ESTADOS_INICIALES_LESION, estado)) {
    return { ok: false, error: MENSAJE_ESTADO_INICIAL_INVALIDO };
  }

  const zona = (entrada.zonaCuerpo ?? "").trim();
  if (!enCatalogo(ZONAS_CUERPO, zona)) return { ok: false, error: MENSAJE_ZONA_INVALIDA };

  const descripcion = (entrada.descripcion ?? "").trim();
  if (descripcion === "") return { ok: false, error: MENSAJE_DESCRIPCION_OBLIGATORIA };
  if (descripcion.length > DESCRIPCION_MAX) return { ok: false, error: MENSAJE_DESCRIPCION_LARGA };

  const lateralidad = textoOpcional(entrada.lateralidad);
  if (lateralidad !== null && !enCatalogo(LATERALIDADES, lateralidad)) {
    return { ok: false, error: MENSAJE_LATERALIDAD_INVALIDA };
  }
  const origen = textoOpcional(entrada.origen);
  if (origen !== null && !enCatalogo(ORIGENES_LESION, origen)) {
    return { ok: false, error: MENSAJE_ORIGEN_INVALIDO };
  }
  const severidad = textoOpcional(entrada.severidad);
  if (severidad !== null && !enCatalogo(SEVERIDADES, severidad)) {
    return { ok: false, error: MENSAJE_SEVERIDAD_INVALIDA };
  }
  const estimada = textoOpcional(entrada.fechaEstimadaAlta);
  if (estimada !== null && (!esFechaIso(estimada) || estimada < fechaInicio)) {
    return { ok: false, error: MENSAJE_ESTIMADA_INVALIDA };
  }
  const notas = textoOpcional(entrada.notas);
  if (notas !== null && notas.length > NOTAS_MAX) return { ok: false, error: MENSAJE_NOTAS_LARGAS };

  return {
    ok: true,
    valor: {
      fechaInicio,
      estado,
      zonaCuerpo: zona,
      descripcion,
      lateralidad: lateralidad as Lateralidad | null,
      origen: origen as OrigenLesion | null,
      severidad: severidad as Severidad | null,
      fechaEstimadaAlta: estimada,
      notas,
    },
  };
}

export type EntradaEvolucionNueva = {
  estadoNuevo?: string | null;
  nota?: string | null;
  /** Solo con el alta. Por defecto hoy. */
  fechaAltaReal?: string | null;
};

/**
 * Aplica un cambio de estado y/o una nota. Devuelve la lesión actualizada y la
 * entrada que se agrega a la evolución. `ahora` es un instante ISO.
 */
export function registrarEvolucion(
  lesion: Lesion,
  entrada: EntradaEvolucionNueva,
  ahora: string,
  hoy: string = fechaHoyIso(new Date(ahora)),
): { ok: true; lesion: Lesion; entrada: EntradaEvolucion } | { ok: false; error: string } {
  const estadoNuevoTexto = textoOpcional(entrada.estadoNuevo);
  const nota = textoOpcional(entrada.nota);
  const fechaAltaTexto = textoOpcional(entrada.fechaAltaReal);

  if (estadoNuevoTexto === null && nota === null) {
    return { ok: false, error: MENSAJE_EVOLUCION_VACIA };
  }
  if (nota !== null && nota.length > NOTAS_MAX) {
    return { ok: false, error: MENSAJE_NOTA_EVOLUCION_LARGA };
  }

  if (estadoNuevoTexto === null) {
    if (fechaAltaTexto !== null) return { ok: false, error: MENSAJE_ALTA_REAL_SIN_ALTA };
    return {
      ok: true,
      lesion,
      entrada: { fechaHora: ahora, estadoAnterior: null, estadoNuevo: null, nota },
    };
  }

  if (!enCatalogo(ESTADOS_LESION, estadoNuevoTexto)) {
    return { ok: false, error: MENSAJE_ESTADO_EVOLUCION_INVALIDO };
  }
  const estadoNuevo: EstadoLesion = estadoNuevoTexto;
  if (lesion.estado === "alta") return { ok: false, error: MENSAJE_LESION_CERRADA };
  if (estadoNuevo === lesion.estado) return { ok: false, error: MENSAJE_MISMO_ESTADO };
  if (estadoNuevo !== "alta" && fechaAltaTexto !== null) {
    return { ok: false, error: MENSAJE_ALTA_REAL_SIN_ALTA };
  }

  let fechaAltaReal: string | null = null;
  if (estadoNuevo === "alta") {
    fechaAltaReal = fechaAltaTexto ?? hoy;
    if (!esFechaIso(fechaAltaReal) || fechaAltaReal < lesion.fechaInicio) {
      return { ok: false, error: MENSAJE_ALTA_REAL_INVALIDA };
    }
  }

  return {
    ok: true,
    lesion: { ...lesion, estado: estadoNuevo, fechaAltaReal },
    entrada: {
      fechaHora: ahora,
      estadoAnterior: lesion.estado,
      estadoNuevo,
      nota,
    },
  };
}

/** `fecha_inicio` ≤ fecha y (`fecha_alta_real` nula o fecha < `fecha_alta_real`). */
export function lesionCubreLaFecha(
  lesion: Pick<Lesion, "fechaInicio" | "fechaAltaReal">,
  fecha: string,
): boolean {
  return (
    lesion.fechaInicio <= fecha &&
    (lesion.fechaAltaReal === null || fecha < lesion.fechaAltaReal)
  );
}

/** Lo mínimo de una entrada de evolución para reconstruir el estado en una fecha. */
export type CambioDeEstado = { fechaHora: string; estadoNuevo: EstadoLesion | null };

export type LesionParaEstado = Pick<Lesion, "personaId" | "estado" | "fechaInicio" | "fechaAltaReal"> & {
  /** Línea de tiempo de la lesión. Sin ella solo se conoce el estado actual. */
  evolucion?: readonly CambioDeEstado[];
};

/**
 * Estado operativo de UNA lesión en `fecha`, o null si no la cubre (antes de
 * `fecha_inicio` o desde `fecha_alta_real`). La cobertura sale de las fechas de la
 * lesión, así una lesión hoy en `alta` sigue contando en las fechas en que estaba
 * activa. El estado de ese día se reconstruye de la evolución: el último cambio a
 * reposo/diferenciado registrado hasta esa fecha; si todos son posteriores (lesión
 * cargada con fecha de inicio pasada), el primero. Sin evolución, el estado actual.
 */
export function estadoDeLesionEnFecha(
  lesion: Omit<LesionParaEstado, "personaId">,
  fecha: string,
): EstadoOperativo | null {
  if (!lesionCubreLaFecha(lesion, fecha)) return null;
  const cambios = [...(lesion.evolucion ?? [])]
    .filter(
      (c): c is { fechaHora: string; estadoNuevo: EstadoOperativo } =>
        c.estadoNuevo !== null && c.estadoNuevo !== "alta",
    )
    .sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
  const hastaLaFecha = cambios.filter((c) => c.fechaHora.slice(0, 10) <= fecha);
  const elegido = hastaLaFecha.at(-1) ?? cambios[0];
  if (elegido) return elegido.estadoNuevo;
  return lesion.estado === "alta" ? null : lesion.estado;
}

/**
 * Badge operativo por Persona en una fecha: `reposo_total` por sobre
 * `diferenciado`; ninguno (null) si no hay lesiones activas ese día (incluidas
 * las que hoy ya tienen el alta). No expone diagnóstico.
 */
export function estadoOperativoPorFecha(
  personaIds: readonly string[],
  lesiones: readonly LesionParaEstado[],
  fecha: string = fechaHoyIso(),
): Record<string, EstadoOperativo | null> {
  const resultado: Record<string, EstadoOperativo | null> = {};
  for (const id of personaIds) resultado[id] = null;
  for (const lesion of lesiones) {
    if (!(lesion.personaId in resultado)) continue;
    const estado = estadoDeLesionEnFecha(lesion, fecha);
    if (estado === "reposo_total") {
      resultado[lesion.personaId] = "reposo_total";
    } else if (estado === "diferenciado" && resultado[lesion.personaId] === null) {
      resultado[lesion.personaId] = "diferenciado";
    }
  }
  return resultado;
}
