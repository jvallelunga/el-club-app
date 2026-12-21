/**
 * Torneo (#201): un deporte, un año calendario, condición, puntuación y desempate.
 * Lo arma su creador. Sin chequeos, puede jugar cualquier jugador de ese deporte
 * en ese año. Rugby y los nombres que empiezan por «Rugby » arrancan con las
 * reglas del Torneo del Interior; el resto, con 3, 1 y 0 y sin bonus.
 */

import { validarCondicion, type Condicion } from "./condicion";
import { ANIO_MAXIMO, ANIO_MINIMO, anioSoloLectura } from "./division-anio";

export const PERMISO_VER_TORNEOS = "torneos.ver";
export const PERMISO_GESTIONAR_TORNEOS = "torneos.gestionar";

export const LARGO_MAXIMO_NOMBRE_TORNEO = 80;

export type TipoBonusOfensivo = "tries" | "diferencia";

export type CriterioDesempate =
  | "puntos_entre_igualados"
  | "tries_entre_igualados"
  | "diferencia_tantos_entre_igualados"
  | "diferencia_tantos_tabla"
  | "tantos_a_favor"
  | "puntos"
  | "diferencia_tantos";

export const ETIQUETA_CRITERIO_DESEMPATE: Record<CriterioDesempate, string> = {
  puntos_entre_igualados: "Puntos entre los igualados",
  tries_entre_igualados: "Tries entre los igualados",
  diferencia_tantos_entre_igualados: "Diferencia de tantos entre los igualados",
  diferencia_tantos_tabla: "Diferencia de tantos en la tabla",
  tantos_a_favor: "Tantos a favor",
  puntos: "Puntos",
  diferencia_tantos: "Diferencia de tantos",
};

export type BonusOfensivo = {
  tipo: TipoBonusOfensivo;
  n: number;
  puntos: number;
};

export type BonusDefensivo = {
  margen: number;
  puntos: number;
};

export type PuntuacionTorneo = {
  ganado: number;
  empate: number;
  perdido: number;
  bonusOfensivo: BonusOfensivo | null;
  bonusDefensivo: BonusDefensivo | null;
};

export type TorneoInput = {
  nombre: string;
  deporteId: string;
  anio: number;
  condicion: unknown;
  puntuacion: PuntuacionTorneo;
  desempate: readonly string[];
};

export type TorneoGuardado = {
  nombre: string;
  deporteId: string;
  anio: number;
  condicion: Condicion;
  puntuacion: PuntuacionTorneo;
  desempate: CriterioDesempate[];
};

export type DeporteParaTorneo = {
  id: string;
  nombre: string;
};

export type TorneoEnLista = {
  id: string;
  nombre: string;
  anio: number;
  deporteNombre: string;
  logoUrl: string | null;
};

/** Lo que el formulario de alta y edición muestra y envía. */
export type TorneoParaFormulario = {
  nombre: string;
  deporteId: string;
  anio: number;
  condicion: Condicion;
  puntuacion: PuntuacionTorneo;
  desempate: CriterioDesempate[];
  logoUrl: string | null;
};

export type TorneoDetalle = TorneoParaFormulario & {
  id: string;
  clubId: string | null;
  logoRuta: string | null;
  deporteNombre: string;
  soloLectura: boolean;
  deporteYAnioFijos: boolean;
  puedeBorrar: boolean;
};

export function esTipoBonusOfensivo(valor: string): valor is TipoBonusOfensivo {
  return valor === "tries" || valor === "diferencia";
}

export type ContextoValidarTorneo = {
  anioEnCurso: number;
  deportes: readonly DeporteParaTorneo[];
  /** Presente al editar. */
  actual?: {
    deporteId: string;
    anio: number;
    divisionesAnioAnotadas: number;
  };
};

export type ResultadoValidarTorneo =
  | { ok: true; torneo: TorneoGuardado }
  | { ok: false; error: string };

const CRITERIOS_RUGBY: readonly CriterioDesempate[] = [
  "puntos_entre_igualados",
  "tries_entre_igualados",
  "diferencia_tantos_entre_igualados",
  "diferencia_tantos_tabla",
  "tantos_a_favor",
];

