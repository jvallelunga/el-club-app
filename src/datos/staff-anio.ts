/**
 * Staff de una división-año (#124). El año nace sin puestos: asignar y traer
 * el staff del anterior son acciones aparte. No copia jugadores. El almacén
 * es el borde con la base; los tests usan uno en memoria.
 */

import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  asignarPuestoEnElAnio,
  quitarPuestoEnElAnio,
  traerStaffDelAnioAnterior,
  type AsignacionStaffAnio,
} from "@/dominio/staff-anio";
import type { PersonaStaffResuelta } from "@/dominio/staff";

export type AnioDeDivision = {
  id: string;
  divisionId: string;
  clubId: string;
  deporteId: string;
  anio: number;
};

export type AsignacionGuardada = AsignacionStaffAnio & {
  id: string;
  divisionAnioId: string;
  clubId: string;
};

export type AlmacenStaffAnio = {
  buscarAnio(divisionId: string, anio: number): Promise<AnioDeDivision | null>;
  listar(divisionAnioId: string): Promise<AsignacionGuardada[]>;
  insertar(
    datos: AsignacionStaffAnio & { divisionAnioId: string; clubId: string },
  ): Promise<AsignacionGuardada>;
  borrar(asignacionId: string, divisionAnioId: string): Promise<boolean>;
};

const ANIO_NO_ABIERTO = "Esa división-año no está abierta.";

function sinId(fila: AsignacionGuardada): AsignacionStaffAnio {
  return {
    puesto: fila.puesto,
    socioId: fila.socioId,
    staffPersonaId: fila.staffPersonaId,
  };
}

/** Puestos de ese año. Si el año no está materializado, no hay staff. */
export async function staffDelAnio(
  input: { divisionId: string; anio: number },
  almacen: AlmacenStaffAnio,
): Promise<AsignacionGuardada[]> {
  const anio = await almacen.buscarAnio(input.divisionId, input.anio);
  if (!anio) return [];
  return almacen.listar(anio.id);
}

export async function asignarStaffEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    puesto: string;
    persona: PersonaStaffResuelta;
  },
  almacen: AlmacenStaffAnio,
): Promise<ResultadoConId> {
  const anio = await almacen.buscarAnio(input.divisionId, input.anio);
  if (!anio) return { ok: false, error: ANIO_NO_ABIERTO };
  const asignaciones = await almacen.listar(anio.id);
  const decision = asignarPuestoEnElAnio({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    puesto: input.puesto,
    persona: input.persona,
    asignaciones,
  });
  if (!decision.ok) return decision;
  const guardada = await almacen.insertar({
    divisionAnioId: anio.id,
    clubId: input.clubId,
    puesto: decision.puesto,
    socioId: decision.persona.tipo === "socio" ? decision.persona.socioId : null,
    staffPersonaId:
      decision.persona.tipo === "staff_persona" ? decision.persona.staffPersonaId : null,
  });
  return { ok: true, id: guardada.id };
}

export async function quitarStaffEnDivisionAnio(
  input: {
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    asignacionId: string;
  },
  almacen: AlmacenStaffAnio,
): Promise<ResultadoSimple> {
  const anio = await almacen.buscarAnio(input.divisionId, input.anio);
  if (!anio) return { ok: false, error: ANIO_NO_ABIERTO };
  const asignaciones = await almacen.listar(anio.id);
  const decision = quitarPuestoEnElAnio({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    asignacionId: input.asignacionId,
    idsEnElAnio: asignaciones.map((fila) => fila.id),
  });
  if (!decision.ok) return decision;
  const borro = await almacen.borrar(input.asignacionId, anio.id);
  if (!borro) return { ok: false, error: "Esa asignación ya no está en este año." };
  return { ok: true };
}

/**
 * Copia el staff del año anterior de la misma división. No lee ni escribe
 * el plantel de jugadores.
 */
export async function traerStaffEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
  },
  almacen: AlmacenStaffAnio,
): Promise<ResultadoSimple> {
  const actual = await almacen.buscarAnio(input.divisionId, input.anio);
  if (!actual) return { ok: false, error: ANIO_NO_ABIERTO };
  const anterior = await almacen.buscarAnio(input.divisionId, input.anio - 1);
  const [puestosActuales, puestosAnteriores] = await Promise.all([
    almacen.listar(actual.id),
    anterior ? almacen.listar(anterior.id) : Promise.resolve([]),
  ]);
  const decision = traerStaffDelAnioAnterior({
    anio: input.anio,
    anioEnCurso: input.anioEnCurso,
    anterior: puestosAnteriores.map(sinId),
    actual: puestosActuales.map(sinId),
  });
  if (!decision.ok) return decision;
  for (const puesto of decision.copiados) {
    await almacen.insertar({
      divisionAnioId: actual.id,
      clubId: input.clubId,
      puesto: puesto.puesto,
      socioId: puesto.socioId,
      staffPersonaId: puesto.staffPersonaId,
    });
  }
  return { ok: true };
}
