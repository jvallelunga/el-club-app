/**
 * División-año (#120, #121, #123): la instancia de una división en un año
 * calendario. Se muestra al elegir el año aunque no esté grabada; la fila
 * nace en la primera edición. Los pasados son solo lectura; el en curso y
 * los futuros se pueden editar. El plantel es explícito. Quien está y no
 * cumple la condición efectiva queda en conflicto, con el motivo: no se lo
 * saca solo. Traer el año anterior copia socios del plantel, no excluidos
 * ni una marca de conflicto: el conflicto se calcula al leer. Los candidatos
 * cumplen esa condición y todavía no están.
 */

import {
  condicionEfectiva,
  cumpleCondicionEfectiva,
  edadEnElAnio,
  type Condicion,
  type CondicionEfectiva,
  type Sexo,
} from "./condicion";
import {
  motivoNoPuedeAnotar,
  nombreCompleto,
  personaDelSocio,
  type SocioParaJugar,
} from "./jugadores";
import {
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "./permisos-efectivos";

export const ANIO_MINIMO = 1900;
export const ANIO_MAXIMO = 2100;

/**
 * Abrir o leer el año alcanza con ver la división-año o gestionar jugadores
 * en algún alcance del club. Sumar o quitar sigue pidiendo gestionar_jugadores
 * en esa división-año.
 */
export function puedeAbrirElAnioDeLaDivision(efectivos: PermisosEfectivos): boolean {
  return (
    tienePermisoEnAlgunAlcance(efectivos, "divisiones_anio.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "divisiones_anio.gestionar_jugadores")
  );
}

/** Años hacia atrás y hacia adelante que ofrece el selector, además del en curso. */
const ANIOS_ATRAS = 5;
const ANIOS_ADELANTE = 2;

/**
 * El año que se muestra. Sin un año válido en la URL, el en curso.
 * Un año fuera de 1900–2100 tampoco se acepta.
 */
export function anioPedido(valor: string | undefined, anioEnCurso: number): number {
  if (!valor || !/^\d{4}$/.test(valor)) return anioEnCurso;
  const anio = Number(valor);
  if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) return anioEnCurso;
  return anio;
}

/** Pasado = solo lectura. El año en curso y los futuros se pueden preparar. */
export function anioSoloLectura(anio: number, anioEnCurso: number): boolean {
  return anio < anioEnCurso;
}

export const MENSAJE_FECHAS_FUERA_DEL_ANIO =
  "El inicio y el fin de actividades tienen que estar dentro de";

export const MENSAJE_INICIO_POSTERIOR =
  "El inicio de actividades no puede ser posterior al fin.";

/** Rango inclusive de fechas (`YYYY-MM-DD`). Cruza dominio, datos y UI. */
export type Periodo = {
  inicio: string;
  fin: string;
};

export type PeriodoDeActividades = Periodo & {
  /** True si la división-año tiene fechas propias; false si vale el default del año. */
  propio: boolean;
};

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

function anioDeFecha(valor: string): number {
  return Number(valor.slice(0, 4));
}

/**
 * Período efectivo para generar sesiones. Sin fechas propias, 1/1–31/12
 * del año de la división-año.
 */
export function periodoEfectivoDeDivisionAnio(input: {
  anio: number;
  inicio: string | null;
  fin: string | null;
}): PeriodoDeActividades {
  if (input.inicio && input.fin) {
    return { inicio: input.inicio, fin: input.fin, propio: true };
  }
  return {
    inicio: `${input.anio}-01-01`,
    fin: `${input.anio}-12-31`,
    propio: false,
  };
}

/**
 * Valida o limpia el período propio. Vacío en ambos vuelve al default del año
 * (guarda null/null). Una sola fecha o fechas inválidas se rechazan.
 */
export function validarPeriodoDeActividades(input: {
  anio: number;
  inicio: string;
  fin: string;
}):
  | { ok: true; inicio: string | null; fin: string | null }
  | { ok: false; error: string } {
  const inicio = input.inicio.trim();
  const fin = input.fin.trim();
  if (!inicio && !fin) {
    return { ok: true, inicio: null, fin: null };
  }
  if (!inicio || !fin) {
    return {
      ok: false,
      error: "Completá el inicio y el fin de actividades, o borrá las dos fechas.",
    };
  }
  if (!fechaReal(inicio)) {
    return { ok: false, error: "La fecha de inicio no es válida." };
  }
  if (!fechaReal(fin)) {
    return { ok: false, error: "La fecha de fin no es válida." };
  }
  if (anioDeFecha(inicio) !== input.anio || anioDeFecha(fin) !== input.anio) {
    return {
      ok: false,
      error: `${MENSAJE_FECHAS_FUERA_DEL_ANIO} ${input.anio}.`,
    };
  }
  if (inicio > fin) {
    return { ok: false, error: MENSAJE_INICIO_POSTERIOR };
  }
  return { ok: true, inicio, fin };
}

/** «Del 02/03/2026 al 28/11/2026». */
export function textoPeriodoDeActividades(inicio: string, fin: string): string {
  const mostrar = (fecha: string) => {
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
  };
  return `Del ${mostrar(inicio)} al ${mostrar(fin)}`;
}

/**
 * Años del selector de jugadores del deporte: una ventana alrededor del en
 * curso. Si el elegido cae afuera (un link viejo), igual entra para que se
 * pueda ver.
 */
export function aniosDelSelector(anioEnCurso: number, anioElegido: number): number[] {
  const desde = Math.min(anioEnCurso - ANIOS_ATRAS, anioElegido);
  const hasta = Math.max(anioEnCurso + ANIOS_ADELANTE, anioElegido);
  const anios: number[] = [];
  for (let anio = desde; anio <= hasta; anio += 1) anios.push(anio);
  return anios;
}

/**
 * Años del selector de una división: los que ya tienen división-año grabada,
 * más el en curso, el siguiente (para prepararlo) y el elegido (por si llegó
 * por URL sin estar grabado). Sin grabados, quedan al menos el en curso y
 * el siguiente. La página sin `?anio=` sigue abriendo el en curso.
 */
export function aniosDelSelectorDeDivision(
  aniosGrabados: readonly number[],
  anioEnCurso: number,
  anioElegido: number,
): number[] {
  return [
    ...new Set([...aniosGrabados, anioEnCurso, anioEnCurso + 1, anioElegido]),
  ].sort((a, b) => a - b);
}

/** Un socio como se muestra en el plantel o entre los candidatos. */
export type SocioEnDivisionAnio = {
  personaId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año de la división-año. */
  edad: number;
};

/**
 * Jugador confirmado del plantel. En conflicto si no cumple la condición
 * efectiva de ese año: se lo agregó a mano así, o dejó de cumplir después.
 * El motivo es el de ahora. Dejarlo es no quitarlo: el marcado sigue.
 */
export type JugadorEnPlantel = SocioEnDivisionAnio & {
  enConflicto: boolean;
  motivo: string | null;
};

export type CondicionesDeLaDivisionAnio = {
  condicionDeporte: Condicion;
  condicionClub: Condicion;
  condicionDivision: Condicion;
};

function ordenarSocios(socios: readonly SocioParaJugar[]): SocioParaJugar[] {
  return [...socios].sort(
    (a, b) =>
      a.apellido.localeCompare(b.apellido, "es") ||
      a.nombre.localeCompare(b.nombre, "es") ||
      a.id.localeCompare(b.id),
  );
}

function socioEnListado(socio: SocioParaJugar, anio: number): SocioEnDivisionAnio {
  return {
    personaId: socio.id,
    nombre: nombreCompleto(socio),
    sexo: socio.sexo,
    edad: edadEnElAnio(socio.nacimiento, anio),
  };
}

function efectivaDe(condiciones: CondicionesDeLaDivisionAnio): CondicionEfectiva {
  return condicionEfectiva(
    condiciones.condicionDeporte,
    condiciones.condicionClub,
    condiciones.condicionDivision,
  );
}

function jugadorEnPlantel(
  socio: SocioParaJugar,
  anio: number,
  efectiva: CondicionEfectiva,
): JugadorEnPlantel {
  const motivo = motivoNoPuedeAnotar(efectiva, personaDelSocio(socio), anio);
  return {
    ...socioEnListado(socio, anio),
    enConflicto: motivo !== null,
    motivo,
  };
}

/**
 * Socios que cumplen la condición efectiva en ese año calendario y todavía
 * no están en el plantel. La exclusión y el arrastre se filtran después, en
 * aplicarExclusiones (#122): esta lista es «quienes cumplen».
 */
export function candidatosDeDivisionAnio(
  input: CondicionesDeLaDivisionAnio & {
    socios: readonly SocioParaJugar[];
    anio: number;
    personaIdsEnPlantel: readonly string[];
  },
): SocioEnDivisionAnio[] {
  const enPlantel = new Set(input.personaIdsEnPlantel);
  const efectiva = efectivaDe(input);
  return ordenarSocios(input.socios)
    .filter((socio) => !enPlantel.has(socio.id))
    .filter((socio) =>
      cumpleCondicionEfectiva(efectiva, personaDelSocio(socio), input.anio),
    )
    .map((socio) => socioEnListado(socio, input.anio));
}

export type VistaDivisionAnio = {
  anio: number;
  anios: number[];
  soloLectura: boolean;
  plantel: JugadorEnPlantel[];
  candidatos: SocioEnDivisionAnio[];
  /** Quienes no están en el plantel, para agregar desde el buscador. */
  paraAgregar: SocioParaAgregar[];
};

/**
 * Socio que todavía no está en el plantel y se puede agregar: desde
 * candidatos o desde el buscador. `motivo` es null si cumple; si no, entra
 * en conflicto con ese texto.
 */
export type SocioParaAgregar = SocioEnDivisionAnio & {
  motivo: string | null;
};

/** Null si se puede anotar. La condición no bloquea el alta: solo marca conflicto. */
export function errorAlAgregarAlPlantel(input: {
  anio: number;
  anioEnCurso: number;
  socioEnElClub: boolean;
  yaEnPlantel: boolean;
}): string | null {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) return "Ese año es solo lectura.";
  if (!input.socioEnElClub) return "Esa persona no está en el club.";
  if (input.yaEnPlantel) return "Esa persona ya está en el plantel de esta división-año.";
  return null;
}

