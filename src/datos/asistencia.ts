/**
 * Pase de asistencia de una sesión (#150 / #132). La lista es el plantel de
 * jugadores de esa división-año, también en conflicto. El staff no entra.
 * Una sesión suspendida no se edita. Un año pasado o archivado se ve y
 * no se guarda. `tieneAsistencia` es true si quedó al menos una marca:
 * el plan de regeneración no borra ni pisa esa sesión. Hasta #151 la UI
 * sigue mandando estado Presente/Ausente/Justificado.
 */

import { errorSiNoSePuedeEditar } from "@/dominio/esquema-semanal";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  armarPase,
  conteosDe,
  conteosPorSesion,
  sesionTieneAsistencia,
  textoAvisoSesionSuspendida,
  validarMarcasDeAsistencia,
  validarMarcasLegacyDeAsistencia,
  type ConteosAsistencia,
  type FilaDePase,
  type JugadorParaPase,
  type MarcaAsistencia,
  type Participacion,
  type Presencia,
} from "@/dominio/asistencia";
import type {
  JugadorDelResumen,
  MarcaParaResumen,
  SesionParaResumen,
} from "@/dominio/resumen-asistencia";

export type { ConteosAsistencia, FilaDePase, MarcaAsistencia };

export const MENSAJE_SESION_AUSENTE = "Esa sesión ya no está en este año.";

export type SesionDePase = {
  id: string;
  clubId: string;
  divisionId: string;
  divisionAnioId: string;
  divisionNombre: string;
  anio: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  lugarTexto: string;
  suspendida: boolean;
  motivoSuspension: string | null;
};

export type MarcaPersistida = MarcaAsistencia & {
  sesionId: string;
  clubId: string;
};

export type MarcaDeDivision = {
  sesionId: string;
  personaId: string;
  presencia: Presencia;
  participacion: Participacion | null;
  justificada: boolean | null;
};

export type AlmacenAsistencia = {
  buscarSesion(
    clubId: string,
    divisionId: string,
    anio: number,
    sesionId: string,
  ): Promise<SesionDePase | null>;
  /** Jugadores del plantel, en el orden del listado. Nunca staff. */
  jugadoresDelPlantel(divisionAnioId: string): Promise<JugadorParaPase[]>;
  marcasDeSesion(sesionId: string): Promise<MarcaAsistencia[]>;
  marcasDeLaDivisionAnio(divisionAnioId: string): Promise<MarcaDeDivision[]>;
  /** Todas las sesiones del año, también suspendidas y sin marcas. */
  sesionesDeLaDivisionAnio(divisionAnioId: string): Promise<SesionParaResumen[]>;
  /**
   * Deja esas marcas para los jugadores del plantel. Quien no viene vuelve
   * a Sin cargar. Una marca de alguien que ya no está en el plantel queda.
   */
  reemplazarMarcasDelPlantel(input: {
    sesionId: string;
    clubId: string;
    plantelIds: readonly string[];
    marcas: readonly MarcaAsistencia[];
  }): Promise<void>;
};

export type PaseAbierto = {
  sesion: SesionDePase;
  filas: FilaDePase[];
  conteos: ConteosAsistencia;
  avisoSuspension: string | null;
  soloLectura: boolean;
  tieneAsistencia: boolean;
};

export async function abrirPaseDeAsistencia(
  input: {
    clubId: string;
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
  },
  almacen: AlmacenAsistencia,
): Promise<{ ok: true; pase: PaseAbierto } | { ok: false; error: string }> {
  const sesion = await almacen.buscarSesion(
    input.clubId,
    input.divisionId,
    input.anio,
    input.sesionId,
  );
  if (!sesion) return { ok: false, error: MENSAJE_SESION_AUSENTE };

  const [plantel, marcas] = await Promise.all([
    almacen.jugadoresDelPlantel(sesion.divisionAnioId),
    almacen.marcasDeSesion(sesion.id),
  ]);
  const filas = armarPase(plantel, marcas);
  return {
    ok: true,
    pase: {
      sesion,
      filas,
      conteos: conteosDe(filas),
      avisoSuspension: sesion.suspendida
        ? textoAvisoSesionSuspendida(sesion.motivoSuspension)
        : null,
      soloLectura: errorSiNoSePuedeEditar(input) !== null,
      tieneAsistencia: sesionTieneAsistencia(marcas.length),
    },
  };
}

