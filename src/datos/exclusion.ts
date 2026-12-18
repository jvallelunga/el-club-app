/**
 * Excluir, reincorporar y arrastrar (#122). El plantel sigue en su almacén;
 * la exclusión vive aparte. Quitar no pasa por acá: no deja excluido.
 */

import {
  aplicarExclusiones,
  errorAlExcluir,
  errorAlReincorporar,
  errorSiExcluidoAlAgregar,
  motivoDeExclusion,
  type ExclusionActiva,
  type VistaConExclusiones,
} from "@/dominio/exclusion";
import type { CondicionesDeLaDivisionAnio } from "@/dominio/division-anio";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  abrirDivisionAnio,
  agregarJugadorAlPlantel,
  type AlmacenDivisionAnio,
  type DivisionAnio,
  type DivisionParaAbrir,
  type ResultadoAbrirDivisionAnio,
} from "./division-anio";

const YA_EXCLUIDO = "ya-excluido";
const YA_ESTABA = "ya-estaba";

export type AlmacenExclusion = {
  activas(divisionAnioId: string): Promise<ExclusionActiva[]>;
  /** Socio ids con exclusión activa en el año anterior de la misma división. */
  arrastre(divisionId: string, anio: number): Promise<string[]>;
  registrar(
    divisionAnioId: string,
    clubId: string,
    personaId: string,
    motivo: string,
  ): Promise<void>;
  /** False si no había una exclusión activa. */
  reincorporar(divisionAnioId: string, personaId: string): Promise<boolean>;
  /** Borra la exclusión activa. Compensa un alta que no pudo salir del plantel. */
  anular(divisionAnioId: string, personaId: string): Promise<void>;
};

export type ResultadoAbrirConExclusiones =
  | { ok: true; divisionAnio: DivisionAnio; vista: VistaConExclusiones }
  | { ok: false; error: string };

/** Abre el año y le aplica exclusiones de este año y el arrastre del anterior. */
export async function abrirConExclusiones(
  input: CondicionesDeLaDivisionAnio & {
    division: DivisionParaAbrir;
    anio: number;
    anioEnCurso: number;
  },
  plantel: AlmacenDivisionAnio,
  exclusion: AlmacenExclusion,
): Promise<ResultadoAbrirConExclusiones> {
  const abierta: ResultadoAbrirDivisionAnio = await abrirDivisionAnio(input, plantel);
  if (!abierta.ok) return abierta;

  const [exclusiones, personaIdsArrastre] = await Promise.all([
    abierta.divisionAnio.id
      ? exclusion.activas(abierta.divisionAnio.id)
      : Promise.resolve([]),
    exclusion.arrastre(input.division.id, input.anio),
  ]);

  return {
    ok: true,
    divisionAnio: abierta.divisionAnio,
    vista: aplicarExclusiones(abierta.vista, { exclusiones, personaIdsArrastre }),
  };
}

/** Saca del plantel y registra la exclusión. No es lo mismo que quitar. */
export async function excluirJugador(
  input: {
    divisionAnioId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    personaId: string;
    motivo: string;
  },
  plantel: AlmacenDivisionAnio,
  exclusion: AlmacenExclusion,
): Promise<ResultadoSimple> {
  const enPlantel = await plantel.personaIdsEnPlantel(input.divisionAnioId);
  const error = errorAlExcluir({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    yaEnPlantel: enPlantel.includes(input.personaId),
    motivo: input.motivo,
  });
  if (error) return { ok: false, error };

  const motivo = motivoDeExclusion(input.motivo);
  if (!motivo.ok) return motivo;

  try {
    await exclusion.registrar(input.divisionAnioId, input.clubId, input.personaId, motivo.motivo);
  } catch (causa) {
    if (causa instanceof Error && causa.message === YA_EXCLUIDO) {
      return { ok: false, error: "Esa persona ya está excluida de esta división-año." };
    }
    throw causa;
  }

  const quitado = await plantel.quitarDelPlantel(input.divisionAnioId, input.personaId);
  if (!quitado) {
    await exclusion.anular(input.divisionAnioId, input.personaId);
    return { ok: false, error: "Esa persona no está en el plantel de esta división-año." };
  }
  return { ok: true };
}

/**
 * Vuelve al plantel. Si estaba excluido este año, deja de estarlo. Si solo
 * arrastra la del año anterior, entra en este plantel y aquella sigue.
 * Quien no cumple queda en conflicto al volver a abrir.
 */
export async function reincorporarJugador(
  input: {
    divisionAnioId: string;
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    personaId: string;
  },
  plantel: AlmacenDivisionAnio,
  exclusion: AlmacenExclusion,
): Promise<ResultadoSimple> {
  const [activas, arrastre, enPlantel] = await Promise.all([
    exclusion.activas(input.divisionAnioId),
    exclusion.arrastre(input.divisionId, input.anio),
    plantel.personaIdsEnPlantel(input.divisionAnioId),
  ]);
  const excluido = activas.some((fila) => fila.personaId === input.personaId);
  const yaEnPlantel = enPlantel.includes(input.personaId);
  const error = errorAlReincorporar({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    excluido,
    arrastra: arrastre.includes(input.personaId),
    yaEnPlantel,
  });
  if (error) return { ok: false, error };

  if (!yaEnPlantel) {
    try {
      await plantel.anotarEnPlantel(input.divisionAnioId, input.clubId, input.personaId);
    } catch (causa) {
      if (!(causa instanceof Error && causa.message === YA_ESTABA)) throw causa;
    }
  }

  if (!excluido) return { ok: true };

  const marcado = await exclusion.reincorporar(input.divisionAnioId, input.personaId);
  if (!marcado) {
    if (!yaEnPlantel) await plantel.quitarDelPlantel(input.divisionAnioId, input.personaId);
    return { ok: false, error: "Esa persona no está excluida de esta división-año." };
  }
  return { ok: true };
}

/** El alta común no levanta una exclusión de este año. */
export async function agregarJugadorSiNoExcluido(
  input: {
    divisionAnioId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    personaId: string;
  },
  plantel: AlmacenDivisionAnio,
  exclusion: AlmacenExclusion,
): Promise<ResultadoSimple> {
  const activas = await exclusion.activas(input.divisionAnioId);
  const error = errorSiExcluidoAlAgregar(activas.some((fila) => fila.personaId === input.personaId));
  if (error) return { ok: false, error };
  return agregarJugadorAlPlantel(input, plantel);
}
