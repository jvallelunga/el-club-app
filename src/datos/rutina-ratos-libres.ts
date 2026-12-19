/**
 * Persistencia de la rutina para ratos libres (#185). Los jugadores se
 * eligen en el momento, del plantel del año en curso. No hay entidad
 * grupo, no lleva fecha y no se vincula a una sesión.
 */

import {
  validarCuerpoPlan,
  type CuerpoPlanInput,
  type CuerpoPlanValidado,
} from "@/dominio/plan-del-dia";
import type { PermisosEfectivos } from "@/dominio/permisos-efectivos";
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

  const id = await almacen.crear({
    clubId: input.clubId,
    cuerpo: cuerpo.datos,
    jugadores: jugadores.jugadores,
  });
  return { ok: true, id };
}