/** Guarda desde el modelo nuevo (presencia / participación / justificada). */
export async function guardarAsistenciaDeSesion(
  input: {
    clubId: string;
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
    marcas: readonly {
      personaId: string;
      presencia: string;
      participacion: string | null;
      justificada: boolean | null;
      nota: string;
    }[];
  },
  almacen: AlmacenAsistencia,
): Promise<ResultadoSimple> {
  return persistirMarcas(input, almacen, (plantelIds) =>
    validarMarcasDeAsistencia({ plantelIds, marcas: input.marcas }),
  );
}

/**
 * Guarda desde la UI de #128 (estado Presente / Ausente / Justificado).
 * Sigue funcionando hasta que #151 traiga la UI nueva.
 */
export async function guardarAsistenciaLegacyDeSesion(
  input: {
    clubId: string;
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
    marcas: readonly { personaId: string; estado: string; nota: string }[];
  },
  almacen: AlmacenAsistencia,
): Promise<ResultadoSimple> {
  return persistirMarcas(input, almacen, (plantelIds) =>
    validarMarcasLegacyDeAsistencia({ plantelIds, marcas: input.marcas }),
  );
}

async function persistirMarcas(
  input: {
    clubId: string;
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
  },
  almacen: AlmacenAsistencia,
  validar: (
    plantelIds: string[],
  ) => { ok: true; marcas: MarcaAsistencia[] } | { ok: false; error: string },
): Promise<ResultadoSimple> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const sesion = await almacen.buscarSesion(
    input.clubId,
    input.divisionId,
    input.anio,
    input.sesionId,
  );
  if (!sesion) return { ok: false, error: MENSAJE_SESION_AUSENTE };
  if (sesion.suspendida) {
    return { ok: false, error: textoAvisoSesionSuspendida(sesion.motivoSuspension) };
  }

  const plantel = await almacen.jugadoresDelPlantel(sesion.divisionAnioId);
  const validas = validar(plantel.map((jugador) => jugador.personaId));
  if (!validas.ok) return validas;

  await almacen.reemplazarMarcasDelPlantel({
    sesionId: sesion.id,
    clubId: sesion.clubId,
    plantelIds: plantel.map((jugador) => jugador.personaId),
    marcas: validas.marcas,
  });
  return { ok: true };
}

/** Cabecera de cada sesión: lo ya guardado, sobre el plantel de ahora. */
export async function conteosGuardadosDeSesiones(
  input: { divisionAnioId: string; sesionIds: readonly string[] },
  almacen: AlmacenAsistencia,
): Promise<Record<string, ConteosAsistencia>> {
  const [plantel, marcas] = await Promise.all([
    almacen.jugadoresDelPlantel(input.divisionAnioId),
    almacen.marcasDeLaDivisionAnio(input.divisionAnioId),
  ]);
  return conteosPorSesion(
    plantel.map((jugador) => jugador.personaId),
    marcas,
    input.sesionIds,
  );
}

export type DatosDelResumen = {
  plantel: JugadorDelResumen[];
  sesiones: SesionParaResumen[];
  marcas: MarcaParaResumen[];
};

/**
 * Datos para el resumen. Sin división-año materializada, viene vacío.
 * Incluye marcas de quien ya no está en el plantel: esas dejan la sesión
 * computada, pero la fila es solo del plantel de ahora.
 */
export async function cargarResumenDeAsistencia(
  divisionAnioId: string | null,
  almacen: AlmacenAsistencia,
): Promise<DatosDelResumen> {
  if (!divisionAnioId) return { plantel: [], sesiones: [], marcas: [] };
  const [jugadores, sesiones, marcas] = await Promise.all([
    almacen.jugadoresDelPlantel(divisionAnioId),
    almacen.sesionesDeLaDivisionAnio(divisionAnioId),
    almacen.marcasDeLaDivisionAnio(divisionAnioId),
  ]);
  return {
    plantel: jugadores.map(({ personaId, nombre }) => ({ personaId, nombre })),
    sesiones,
    marcas,
  };
}
