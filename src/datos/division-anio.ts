/**
 * División-año (#120, #121): abrir materializa el año vacío. Agregar y quitar
 * cambian el plantel de esa instancia. El conflicto no se guarda: al abrir se
 * calcula con la condición efectiva. Quitar borra la fila; el almacén de
 * Supabase también borra el rastro del historial.
 * El almacén es el borde con la base; los tests usan uno en memoria.
 */

import {
  ANIO_MAXIMO,
  ANIO_MINIMO,
  errorAlAgregarAlPlantel,
  errorAlQuitarDelPlantel,
  vistaDeDivisionAnio,
  type CondicionesDeLaDivisionAnio,
  type VistaDivisionAnio,
} from "@/dominio/division-anio";
import type { SocioParaJugar } from "@/dominio/jugadores";
import type { ResultadoSimple } from "@/dominio/resultado";

export type DivisionAnio = {
  id: string;
  divisionId: string;
  clubId: string;
  deporteId: string;
  anio: number;
};

export type AlmacenDivisionAnio = {
  buscar(divisionId: string, anio: number): Promise<DivisionAnio | null>;
  crear(datos: Omit<DivisionAnio, "id">): Promise<DivisionAnio>;
  sociosDelClub(clubId: string): Promise<SocioParaJugar[]>;
  socioIdsEnPlantel(divisionAnioId: string): Promise<string[]>;
  anotarEnPlantel(divisionAnioId: string, clubId: string, socioId: string): Promise<void>;
  /** False si esa participación ya no estaba. */
  quitarDelPlantel(divisionAnioId: string, socioId: string): Promise<boolean>;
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

  const divisionAnio = await materializar(input.division, input.anio, almacen);
  const [socios, socioIdsEnPlantel] = await Promise.all([
    almacen.sociosDelClub(input.division.clubId),
    almacen.socioIdsEnPlantel(divisionAnio.id),
  ]);

  return {
    ok: true,
    divisionAnio,
    vista: vistaDeDivisionAnio({
      anio: input.anio,
      anioEnCurso: input.anioEnCurso,
      socios,
      socioIdsEnPlantel,
      condicionDeporte: input.condicionDeporte,
      condicionClub: input.condicionClub,
      condicionDivision: input.condicionDivision,
    }),
  };
}

/** Crea la fila si no está. El plantel arranca vacío: no se copia a nadie. */
async function materializar(
  division: DivisionParaAbrir,
  anio: number,
  almacen: AlmacenDivisionAnio,
): Promise<DivisionAnio> {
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
    socioId: string;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoSimple> {
  const [socios, enPlantel] = await Promise.all([
    almacen.sociosDelClub(input.clubId),
    almacen.socioIdsEnPlantel(input.divisionAnioId),
  ]);
  const error = errorAlAgregarAlPlantel({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    socioEnElClub: socios.some((socio) => socio.id === input.socioId),
    yaEnPlantel: enPlantel.includes(input.socioId),
  });
  if (error) return { ok: false, error };

  try {
    await almacen.anotarEnPlantel(input.divisionAnioId, input.clubId, input.socioId);
  } catch (causa) {
    if (causa instanceof Error && causa.message === YA_ESTABA) {
      return { ok: false, error: "Ese socio ya está en el plantel de esta división-año." };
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
    socioId: string;
  },
  almacen: AlmacenDivisionAnio,
): Promise<ResultadoSimple> {
  const enPlantel = await almacen.socioIdsEnPlantel(input.divisionAnioId);
  const error = errorAlQuitarDelPlantel({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    yaEnPlantel: enPlantel.includes(input.socioId),
  });
  if (error) return { ok: false, error };

  const borrado = await almacen.quitarDelPlantel(input.divisionAnioId, input.socioId);
  if (!borrado) {
    return { ok: false, error: "Ese socio no está en el plantel de esta división-año." };
  }
  return { ok: true };
}
