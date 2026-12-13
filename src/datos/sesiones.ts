/**
 * Sesiones del calendario (#131). Guardar o borrar un esquema regenera las
 * futuras que siguen iguales al esquema. No borra ni pisa las pasadas, las
 * reprogramadas, las suspendidas ni las que tengan asistencia.
 *
 * #132: `tieneAsistencia` sale del borde, de las marcas de esa sesión.
 * El plan trata true como intocable.
 */

import type { Periodo } from "@/dominio/division-anio";
import { errorSiNoSePuedeEditar, textoComparteCancha, textoLugar } from "@/dominio/esquema-semanal";
import type { EsquemaValidado, LugarVisible } from "@/dominio/esquema-semanal";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  divisionesQueCompartenCanchaEnSesion,
  fechaLocal,
  motivoDeSuspension,
  planAlCambiarEsquema,
  planAlCambiarPeriodo,
  textoFechaSesion,
  validarSesionPuntual,
  type EntradaSesionPuntual,
  type FiltroSesiones,
  type ListaDeSesiones,
  type OcurrenciaDeEsquema,
  type OrigenSesion,
  type PlanDeRegeneracion,
  type SesionEnLista,
  type SesionParaAviso,
  type SesionParaPlan,
} from "@/dominio/sesion-entrenamiento";
import type { AnioDeDivision, InstalacionDelClub } from "./esquema-semanal";

export type { FiltroSesiones };

const ANIO_NO_ABIERTO = "Esa división-año no está abierta.";
const SESION_AUSENTE = "Esa sesión ya no está en este año.";

export type NuevaSesion = {
  clubId: string;
  divisionAnioId: string;
  divisionId: string;
  divisionNombre: string;
  anio: number;
  esquemaId: string | null;
  origen: OrigenSesion;
  fechaEsquema: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
  lugarExternoMapsUrl: string | null;
  sedeId: string | null;
  sedeNombre: string | null;
  instalacionNombre: string | null;
  suspendida: boolean;
  motivoSuspension: string | null;
  modificada: boolean;
};

export type SesionPersistida = NuevaSesion & {
  id: string;
  tieneAsistencia: boolean;
};

export type CamposDeSesion = Pick<
  NuevaSesion,
  | "fecha"
  | "horaInicio"
  | "horaFin"
  | "instalacionId"
  | "nota"
  | "lugarExterno"
  | "lugarExternoMapsUrl"
  | "sedeId"
  | "sedeNombre"
  | "instalacionNombre"
>;

export type AlmacenSesiones = {
  buscarAnio(divisionId: string, anio: number): Promise<AnioDeDivision | null>;
  nombreDivision(divisionId: string): Promise<string | null>;
  listarDelClub(clubId: string): Promise<SesionPersistida[]>;
  datosDeInstalacion(clubId: string, instalacionId: string): Promise<InstalacionDelClub | null>;
  insertar(filas: NuevaSesion[]): Promise<SesionPersistida[]>;
  actualizarGenerada(id: string, datos: CamposDeSesion): Promise<boolean>;
  borrar(ids: readonly string[]): Promise<void>;
  reprogramar(id: string, divisionAnioId: string, datos: CamposDeSesion): Promise<boolean>;
  fijarSuspension(
    id: string,
    divisionAnioId: string,
    suspendida: boolean,
    motivo: string | null,
  ): Promise<boolean>;
};

export type EncabezadoDeEsquema = {
  divisionAnioId: string;
  divisionId: string;
  divisionNombre: string;
  anio: number;
  sedeId: string | null;
  sedeNombre: string | null;
  instalacionNombre: string | null;
};

function paraPlan(fila: SesionPersistida): SesionParaPlan {
  return {
    id: fila.id,
    esquemaId: fila.esquemaId,
    origen: fila.origen,
    fechaEsquema: fila.fechaEsquema,
    fecha: fila.fecha,
    horaInicio: fila.horaInicio,
    horaFin: fila.horaFin,
    instalacionId: fila.instalacionId,
    nota: fila.nota,
    lugarExterno: fila.lugarExterno,
    lugarExternoMapsUrl: fila.lugarExternoMapsUrl,
    suspendida: fila.suspendida,
    modificada: fila.modificada,
    tieneAsistencia: fila.tieneAsistencia,
  };
}

