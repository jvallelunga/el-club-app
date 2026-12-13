/**
 * Lesiones de una Persona (#146): orquestación sobre un almacén inyectable.
 * Los permisos (lesiones.ver / lesiones.gestionar) los exige el comando antes
 * de llegar acá; `autorizarSobrePersona` resuelve el alcance club vs. división-año.
 */

import {
  registrarEvolucion,
  validarAltaLesion,
  type EntradaAltaLesion,
  type EntradaEvolucion,
  type EntradaEvolucionNueva,
  type EstadoOperativo,
  type Lesion,
} from "@/dominio/lesiones";
import { fechaHoyIso } from "@/dominio/asignacion-roles";

export const MENSAJE_PERSONA_AUSENTE = "Esa persona ya no está en el club.";
export const MENSAJE_LESION_AUSENTE = "Esa lesión ya no existe.";

export type LesionPersistida = Lesion;

export type EntradaPersistida = EntradaEvolucion & {
  lesionId: string;
  autorId: string;
  autorNombre: string | null;
};

export type LesionConEvolucion = Lesion & { evolucion: EntradaPersistida[] };

export type AlmacenLesiones = {
  personaExiste(clubId: string, personaId: string): Promise<boolean>;
  /** Divisiones-año donde la Persona está en el plantel (para el alcance del rol). */
  divisionesAnioDeLaPersona(clubId: string, personaId: string): Promise<string[]>;
  /** Crea la lesión y su entrada inicial. Devuelve el id. */
  crearLesion(
    lesion: Omit<Lesion, "id">,
    entradaInicial: EntradaEvolucion,
    autorId: string,
  ): Promise<string>;
  buscarLesion(clubId: string, lesionId: string): Promise<Lesion | null>;
  /** Actualiza el estado de la lesión y agrega la entrada. Nunca edita entradas previas. */
  guardarEvolucion(lesion: Lesion, entrada: EntradaEvolucion, autorId: string): Promise<void>;
  lesionesDePersona(clubId: string, personaId: string): Promise<Lesion[]>;
  evolucionDeLesion(lesionId: string): Promise<EntradaPersistida[]>;
  /**
   * Badge operativo por Persona en esa fecha, sin diagnóstico. Lo resuelve el
   * almacén (en Supabase, una función con permisos propios) con las reglas de
   * `estadoOperativoPorFecha`.
   */
  estadoOperativo(
    clubId: string,
    personaIds: readonly string[],
    fecha: string,
  ): Promise<Record<string, EstadoOperativo | null>>;
};

/**
 * `exigir(null)` pide el permiso a nivel club; `exigir(id)` en esa división-año.
 * Pasa si el rol alcanza todo el club o alguna división-año del plantel de la Persona.
 * Devuelve el mensaje de error, o null si está autorizado.
 */
export async function autorizarSobrePersona(
  input: {
    clubId: string;
    personaId: string;
    exigir: (divisionAnioId: string | null) => Promise<string | null>;
  },
  almacen: Pick<AlmacenLesiones, "divisionesAnioDeLaPersona">,
): Promise<string | null> {
  const errorClub = await input.exigir(null);
  if (errorClub === null) return null;
  const divisiones = await almacen.divisionesAnioDeLaPersona(input.clubId, input.personaId);
  for (const divisionAnioId of divisiones) {
    if ((await input.exigir(divisionAnioId)) === null) return null;
  }
  return errorClub;
}

export async function registrarLesion(
  input: {
    clubId: string;
    personaId: string;
    autorId: string;
    ahora: string;
    datos: EntradaAltaLesion;
  },
  almacen: AlmacenLesiones,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const validada = validarAltaLesion(input.datos);
  if (!validada.ok) return validada;
  if (!(await almacen.personaExiste(input.clubId, input.personaId))) {
    return { ok: false, error: MENSAJE_PERSONA_AUSENTE };
  }
  const id = await almacen.crearLesion(
    {
      clubId: input.clubId,
      personaId: input.personaId,
      ...validada.valor,
      fechaAltaReal: null,
    },
    {
      fechaHora: input.ahora,
      estadoAnterior: null,
      estadoNuevo: validada.valor.estado,
      nota: null,
    },
    input.autorId,
  );
  return { ok: true, id };
}

export async function registrarEvolucionDeLesion(
  input: {
    clubId: string;
    personaId: string;
    lesionId: string;
    autorId: string;
    ahora: string;
    entrada: EntradaEvolucionNueva;
  },
  almacen: AlmacenLesiones,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const lesion = await almacen.buscarLesion(input.clubId, input.lesionId);
  if (!lesion || lesion.personaId !== input.personaId) {
    return { ok: false, error: MENSAJE_LESION_AUSENTE };
  }
  const resultado = registrarEvolucion(lesion, input.entrada, input.ahora);
  if (!resultado.ok) return resultado;
  await almacen.guardarEvolucion(resultado.lesion, resultado.entrada, input.autorId);
  return { ok: true };
}

export async function listarLesionesDePersona(
  input: { clubId: string; personaId: string },
  almacen: AlmacenLesiones,
): Promise<LesionConEvolucion[]> {
  const lesiones = await almacen.lesionesDePersona(input.clubId, input.personaId);
  const conEvolucion = await Promise.all(
    lesiones.map(async (lesion) => {
      const evolucion = await almacen.evolucionDeLesion(lesion.id);
      return {
        ...lesion,
        evolucion: [...evolucion].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora)),
      };
    }),
  );
  return conEvolucion.sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
}

/** Badge por Persona en una fecha (hoy por defecto). No devuelve diagnóstico. */
export async function estadoOperativoDePersonas(
  input: { clubId: string; personaIds: readonly string[]; fecha?: string },
  almacen: Pick<AlmacenLesiones, "estadoOperativo">,
): Promise<Record<string, EstadoOperativo | null>> {
  return almacen.estadoOperativo(input.clubId, input.personaIds, input.fecha ?? fechaHoyIso());
}