const CRITERIOS_OTROS: readonly CriterioDesempate[] = [
  "puntos",
  "diferencia_tantos",
  "tantos_a_favor",
];

/** Rugby y los nombres que empiezan por «Rugby ». */
export function deporteRecibeReglasDeRugby(nombre: string): boolean {
  const clave = nombre.trim().toLocaleLowerCase("es");
  return clave === "rugby" || clave.startsWith("rugby ");
}

export function puntuacionPorDefecto(nombreDeporte: string): PuntuacionTorneo {
  if (deporteRecibeReglasDeRugby(nombreDeporte)) {
    return {
      ganado: 4,
      empate: 2,
      perdido: 0,
      bonusOfensivo: { tipo: "tries", n: 4, puntos: 1 },
      bonusDefensivo: { margen: 7, puntos: 1 },
    };
  }
  return {
    ganado: 3,
    empate: 1,
    perdido: 0,
    bonusOfensivo: null,
    bonusDefensivo: null,
  };
}

export function criteriosDesempateDisponibles(
  nombreDeporte: string,
): readonly CriterioDesempate[] {
  return deporteRecibeReglasDeRugby(nombreDeporte) ? CRITERIOS_RUGBY : CRITERIOS_OTROS;
}

export function desempatePorDefecto(nombreDeporte: string): CriterioDesempate[] {
  return [...criteriosDesempateDisponibles(nombreDeporte)];
}

export function esCriterioDesempate(valor: string): valor is CriterioDesempate {
  return valor in ETIQUETA_CRITERIO_DESEMPATE;
}

export function torneoSoloLectura(anio: number, anioEnCurso: number): boolean {
  return anioSoloLectura(anio, anioEnCurso);
}

export function puedeCambiarDeporteYAnio(divisionesAnioAnotadas: number): boolean {
  return divisionesAnioAnotadas === 0;
}

export function puedeBorrarTorneo(params: {
  hayResultadoConfirmado: boolean;
  hayPropuestaPendiente: boolean;
}): boolean {
  return !params.hayResultadoConfirmado && !params.hayPropuestaPendiente;
}

export const MENSAJE_NOMBRE = "El torneo necesita un nombre.";
export const MENSAJE_NOMBRE_LARGO = `El nombre no puede pasar de ${LARGO_MAXIMO_NOMBRE_TORNEO} caracteres.`;
export const MENSAJE_DEPORTE = "Elegí un deporte del torneo.";
export const MENSAJE_ANIO = "El año tiene que ser un año calendario.";
export const MENSAJE_ANIO_PASADO = "Un torneo de un año anterior se ve y no se edita.";
export const MENSAJE_DEPORTE_ANIO_FIJOS =
  "Desde la primera división-año anotada no se puede cambiar el deporte ni el año.";
export const MENSAJE_PUNTUACION = "La puntuación tiene que ser un número entero de 0 o más.";
export const MENSAJE_BONUS = "El bonus necesita un umbral de 1 o más y puntos de 0 o más.";
export const MENSAJE_DESEMPATE = "El desempate tiene que usar criterios de ese deporte, sin repetir.";
export const MENSAJE_DESEMPATE_VACIO = "El desempate necesita al menos un criterio.";

function enteroNoNegativo(valor: number): boolean {
  return Number.isInteger(valor) && valor >= 0;
}

function validarPuntuacion(puntuacion: PuntuacionTorneo): string | null {
  if (
    !enteroNoNegativo(puntuacion.ganado) ||
    !enteroNoNegativo(puntuacion.empate) ||
    !enteroNoNegativo(puntuacion.perdido)
  ) {
    return MENSAJE_PUNTUACION;
  }
  const ofensivo = puntuacion.bonusOfensivo;
  if (ofensivo) {
    if (ofensivo.tipo !== "tries" && ofensivo.tipo !== "diferencia") return MENSAJE_BONUS;
    if (!Number.isInteger(ofensivo.n) || ofensivo.n < 1 || !enteroNoNegativo(ofensivo.puntos)) {
      return MENSAJE_BONUS;
    }
  }
  const defensivo = puntuacion.bonusDefensivo;
  if (defensivo) {
    if (
      !Number.isInteger(defensivo.margen) ||
      defensivo.margen < 0 ||
      !enteroNoNegativo(defensivo.puntos)
    ) {
      return MENSAJE_BONUS;
    }
  }
  return null;
}