function paraAviso(fila: SesionPersistida): SesionParaAviso {
  return {
    id: fila.id,
    divisionAnioId: fila.divisionAnioId,
    divisionNombre: fila.divisionNombre,
    fecha: fila.fecha,
    horaInicio: fila.horaInicio,
    horaFin: fila.horaFin,
    instalacionId: fila.instalacionId,
    suspendida: fila.suspendida,
  };
}

function lugarVisible(fila: SesionPersistida): LugarVisible {
  if (fila.lugarExterno) {
    return { tipo: "externo", nombre: fila.lugarExterno, mapsUrl: fila.lugarExternoMapsUrl };
  }
  return {
    tipo: "instalacion",
    sedeNombre: fila.sedeNombre ?? "Sede",
    instalacionNombre: fila.instalacionNombre ?? "Instalación",
    nota: fila.nota,
  };
}

function camposDe(ocurrencia: OcurrenciaDeEsquema, encabezado: EncabezadoDeEsquema): CamposDeSesion {
  const enClub = ocurrencia.instalacionId !== null;
  return {
    fecha: ocurrencia.fecha,
    horaInicio: ocurrencia.horaInicio,
    horaFin: ocurrencia.horaFin,
    instalacionId: ocurrencia.instalacionId,
    nota: ocurrencia.nota,
    lugarExterno: ocurrencia.lugarExterno,
    lugarExternoMapsUrl: ocurrencia.lugarExternoMapsUrl,
    sedeId: enClub ? encabezado.sedeId : null,
    sedeNombre: enClub ? encabezado.sedeNombre : null,
    instalacionNombre: enClub ? encabezado.instalacionNombre : null,
  };
}

function filaGenerada(
  clubId: string,
  encabezado: EncabezadoDeEsquema,
  esquemaId: string,
  ocurrencia: OcurrenciaDeEsquema,
): NuevaSesion {
  return {
    ...camposDe(ocurrencia, encabezado),
    clubId,
    divisionAnioId: encabezado.divisionAnioId,
    divisionId: encabezado.divisionId,
    divisionNombre: encabezado.divisionNombre,
    anio: encabezado.anio,
    esquemaId,
    origen: "esquema",
    fechaEsquema: ocurrencia.fechaEsquema,
    suspendida: false,
    motivoSuspension: null,
    modificada: false,
  };
}

/**
 * Aplica el plan de un esquema nuevo, editado o borrado (`deseadas` vacío).
 * El alta rellena también las fechas ya pasadas del período; la edición no.
 */
export async function aplicarPlanDeSesiones(
  input: {
    esquemaId: string;
    clubId: string;
    hoy: string;
    rellenarPasadas: boolean;
    deseadas: readonly OcurrenciaDeEsquema[];
    encabezado: EncabezadoDeEsquema | null;
  },
  almacen: AlmacenSesiones,
): Promise<void> {
  const club = await almacen.listarDelClub(input.clubId);
  const plan = planAlCambiarEsquema({
    esquemaId: input.esquemaId,
    deseadas: input.deseadas,
    existentes: club.map(paraPlan),
    hoy: input.hoy,
    rellenarPasadas: input.rellenarPasadas,
  });
  await ejecutarPlan(plan, input.clubId, input.esquemaId, input.encabezado, almacen);
}

/**
 * Aplica el período nuevo de la división-año a cada uno de sus esquemas:
 * crea las sesiones que faltan y saca las futuras que quedaron afuera.
 */