export const MENSAJE_SIN_JUGADORES_ANTERIOR =
  "El año anterior no tiene jugadores para traer.";

/**
 * Socio del plantel del año anterior. `excluido` no se copia: salió con
 * motivo y no vuelve con el traer. No hay campo de conflicto: esa marca no
 * se guarda ni se arrastra.
 */
export type JugadorParaTraer = {
  personaId: string;
  excluido: boolean;
};

export type ResultadoTraerJugadores =
  | { ok: true; personaIds: string[] }
  | { ok: false; error: string };

/**
 * Socios del plantel anterior que todavía no están en este año.
 * No incluye excluidos. El resultado son ids: el conflicto del año nuevo
 * se reevalúa al abrir, no se copia.
 */
export function traerJugadoresDelAnioAnterior(input: {
  anio: number;
  anioEnCurso: number;
  anterior: readonly JugadorParaTraer[];
  personaIdsActuales: readonly string[];
}): ResultadoTraerJugadores {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) {
    return { ok: false, error: "Ese año es solo lectura." };
  }
  const enPlantel = input.anterior.filter((jugador) => !jugador.excluido);
  if (enPlantel.length === 0) {
    return { ok: false, error: MENSAJE_SIN_JUGADORES_ANTERIOR };
  }
  const ya = new Set(input.personaIdsActuales);
  const personaIds: string[] = [];
  for (const jugador of enPlantel) {
    if (ya.has(jugador.personaId) || personaIds.includes(jugador.personaId)) continue;
    personaIds.push(jugador.personaId);
  }
  return { ok: true, personaIds };
}

