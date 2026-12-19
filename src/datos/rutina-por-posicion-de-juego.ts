/**
 * Persistencia de la rutina para ratos libres por posición de juego (#186).
 * Las posiciones y las divisiones se eligen en el momento. Les llega a los
 * jugadores del plantel actual de esas divisiones cuya lista de ese deporte
 * incluye alguna de las posiciones elegidas. No hay entidad grupo, no lleva
 * fecha y no se vincula a una sesión.
 */

import {
  PERMISO_GESTIONAR_PLAN,
  PERMISO_VER_PLAN,
  validarCuerpoPlan,
  type CuerpoPlanInput,
  type CuerpoPlanValidado,
} from "@/dominio/plan-del-dia";
import {
  MENSAJE_SIN_PERMISO,
  tienePermiso,
  type PermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import type { ResultadoConId } from "@/dominio/resultado";
import {
  alcanzarJugadoresPorPosiciones,
  validarDivisionesDeRutinaPorPosicion,
  validarPosicionesDeRutina,
} from "@/dominio/rutina-por-posicion-de-juego";

export type DivisionDelAnioParaRutina = {
  divisionAnioId: string;
  clubId: string;
  anio: number;
  deporteId: string;
  nombre: string;
  archivada: boolean;
};

export type JugadorDelPlantelConPosiciones = {
  personaId: string;
  divisionAnioId: string;
  nombre: string;
  divisionNombre: string;
  posicionesIds: readonly string[];
  deporteId?: string;
};

export type JugadorAlcanzadoPersistido = {
  personaId: string;
  divisionAnioId: string;
  posicionesQueCorresponden: string[];
};

export type RutinaPorPosicionPersistida = {
  id: string;
  clubId: string;
  cuerpo: CuerpoPlanValidado;
  divisionAnioIds: string[];
  posicionesIds: string[];
  jugadores: JugadorAlcanzadoPersistido[];
};

export type AlmacenRutinaPorPosicionDeJuego = {
  divisionDelAnio(
    clubId: string,
    divisionAnioId: string,
    anio: number,
  ): Promise<DivisionDelAnioParaRutina | null>;
  posicionDelDeporte(
    deporteId: string,
    posicionId: string,
  ): Promise<{ id: string; deporteId: string } | null>;
  plantelActualConPosiciones(
    clubId: string,
    divisionAnioId: string,
    deporteId: string,
    anio: number,
  ): Promise<JugadorDelPlantelConPosiciones[]>;
  contenidoEsDelClub(clubId: string, contenidoId: string): Promise<boolean>;
  crear(rutina: Omit<RutinaPorPosicionPersistida, "id">): Promise<string>;
  listar(clubId: string): Promise<RutinaPorPosicionPersistida[]>;
  porId(clubId: string, id: string): Promise<RutinaPorPosicionPersistida | null>;
};

function faltaPermisoEnCadaDivision(
  efectivos: PermisosEfectivos,
  codigo: string,
  divisionAnioIds: readonly string[],
): boolean {
  return divisionAnioIds.some((id) => !tienePermiso(efectivos, codigo, id));
}

function puedeVerRutina(
  efectivos: PermisosEfectivos,
  rutina: RutinaPorPosicionPersistida,
): boolean {
  return (
    rutina.divisionAnioIds.length > 0 &&
    !faltaPermisoEnCadaDivision(efectivos, PERMISO_VER_PLAN, rutina.divisionAnioIds)
  );
}

export async function guardarRutinaPorPosicionDeJuego(
  input: {
    clubId: string;
    anioEnCurso: number;
    divisionAnioIds: readonly string[];
    posicionesIds: readonly string[];
    cuerpo: CuerpoPlanInput;
    efectivos: PermisosEfectivos;
  },
  almacen: AlmacenRutinaPorPosicionDeJuego,
): Promise<ResultadoConId> {
  const posiciones = validarPosicionesDeRutina(input.posicionesIds);
  if (!posiciones.ok) return posiciones;

  const divisionesCargadas: {
    divisionAnioId: string;
    deporteId: string;
    nombre: string;
  }[] = [];
  for (const divisionAnioId of input.divisionAnioIds) {
    const division = await almacen.divisionDelAnio(
      input.clubId,
      divisionAnioId,
      input.anioEnCurso,
    );
    if (!division || division.archivada) {
      return {
        ok: false,
        error: "Cada división tiene que ser del año en curso y no estar archivada.",
      };
    }
    divisionesCargadas.push({
      divisionAnioId: division.divisionAnioId,
      deporteId: division.deporteId,
      nombre: division.nombre,
    });
  }
  const divisiones = validarDivisionesDeRutinaPorPosicion(divisionesCargadas);
  if (!divisiones.ok) return divisiones;

  const deporteId = divisiones.divisiones[0]?.deporteId ?? "";
  for (const posicionId of posiciones.posicionesIds) {
    const posicion = await almacen.posicionDelDeporte(deporteId, posicionId);
    if (!posicion) {
      return {
        ok: false,
        error: "Cada posición de juego tiene que ser del deporte de esas divisiones.",
      };
    }
  }

  const cuerpo = validarCuerpoPlan(input.cuerpo);
  if (!cuerpo.ok) return cuerpo;

  const plantel = [];
  for (const division of divisionesCargadas) {
    const jugadores = await almacen.plantelActualConPosiciones(
      input.clubId,
      division.divisionAnioId,
      division.deporteId,
      input.anioEnCurso,
    );
    plantel.push(...jugadores);
  }
  const alcance = alcanzarJugadoresPorPosiciones({
    divisiones: divisionesCargadas,
    posicionesIds: posiciones.posicionesIds,
    plantel,
  });
  if (!alcance.ok) return alcance;

  if (
    faltaPermisoEnCadaDivision(
      input.efectivos,
      PERMISO_GESTIONAR_PLAN,
      divisiones.divisiones.map((d) => d.divisionAnioId),
    )
  ) {
    return { ok: false, error: MENSAJE_SIN_PERMISO };
  }

  for (const fila of cuerpo.datos.filas) {
    if (!fila.contenidoId) continue;
    const esDelClub = await almacen.contenidoEsDelClub(input.clubId, fila.contenidoId);
    if (!esDelClub) {
      return { ok: false, error: "El contenido asociado tiene que ser de la base del club." };
    }
  }

  const id = await almacen.crear({
    clubId: input.clubId,
    cuerpo: cuerpo.datos,
    divisionAnioIds: divisiones.divisiones.map((d) => d.divisionAnioId),
    posicionesIds: posiciones.posicionesIds,
    jugadores: alcance.jugadores.map((j) => ({
      personaId: j.personaId,
      divisionAnioId: j.divisionAnioId,
      posicionesQueCorresponden: j.posicionesQueCorresponden,
    })),
  });
  return { ok: true, id };
}

export async function rutinasPorPosicionDelClub(
  input: { clubId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenRutinaPorPosicionDeJuego,
): Promise<RutinaPorPosicionPersistida[]> {
  const rutinas = await almacen.listar(input.clubId);
  return rutinas.filter((rutina) => puedeVerRutina(input.efectivos, rutina));
}

export async function rutinaPorPosicionDelClub(
  input: { clubId: string; rutinaId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenRutinaPorPosicionDeJuego,
): Promise<RutinaPorPosicionPersistida | null> {
  const rutina = await almacen.porId(input.clubId, input.rutinaId);
  if (!rutina || !puedeVerRutina(input.efectivos, rutina)) return null;
  return rutina;
}