export async function aplicarPlanAlCambiarPeriodo(
  input: {
    clubId: string;
    hoy: string;
    periodo: Periodo;
    esquemas: readonly { id: string; esquema: EsquemaValidado; encabezado: EncabezadoDeEsquema }[];
  },
  almacen: AlmacenSesiones,
): Promise<void> {
  if (input.esquemas.length === 0) return;
  const club = await almacen.listarDelClub(input.clubId);
  const planes = planAlCambiarPeriodo({
    esquemas: input.esquemas.map((item) => ({ id: item.id, esquema: item.esquema })),
    periodo: input.periodo,
    existentes: club.map(paraPlan),
    hoy: input.hoy,
  });
  for (const { esquemaId, plan } of planes) {
    const esquema = input.esquemas.find((item) => item.id === esquemaId);
    if (!esquema) continue;
    await ejecutarPlan(plan, input.clubId, esquemaId, esquema.encabezado, almacen);
  }
}

async function ejecutarPlan(
  plan: PlanDeRegeneracion,
  clubId: string,
  esquemaId: string,
  encabezado: EncabezadoDeEsquema | null,
  almacen: AlmacenSesiones,
): Promise<void> {
  if (plan.borrar.length > 0) await almacen.borrar(plan.borrar);
  if (!encabezado) return;
  for (const cambio of plan.actualizar) {
    await almacen.actualizarGenerada(cambio.id, camposDe(cambio.ocurrencia, encabezado));
  }
  if (plan.crear.length > 0) {
    await almacen.insertar(
      plan.crear.map((ocurrencia) => filaGenerada(clubId, encabezado, esquemaId, ocurrencia)),
    );
  }
}

function visible(fila: SesionPersistida, club: readonly SesionPersistida[]): SesionEnLista {
  return {
    id: fila.id,
    fecha: fila.fecha,
    fechaTexto: textoFechaSesion(fila.fecha),
    horaInicio: fila.horaInicio,
    horaFin: fila.horaFin,
    lugarTexto: textoLugar(lugarVisible(fila)),
    origen: fila.origen,
    suspendida: fila.suspendida,
    motivoSuspension: fila.motivoSuspension,
    modificada: fila.modificada,
    aviso: textoComparteCancha(divisionesQueCompartenCanchaEnSesion(paraAviso(fila), club.map(paraAviso))),
    instalacionId: fila.instalacionId,
    nota: fila.nota,
    lugarExterno: fila.lugarExterno,
    lugarExternoMapsUrl: fila.lugarExternoMapsUrl,
    sedeId: fila.sedeId,
  };
}

/** Sesiones de esa división-año, con el aviso de cancha, y las del club para el formulario. */
export async function listarSesionesDeLaDivisionAnio(
  input: { divisionId: string; clubId: string; anio: number },
  almacen: AlmacenSesiones,
): Promise<ListaDeSesiones> {
  const club = await almacen.listarDelClub(input.clubId);
  const delAnio = club.filter((fila) => fila.anio === input.anio || fila.fecha.startsWith(`${input.anio}-`));
  const propias = delAnio
    .filter((fila) => fila.divisionId === input.divisionId && fila.anio === input.anio)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio));
  return {
    sesiones: propias.map((fila) => visible(fila, delAnio)),
    otras: delAnio.map(paraAviso),
  };
}

async function anioAbierto(
  input: { divisionId: string; anio: number },
  almacen: AlmacenSesiones,
  materializar?: () => Promise<void>,
): Promise<AnioDeDivision | null> {
  const existente = await almacen.buscarAnio(input.divisionId, input.anio);
  if (existente || !materializar) return existente;
  await materializar();
  return almacen.buscarAnio(input.divisionId, input.anio);
}

async function lugarValidado(
  input: { clubId: string; anio: number; entrada: EntradaSesionPuntual },
  almacen: AlmacenSesiones,
): Promise<{ ok: true; campos: CamposDeSesion } | { ok: false; error: string }> {
  const instalacion = input.entrada.instalacionId.trim()
    ? await almacen.datosDeInstalacion(input.clubId, input.entrada.instalacionId.trim())
    : null;
  const decision = validarSesionPuntual({
    anio: input.anio,
    entrada: input.entrada,
    instalacionEsDelClub: input.entrada.modoLugar !== "instalacion" || instalacion !== null,
  });
  if (!decision.ok) return decision;
  return {
    ok: true,
    campos: {
      fecha: decision.sesion.fecha,
      horaInicio: decision.sesion.horaInicio,
      horaFin: decision.sesion.horaFin,
      instalacionId: decision.sesion.instalacionId,
      nota: decision.sesion.nota,
      lugarExterno: decision.sesion.lugarExterno,
      lugarExternoMapsUrl: decision.sesion.lugarExternoMapsUrl,
      sedeId: instalacion?.sedeId ?? null,
      sedeNombre: instalacion?.sedeNombre ?? null,
      instalacionNombre: instalacion?.instalacionNombre ?? null,
    },
  };
}

