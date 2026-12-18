/**
 * Exclusión del plantel (#122). Excluir saca a quien ya está, con un motivo,
 * y deja de sugerirlo. Reincorporar lo vuelve al plantel. La exclusión del
 * año anterior de la misma división se arrastra: no se sugiere, pero sigue
 * visible entre quienes cumplen y en el buscador.
 */

import { anioSoloLectura, type SocioEnDivisionAnio, type SocioParaAgregar, type VistaDivisionAnio } from "./division-anio";

export const LARGO_MOTIVO_EXCLUSION = 200;

export type ExclusionActiva = {
  personaId: string;
  motivo: string;
};

export type Excluido = SocioEnDivisionAnio & {
  motivo: string;
};

/** Socio del buscador, con la exclusión de este año o el arrastre del anterior. */
export type SocioParaBuscar = SocioParaAgregar & {
  motivoExclusion: string | null;
  arrastra: boolean;
};

export type VistaConExclusiones = Omit<VistaDivisionAnio, "paraAgregar"> & {
  cumplen: SocioEnDivisionAnio[];
  excluidos: Excluido[];
  paraAgregar: SocioParaBuscar[];
};

export function motivoDeExclusion(
  texto: string,
): { ok: true; motivo: string } | { ok: false; error: string } {
  const motivo = texto.trim();
  if (!motivo) return { ok: false, error: "Escribí el motivo de la exclusión." };
  if (motivo.length > LARGO_MOTIVO_EXCLUSION) {
    return { ok: false, error: "El motivo no puede pasar de 200 caracteres." };
  }
  return { ok: true, motivo };
}

/** Null si se puede excluir. Solo desde el plantel, con motivo, en un año editable. */
export function errorAlExcluir(input: {
  anio: number;
  anioEnCurso: number;
  yaEnPlantel: boolean;
  motivo: string;
}): string | null {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) return "Ese año es solo lectura.";
  if (!input.yaEnPlantel) return "Solo se excluye a quien está en el plantel.";
  const motivo = motivoDeExclusion(input.motivo);
  if (!motivo.ok) return motivo.error;
  return null;
}

/**
 * Null si se puede reincorporar. Vale para un excluido de este año o para
 * quien arrastra la exclusión del año anterior y todavía no está en el plantel.
 */
export function errorAlReincorporar(input: {
  anio: number;
  anioEnCurso: number;
  excluido: boolean;
  arrastra: boolean;
  yaEnPlantel: boolean;
}): string | null {
  if (anioSoloLectura(input.anio, input.anioEnCurso)) return "Ese año es solo lectura.";
  if (!input.excluido && !input.arrastra) {
    return "Esa persona no está excluida de esta división-año.";
  }
  if (input.yaEnPlantel && !input.excluido) {
    return "Esa persona ya está en el plantel de esta división-año.";
  }
  return null;
}

/** Null si el alta común puede seguir. Un excluido de este año se reincorpora. */
export function errorSiExcluidoAlAgregar(excluido: boolean): string | null {
  if (excluido) return "Esa persona está excluida. Reincorporalá para volver al plantel.";
  return null;
}

function ficha(socio: SocioEnDivisionAnio): SocioEnDivisionAnio {
  return {
    personaId: socio.personaId,
    nombre: socio.nombre,
    sexo: socio.sexo,
    edad: socio.edad,
  };
}

/**
 * Parte la vista del año: candidatos sugeridos, quienes cumplen (aunque
 * estén excluidos o arrastren) y la lista de excluidos de este año.
 */
export function aplicarExclusiones(
  vista: VistaDivisionAnio,
  input: {
    exclusiones: readonly ExclusionActiva[];
    personaIdsArrastre: readonly string[];
  },
): VistaConExclusiones {
  const motivoPorSocio = new Map(input.exclusiones.map((exclusion) => [exclusion.personaId, exclusion.motivo]));
  const arrastre = new Set(input.personaIdsArrastre);
  const cumplen = vista.candidatos.map(ficha);
  const candidatos = cumplen.filter(
    (socio) => !motivoPorSocio.has(socio.personaId) && !arrastre.has(socio.personaId),
  );

  const excluidos: Excluido[] = [];
  const vistos = new Set<string>();
  for (const socio of [...vista.paraAgregar, ...vista.plantel]) {
    const motivo = motivoPorSocio.get(socio.personaId);
    if (!motivo || vistos.has(socio.personaId)) continue;
    vistos.add(socio.personaId);
    excluidos.push({ ...ficha(socio), motivo });
  }

  return {
    ...vista,
    candidatos,
    cumplen,
    excluidos,
    paraAgregar: vista.paraAgregar.map((socio) => ({
      ...socio,
      motivoExclusion: motivoPorSocio.get(socio.personaId) ?? null,
      arrastra: arrastre.has(socio.personaId),
    })),
  };
}