export function validarTorneo(
  input: TorneoInput,
  contexto: ContextoValidarTorneo,
): ResultadoValidarTorneo {
  if (contexto.actual && torneoSoloLectura(contexto.actual.anio, contexto.anioEnCurso)) {
    return { ok: false, error: MENSAJE_ANIO_PASADO };
  }

  const nombre = input.nombre.trim();
  if (!nombre) return { ok: false, error: MENSAJE_NOMBRE };
  if (nombre.length > LARGO_MAXIMO_NOMBRE_TORNEO) {
    return { ok: false, error: MENSAJE_NOMBRE_LARGO };
  }

  const deporte = contexto.deportes.find((item) => item.id === input.deporteId);
  if (!deporte) return { ok: false, error: MENSAJE_DEPORTE };

  if (!Number.isInteger(input.anio) || input.anio < ANIO_MINIMO || input.anio > ANIO_MAXIMO) {
    return { ok: false, error: MENSAJE_ANIO };
  }
  if (torneoSoloLectura(input.anio, contexto.anioEnCurso)) {
    return { ok: false, error: MENSAJE_ANIO_PASADO };
  }

  if (contexto.actual && !puedeCambiarDeporteYAnio(contexto.actual.divisionesAnioAnotadas)) {
    if (input.deporteId !== contexto.actual.deporteId || input.anio !== contexto.actual.anio) {
      return { ok: false, error: MENSAJE_DEPORTE_ANIO_FIJOS };
    }
  }

  const condicion = validarCondicion(input.condicion);
  if (!condicion.ok) return { ok: false, error: condicion.error };

  const errorPuntuacion = validarPuntuacion(input.puntuacion);
  if (errorPuntuacion) return { ok: false, error: errorPuntuacion };

  if (input.desempate.length === 0) return { ok: false, error: MENSAJE_DESEMPATE_VACIO };
  const disponibles = new Set<string>(criteriosDesempateDisponibles(deporte.nombre));
  const vistos = new Set<string>();
  const desempate: CriterioDesempate[] = [];
  for (const criterio of input.desempate) {
    if (!esCriterioDesempate(criterio) || !disponibles.has(criterio) || vistos.has(criterio)) {
      return { ok: false, error: MENSAJE_DESEMPATE };
    }
    vistos.add(criterio);
    desempate.push(criterio);
  }

  return {
    ok: true,
    torneo: {
      nombre,
      deporteId: deporte.id,
      anio: input.anio,
      condicion: condicion.condicion,
      puntuacion: input.puntuacion,
      desempate,
    },
  };
}

export function nBonusOfensivoPorDefecto(tipo: TipoBonusOfensivo): number {
  return tipo === "diferencia" ? 3 : 4;
}

export const BUCKET_LOGOS_TORNEO = "logos-torneo";

const LOGO_TIPOS = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const LOGO_TAMANIO_MAX = 2 * 1024 * 1024;
const LOGO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const LOGO_TORNEO_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export function validarArchivoLogoTorneo(tipo: string, tamanio: number): string | null {
  if (!LOGO_TIPOS.includes(tipo as (typeof LOGO_TIPOS)[number])) {
    return "El logo tiene que ser PNG, JPG, WebP o GIF.";
  }
  if (tamanio > LOGO_TAMANIO_MAX) {
    return "El logo no puede pesar más de 2 MB.";
  }
  return null;
}

export function rutaLogoTorneo(
  clubId: string | null,
  torneoId: string,
  tipo: string,
): string {
  const ext = LOGO_EXTENSIONES[tipo] ?? "png";
  const carpeta = clubId ?? "externo";
  return `${carpeta}/${torneoId}.${ext}`;
}