/** Null si se puede quitar. Quitar borra la participación: no deja historial. */
export function errorAlQuitarDelPlantel(input: {
  anio: number;
  anioEnCurso: number;
  yaEnPlantel: boolean;
}): string | null {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) return "Ese año es solo lectura.";
  if (!input.yaEnPlantel) return "Esa persona no está en el plantel de esta división-año.";
  return null;
}

/** Quienes no están en el plantel, cumplan o no, para el buscador y los candidatos. */
export function sociosParaAgregar(
  input: CondicionesDeLaDivisionAnio & {
    socios: readonly SocioParaJugar[];
    anio: number;
    personaIdsEnPlantel: readonly string[];
  },
): SocioParaAgregar[] {
  const enPlantel = new Set(input.personaIdsEnPlantel);
  const efectiva = efectivaDe(input);
  return ordenarSocios(input.socios)
    .filter((socio) => !enPlantel.has(socio.id))
    .map((socio) => ({
      ...socioEnListado(socio, input.anio),
      motivo: motivoNoPuedeAnotar(efectiva, personaDelSocio(socio), input.anio),
    }));
}

function sinAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
}

/** Coincidencias del buscador. Sin texto, no lista el padrón entero. */
export function filtrarParaAgregar<T extends SocioParaAgregar>(
  socios: readonly T[],
  texto: string,
): T[] {
  const consulta = sinAcentos(texto.trim());
  if (!consulta) return [];
  return socios.filter((socio) => sinAcentos(socio.nombre).includes(consulta));
}

/** Lo que ve el Admin al abrir una división en un año: plantel y candidatos. */
export function vistaDeDivisionAnio(
  input: CondicionesDeLaDivisionAnio & {
    anio: number;
    anioEnCurso: number;
    /** Años con división-año ya grabada en esta división. */
    aniosGrabados?: readonly number[];
    socios: readonly SocioParaJugar[];
    personaIdsEnPlantel: readonly string[];
  },
): VistaDivisionAnio {
  const enPlantel = new Set(input.personaIdsEnPlantel);
  const efectiva = efectivaDe(input);
  const plantel = ordenarSocios(input.socios.filter((socio) => enPlantel.has(socio.id))).map(
    (socio) => jugadorEnPlantel(socio, input.anio, efectiva),
  );
  return {
    anio: input.anio,
    anios: aniosDelSelectorDeDivision(
      input.aniosGrabados ?? [],
      input.anioEnCurso,
      input.anio,
    ),
    soloLectura: anioSoloLectura(input.anio, input.anioEnCurso),
    plantel,
    candidatos: candidatosDeDivisionAnio(input),
    paraAgregar: sociosParaAgregar(input),
  };
}
