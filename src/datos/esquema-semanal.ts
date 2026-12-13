/**
 * Esquemas semanales de una división-año (#130). El año se materializa al
 * guardar el primero, igual que el plantel. No hay sesiones todavía: borrar
 * el esquema borra la fila y sus días. Cuando existan sesiones (#131), las
 * pasadas y las que tengan asistencia no se borran con el esquema.
 */

import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "@/dominio/archivado";
import {
  MENSAJE_ESQUEMA_SOLO_LECTURA,
  divisionesQueCompartenCancha,
  textoComparteCancha,
  validarEsquemaSemanal,
  type EntradaEsquemaSemanal,
  type EsquemaEnLista,
  type EsquemaParaAviso,
  type EsquemaValidado,
} from "@/dominio/esquema-semanal";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";

export type AnioDeDivision = {
  id: string;
  divisionId: string;
  clubId: string;
  deporteId: string;
  anio: number;
};

export type InstalacionDelClub = {
  sedeId: string;
  sedeNombre: string;
  instalacionNombre: string;
};

export type EsquemaGuardado = Omit<EsquemaEnLista, "aviso"> & {
  clubId: string;
};

export type AlmacenEsquemaSemanal = {
  buscarAnio(divisionId: string, anio: number): Promise<AnioDeDivision | null>;
  nombreDivision(divisionId: string): Promise<string | null>;
  listarDelClub(clubId: string): Promise<EsquemaGuardado[]>;
  datosDeInstalacion(clubId: string, instalacionId: string): Promise<InstalacionDelClub | null>;
  insertar(datos: Omit<EsquemaGuardado, "id">): Promise<EsquemaGuardado>;
  actualizar(
    esquemaId: string,
    divisionAnioId: string,
    datos: EsquemaValidado & {
      sedeId: string | null;
      sedeNombre: string | null;
      instalacionNombre: string | null;
    },
  ): Promise<EsquemaGuardado | null>;
  borrar(esquemaId: string, divisionAnioId: string): Promise<boolean>;
};

const ANIO_NO_ABIERTO = "Esa división-año no está abierta.";
const ESQUEMA_AUSENTE = "Ese esquema ya no está en este año.";

function errorSiNoSePuedeEditar(input: {
  anio: number;
  anioEnCurso: number;
  archivado: boolean;
}): string | null {
  if (sePuedeArmarElAnio(input)) return null;
  return input.archivado ? MENSAJE_ARCHIVADO_SOLO_LECTURA : MENSAJE_ESQUEMA_SOLO_LECTURA;
}

function lugarDe(esquema: EsquemaValidado, instalacion: InstalacionDelClub | null) {
  if (!esquema.instalacionId || !instalacion) {
    return { sedeId: null, sedeNombre: null, instalacionNombre: null };
  }
  return instalacion;
}

function paraAviso(fila: EsquemaGuardado): EsquemaParaAviso {
  return {
    id: fila.id,
    divisionAnioId: fila.divisionAnioId,
    divisionNombre: fila.divisionNombre,
    inicio: fila.inicio,
    fin: fila.fin,
    dias: fila.dias,
    horaInicio: fila.horaInicio,
    horaFin: fila.horaFin,
    instalacionId: fila.instalacionId,
    nota: fila.nota,
    lugarExterno: fila.lugarExterno,
  };
}

function conAviso(fila: EsquemaGuardado, club: readonly EsquemaGuardado[]): EsquemaEnLista {
  const otros = club.filter((item) => item.divisionAnioId !== fila.divisionAnioId);
  return {
    ...fila,
    aviso: textoComparteCancha(divisionesQueCompartenCancha(fila, otros.map(paraAviso))),
  };
}

async function anioAbierto(
  input: { divisionId: string; anio: number },
  almacen: AlmacenEsquemaSemanal,
  materializar?: () => Promise<void>,
): Promise<AnioDeDivision | null> {
  const existente = await almacen.buscarAnio(input.divisionId, input.anio);
  if (existente || !materializar) return existente;
  await materializar();
  return almacen.buscarAnio(input.divisionId, input.anio);
}

