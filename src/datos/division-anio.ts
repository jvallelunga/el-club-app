/**
 * División-año (#120, #121, #123): abrir muestra el año aunque no esté
 * grabado (plantel vacío y candidatos). La fila nace en la primera edición.
 * Agregar, quitar y traer el plantel del año anterior cambian esa instancia.
 * El conflicto no se guarda: al abrir se calcula con la condición efectiva
 * del año nuevo. Traer no copia excluidos. Quitar borra la fila; el comando
 * de quitar también borra el rastro del historial. Excluir no.
 * El almacén es el borde con la base; los tests usan uno en memoria.
 */

import {
  ANIO_MAXIMO,
  ANIO_MINIMO,
  errorAlAgregarAlPlantel,
  errorAlQuitarDelPlantel,
  traerJugadoresDelAnioAnterior,
  vistaDeDivisionAnio,
  type CondicionesDeLaDivisionAnio,
  type JugadorParaTraer,
  type VistaDivisionAnio,
} from "@/dominio/division-anio";
import type { SocioParaJugar } from "@/dominio/jugadores";
import type { ResultadoSimple } from "@/dominio/resultado";

export type DivisionAnio = {
  /** Null si el año se muestra sin haberse grabado todavía. */
  id: string | null;
  divisionId: string;
  clubId: string;
  deporteId: string;
  anio: number;
  /** Inicio y fin propios de actividades (#136). Null y null: el año completo. */
  inicioActividades: string | null;
  finActividades: string | null;
};

export type DivisionAnioGrabada = DivisionAnio & { id: string };

export type AlmacenDivisionAnio = {
  buscar(divisionId: string, anio: number): Promise<DivisionAnioGrabada | null>;
  /** Años con fila grabada de esa división, ordenados. */
  aniosDeLaDivision(divisionId: string): Promise<number[]>;
  crear(
    datos: Omit<DivisionAnio, "id" | "inicioActividades" | "finActividades">,
  ): Promise<DivisionAnioGrabada>;
  sociosDelClub(clubId: string): Promise<SocioParaJugar[]>;
  personaIdsEnPlantel(divisionAnioId: string): Promise<string[]>;
  /**
   * Excluidos de esa división-año. No están para copiar: si además figuran
   * en el plantel, traer los saltea. Vacío mientras no haya lista (#122).
   */
  personaIdsExcluidos(divisionAnioId: string): Promise<string[]>;
  anotarEnPlantel(divisionAnioId: string, clubId: string, personaId: string): Promise<void>;
  /** False si esa participación ya no estaba. */
  quitarDelPlantel(divisionAnioId: string, personaId: string): Promise<boolean>;
};

export type DivisionParaAbrir = {
  id: string;
  clubId: string;
  deporteId: string;
};

export type DivisionAnioAbierta = {
  ok: true;
  divisionAnio: DivisionAnio;
  vista: VistaDivisionAnio;
};

export type ResultadoAbrirDivisionAnio =
  | DivisionAnioAbierta
  | { ok: false; error: string };

const MENSAJE_ANIO_INVALIDO = `Elegí un año entre ${ANIO_MINIMO} y ${ANIO_MAXIMO}.`;

