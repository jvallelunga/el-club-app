/**
 * Persistencia de la rutina para ratos libres (#185). Los jugadores se
 * eligen en el momento, del plantel del año en curso, sin excluidos de
 * ese año. No hay entidad grupo, no lleva fecha y no se vincula a una sesión.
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
  validarJugadoresDeRutina,
  type JugadorDeRutinaValidado,
} from "@/dominio/rutina-ratos-libres";

export type JugadorEnPlantelDelAnio = {
  personaId: string;
  divisionAnioId: string;
  clubId: string;
  anio: number;
  nombre: string;
  divisionNombre: string;
};

export type RutinaRatosLibresPersistida = {
  id: string;
  clubId: string;
  cuerpo: CuerpoPlanValidado;
  jugadores: JugadorDeRutinaValidado[];
};

export type AlmacenRutinaRatosLibres = {
  jugadorEnPlantelDelAnio(
    clubId: string,
    personaId: string,
    divisionAnioId: string,
    anio: number,
  ): Promise<JugadorEnPlantelDelAnio | null>;
  contenidoEsDelClub(clubId: string, contenidoId: string): Promise<boolean>;
  crear(rutina: Omit<RutinaRatosLibresPersistida, "id">): Promise<string>;
  listar(clubId: string): Promise<RutinaRatosLibresPersistida[]>;
  porId(clubId: string, id: string): Promise<RutinaRatosLibresPersistida | null>;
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
  rutina: RutinaRatosLibresPersistida,
): boolean {
  const ids = [...new Set(rutina.jugadores.map((j) => j.divisionAnioId))];
  return ids.length > 0 && !faltaPermisoEnCadaDivision(efectivos, PERMISO_VER_PLAN, ids);
}

export async function guardarRutinaRatosLibres(
  input: {
    clubId: string;
    anioEnCurso: number;
    jugadores: readonly { personaId: string; divisionAnioId: string }[];
    cuerpo: CuerpoPlanInput;
    efectivos: PermisosEfectivos;
  },
  almacen: AlmacenRutinaRatosLibres,
): Promise<ResultadoConId> {
  const jugadores = validarJugadoresDeRutina(input.jugadores);
  if (!jugadores.ok) return jugadores;
  const cuerpo = validarCuerpoPlan(input.cuerpo);
  if (!cuerpo.ok) return cuerpo;

  for (const jugador of jugadores.jugadores) {
    const enPlantel = await almacen.jugadorEnPlantelDelAnio(
      input.clubId,
      jugador.personaId,
      jugador.divisionAnioId,
      input.anioEnCurso,
    );
    if (!enPlantel) {
      return {
        ok: false,
        error: "Cada jugador tiene que estar en el plantel del año en curso de su división.",
      };
    }
  }

  const divisionAnioIds = [
    ...new Set(jugadores.jugadores.map((j) => j.divisionAnioId)),
  ];
  if (faltaPermisoEnCadaDivision(input.efectivos, PERMISO_GESTIONAR_PLAN, divisionAnioIds)) {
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
    jugadores: jugadores.jugadores,
  });
  return { ok: true, id };
}

export async function rutinasDelClub(
  input: { clubId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenRutinaRatosLibres,
): Promise<RutinaRatosLibresPersistida[]> {
  const rutinas = await almacen.listar(input.clubId);
  return rutinas.filter((rutina) => puedeVerRutina(input.efectivos, rutina));
}

export async function rutinaDelClub(
  input: { clubId: string; rutinaId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenRutinaRatosLibres,
): Promise<RutinaRatosLibresPersistida | null> {
  const rutina = await almacen.porId(input.clubId, input.rutinaId);
  if (!rutina || !puedeVerRutina(input.efectivos, rutina)) return null;
  return rutina;
}
