/**
 * Abrir una división-año (#120): si ese año no existe, se materializa vacío.
 * Los candidatos se arman en el dominio con la condición efectiva de ese año.
 * El almacén es el borde con la base; los tests usan uno en memoria.
 */

import {
  ANIO_MAXIMO,
  ANIO_MINIMO,
  vistaDeDivisionAnio,
  type CondicionesDeLaDivisionAnio,
  type VistaDivisionAnio,
} from "@/dominio/division-anio";
import type { SocioParaJugar } from "@/dominio/jugadores";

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