export async function abrirDivisionAnio(
  input: CondicionesDeLaDivisionAnio & {
    division: DivisionParaAbrir;
    anio: number;
    anioEnCurso: number;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoAbrirDivisionAnio> {
  if (
    !Number.isInteger(input.anio) ||
    input.anio < ANIO_MINIMO ||
    input.anio > ANIO_MAXIMO
  ) {
    return { ok: false, error: MENSAJE_ANIO_INVALIDO };
  }

  const [existente, socios, aniosGrabados] = await Promise.all([
    almacen.buscar(input.division.id, input.anio),
    almacen.sociosDelClub(input.division.clubId),
    almacen.aniosDeLaDivision(input.division.id),
  ]);
  const personaIdsEnPlantel = existente
    ? await almacen.personaIdsEnPlantel(existente.id)
    : [];
  const divisionAnio: DivisionAnio = existente ?? {
    id: null,
    divisionId: input.division.id,
    clubId: input.division.clubId,
    deporteId: input.division.deporteId,
    anio: input.anio,
    inicioActividades: null,
    finActividades: null,
  };

  return {
    ok: true,
    divisionAnio,
    vista: vistaDeDivisionAnio({
      anio: input.anio,
      anioEnCurso: input.anioEnCurso,
      aniosGrabados,
      socios,
      personaIdsEnPlantel,
      condicionDeporte: input.condicionDeporte,
      condicionClub: input.condicionClub,
      condicionDivision: input.condicionDivision,
    }),
  };
}

/** Crea la fila si no está. El plantel arranca vacío: no se copia a nadie. */
export async function materializarDivisionAnio(
  division: DivisionParaAbrir,
  anio: number,
  almacen: AlmacenDivisionAnio,
): Promise<DivisionAnioGrabada> {
  const existente = await almacen.buscar(division.id, anio);
  if (existente) return existente;
  return almacen.crear({
    divisionId: division.id,
    clubId: division.clubId,
    deporteId: division.deporteId,
    anio,
  });
}

const YA_ESTABA = "ya-estaba";

/**
 * Anota un socio en el plantel de esa división-año. Si no cumple la condición
 * efectiva, el alta igual entra: al volver a abrir queda en conflicto.
 */
export async function agregarJugadorAlPlantel(
  input: {
    divisionAnioId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    personaId: string;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoSimple> {
  const [socios, enPlantel] = await Promise.all([
    almacen.sociosDelClub(input.clubId),
    almacen.personaIdsEnPlantel(input.divisionAnioId),
  ]);
  const error = errorAlAgregarAlPlantel({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    socioEnElClub: socios.some((socio) => socio.id === input.personaId),
    yaEnPlantel: enPlantel.includes(input.personaId),
  });
  if (error) return { ok: false, error };

  try {
    await almacen.anotarEnPlantel(input.divisionAnioId, input.clubId, input.personaId);
  } catch (causa) {
    if (causa instanceof Error && causa.message === YA_ESTABA) {
      return { ok: false, error: "Esa persona ya está en el plantel de esta división-año." };
    }
    throw causa;
  }
  return { ok: true };
}

/**
 * Borra la participación de esa división-año. El almacén de Supabase también
 * borra el rastro en el historial. Excluir no usa esta función (#122).
 */
export async function quitarJugadorDelPlantel(
  input: {
    divisionAnioId: string;
    anio: number;
    anioEnCurso: number;
    personaId: string;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoSimple> {
  const enPlantel = await almacen.personaIdsEnPlantel(input.divisionAnioId);
  const error = errorAlQuitarDelPlantel({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    yaEnPlantel: enPlantel.includes(input.personaId),
  });
  if (error) return { ok: false, error };

  const borrado = await almacen.quitarDelPlantel(input.divisionAnioId, input.personaId);
  if (!borrado) {
    return { ok: false, error: "Esa persona no está en el plantel de esta división-año." };
  }
  return { ok: true };
}

/**
 * Copia los jugadores del plantel del año anterior de la misma división.
 * No copia excluidos ni una marca de conflicto: al volver a abrir, quien no
 * cumple la condición efectiva del año nuevo queda en conflicto.
 */
export async function traerJugadoresEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    deporteId: string;
    anio: number;
    anioEnCurso: number;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoSimple> {
  const actual = await materializarDivisionAnio(
    {
      id: input.divisionId,
      clubId: input.clubId,
      deporteId: input.deporteId,
    },
    input.anio,
    almacen,
  );
  const anterior = await almacen.buscar(input.divisionId, input.anio - 1);
  const [idsActuales, idsAnteriores, idsExcluidos] = await Promise.all([
    almacen.personaIdsEnPlantel(actual.id),
    anterior ? almacen.personaIdsEnPlantel(anterior.id) : Promise.resolve([]),
    anterior ? almacen.personaIdsExcluidos(anterior.id) : Promise.resolve([]),
  ]);
  const excluidos = new Set(idsExcluidos);
  const vistos = new Set<string>();
  const lista: JugadorParaTraer[] = [];
  for (const personaId of [...idsAnteriores, ...idsExcluidos]) {
    if (vistos.has(personaId)) continue;
    vistos.add(personaId);
    lista.push({ personaId, excluido: excluidos.has(personaId) });
  }
  const decision = traerJugadoresDelAnioAnterior({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    anterior: lista,
    personaIdsActuales: idsActuales,
  });
  if (!decision.ok) return decision;
  for (const personaId of decision.personaIds) {
    try {
      await almacen.anotarEnPlantel(actual.id, input.clubId, personaId);
    } catch (causa) {
      if (causa instanceof Error && causa.message === YA_ESTABA) continue;
      throw causa;
    }
  }
  return { ok: true };
}