/** Esquemas de ese año, con el aviso de cancha, y los de otras división-año. */
export async function listarEsquemasDeLaDivisionAnio(
  input: { divisionId: string; clubId: string; anio: number },
  almacen: AlmacenEsquemaSemanal,
): Promise<{ esquemas: EsquemaEnLista[]; otros: EsquemaParaAviso[] }> {
  const anio = await almacen.buscarAnio(input.divisionId, input.anio);
  const club = await almacen.listarDelClub(input.clubId);
  if (!anio) return { esquemas: [], otros: club.map(paraAviso) };
  const propios = club
    .filter((fila) => fila.divisionAnioId === anio.id)
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.horaInicio.localeCompare(b.horaInicio));
  return {
    esquemas: propios.map((fila) => conAviso(fila, club)),
    otros: club.filter((fila) => fila.divisionAnioId !== anio.id).map(paraAviso),
  };
}

/**
 * Crea o edita un esquema. Si el año todavía no está grabado, `materializar`
 * lo abre (el comando pasa la misma acción que el plantel). Compartir cancha
 * no impide guardar.
 */
export async function guardarEsquemaEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    esquemaId: string | null;
    entrada: EntradaEsquemaSemanal;
  },
  almacen: AlmacenEsquemaSemanal,
  materializar?: () => Promise<void>,
): Promise<ResultadoConId> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const anio = await anioAbierto(input, almacen, materializar);
  if (!anio || anio.clubId !== input.clubId) {
    return { ok: false, error: ANIO_NO_ABIERTO };
  }

  const instalacion = input.entrada.instalacionId.trim()
    ? await almacen.datosDeInstalacion(input.clubId, input.entrada.instalacionId.trim())
    : null;
  const decision = validarEsquemaSemanal({
    anio: input.anio,
    entrada: input.entrada,
    instalacionEsDelClub: input.entrada.modoLugar !== "instalacion" || instalacion !== null,
  });
  if (!decision.ok) return decision;

  const nombres = lugarDe(decision.esquema, instalacion);
  if (input.esquemaId) {
    const club = await almacen.listarDelClub(input.clubId);
    const existe = club.some(
      (fila) => fila.id === input.esquemaId && fila.divisionAnioId === anio.id,
    );
    if (!existe) return { ok: false, error: ESQUEMA_AUSENTE };
    const actualizado = await almacen.actualizar(input.esquemaId, anio.id, {
      ...decision.esquema,
      ...nombres,
    });
    if (!actualizado) return { ok: false, error: ESQUEMA_AUSENTE };
    return { ok: true, id: actualizado.id };
  }

  const nombre = await almacen.nombreDivision(input.divisionId);
  if (!nombre) return { ok: false, error: "Esa división ya no está en el deporte." };
  const creada = await almacen.insertar({
    ...decision.esquema,
    ...nombres,
    divisionAnioId: anio.id,
    clubId: input.clubId,
    divisionId: input.divisionId,
    divisionNombre: nombre,
    anio: input.anio,
  });
  return { ok: true, id: creada.id };
}

/**
 * Borra el esquema de esa división-año. No hay sesiones que conservar: el
 * calendario llega en #131 y no debe colgarse con borrado en cascada.
 */
export async function eliminarEsquemaEnDivisionAnio(
  input: {
    divisionId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    esquemaId: string;
  },
  almacen: AlmacenEsquemaSemanal,
): Promise<ResultadoSimple> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const anio = await almacen.buscarAnio(input.divisionId, input.anio);
  if (!anio) return { ok: false, error: ANIO_NO_ABIERTO };
  const borro = await almacen.borrar(input.esquemaId, anio.id);
  if (!borro) return { ok: false, error: ESQUEMA_AUSENTE };
  return { ok: true };
}