/** Cambia fecha, horario o lugar de una sola sesión. El resto del esquema sigue. */
export async function reprogramarSesionEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
    entrada: EntradaSesionPuntual;
  },
  almacen: AlmacenSesiones,
): Promise<ResultadoSimple> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const club = await almacen.listarDelClub(input.clubId);
  const sesion = club.find((fila) => fila.id === input.sesionId);
  if (!sesion || sesion.divisionId !== input.divisionId || sesion.anio !== input.anio) {
    return { ok: false, error: SESION_AUSENTE };
  }
  const lugar = await lugarValidado(input, almacen);
  if (!lugar.ok) return lugar;
  const ok = await almacen.reprogramar(sesion.id, sesion.divisionAnioId, lugar.campos);
  if (!ok) return { ok: false, error: SESION_AUSENTE };
  return { ok: true };
}

/** Suspende con motivo opcional. Reactivar vuelve al horario y lugar que tenía. */
export async function suspenderSesionEnDivisionAnio(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    sesionId: string;
    motivo: string;
    suspendida: boolean;
  },
  almacen: AlmacenSesiones,
): Promise<ResultadoSimple> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const motivo = input.suspendida ? motivoDeSuspension(input.motivo) : { ok: true as const, motivo: null };
  if (!motivo.ok) return motivo;

  const club = await almacen.listarDelClub(input.clubId);
  const sesion = club.find((fila) => fila.id === input.sesionId);
  if (!sesion || sesion.divisionId !== input.divisionId || sesion.anio !== input.anio) {
    return { ok: false, error: SESION_AUSENTE };
  }
  const ok = await almacen.fijarSuspension(
    sesion.id,
    sesion.divisionAnioId,
    input.suspendida,
    motivo.motivo,
  );
  if (!ok) return { ok: false, error: SESION_AUSENTE };
  return { ok: true };
}

/** Sesión suelta, con fecha dentro del año. No nace de un esquema. */
export async function agregarEntrenamientoExtra(
  input: {
    divisionId: string;
    clubId: string;
    anio: number;
    anioEnCurso: number;
    archivado: boolean;
    entrada: EntradaSesionPuntual;
  },
  almacen: AlmacenSesiones,
  materializar?: () => Promise<void>,
): Promise<ResultadoConId> {
  const bloqueo = errorSiNoSePuedeEditar(input);
  if (bloqueo) return { ok: false, error: bloqueo };

  const anio = await anioAbierto(input, almacen, materializar);
  if (!anio || anio.clubId !== input.clubId) return { ok: false, error: ANIO_NO_ABIERTO };

  const nombre = await almacen.nombreDivision(input.divisionId);
  if (!nombre) return { ok: false, error: "Esa división ya no está en el deporte." };

  const lugar = await lugarValidado(input, almacen);
  if (!lugar.ok) return lugar;

  const [creada] = await almacen.insertar([
    {
      ...lugar.campos,
      clubId: input.clubId,
      divisionAnioId: anio.id,
      divisionId: input.divisionId,
      divisionNombre: nombre,
      anio: input.anio,
      esquemaId: null,
      origen: "extra",
      fechaEsquema: null,
      suspendida: false,
      motivoSuspension: null,
      modificada: false,
    },
  ]);
  if (!creada) return { ok: false, error: "No se pudo agregar el entrenamiento." };
  return { ok: true, id: creada.id };
}

export function hoyPorDefecto(hoy: string | undefined): string {
  return hoy && hoy.length > 0 ? hoy : fechaLocal();
}
