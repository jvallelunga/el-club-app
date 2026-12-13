/**
 * Pase de asistencia de una sesión (#132). La lista es el plantel de
 * jugadores de esa división-año, también en conflicto. El staff no entra.
 * Una sesión suspendida no se edita. Un año pasado o archivado se ve y
 * no se guarda. `tieneAsistencia` es true si quedó al menos una marca:
 * el plan de regeneración no borra ni pisa esa sesión.
 */

import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "@/dominio/archivado";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  armarPase,
  conteosDe,
  conteosPorSesion,
  sesionTieneAsistencia,
  textoAvisoSesionSuspendida,
  validarMarcasDeAsistencia,
  type ConteosAsistencia,
  type EstadoAsistencia,
  type FilaDePase,
  type JugadorParaPase,
  type MarcaAsistencia,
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
  marcasDeLaDivisionAnio(
    divisionAnioId: string,
  ): Promise<{ sesionId: string; socioId: string; estado: EstadoAsistencia }[]>;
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

function errorSiNoSePuedeEditar(input: {
  anio: number;
  anioEnCurso: number;
  archivado: boolean;
}): string | null {
  if (sePuedeArmarElAnio(input)) return null;
  return input.archivado ? MENSAJE_ARCHIVADO_SOLO_LECTURA : MENSAJE_ESQUEMA_SOLO_LECTURA;
}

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

export async function guardarAsistenciaDeSesion(
  input: {
    clubId: string;
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
    marcas: readonly { socioId: string; estado: string; nota: string }[];
  },
  almacen: AlmacenAsistencia,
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
  const validas = validarMarcasDeAsistencia({
    plantelIds: plantel.map((jugador) => jugador.socioId),
    marcas: input.marcas,
  });
  if (!validas.ok) return validas;

  await almacen.reemplazarMarcasDelPlantel({
    sesionId: sesion.id,
    clubId: sesion.clubId,
    plantelIds: plantel.map((jugador) => jugador.socioId),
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
    plantel.map((jugador) => jugador.socioId),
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
    plantel: jugadores.map(({ socioId, nombre }) => ({ socioId, nombre })),
    sesiones,
    marcas,
  };
}
