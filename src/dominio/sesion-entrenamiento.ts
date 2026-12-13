/**
 * Sesiones del calendario de una división-año (#131, #136). Salen de un
 * esquema semanal, entre el inicio y el fin de actividades de la
 * división-año, o son un entrenamiento extra. Reprogramar, cambiar lugar o
 * suspender es un cambio de esa sesión.
 */

import type { Periodo } from "@/dominio/division-anio";
import { DIAS_DE_SEMANA, type DiaSemana, type EsquemaValidado } from "@/dominio/esquema-semanal";
import {
  validarHorarioYLugar,
  type EntradaHorarioYLugar,
  type HorarioYLugarValidado,
} from "@/dominio/horario-lugar";

/** Una ocurrencia del esquema, todavía sin id. La fecha es la del esquema. */
export type OcurrenciaDeEsquema = {
  fechaEsquema: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
  lugarExternoMapsUrl: string | null;
};

function diaIso(fecha: string): DiaSemana {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  const domingoCero = utc.getUTCDay();
  return (domingoCero === 0 ? 7 : domingoCero) as DiaSemana;
}

function diaSiguiente(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia + 1));
  const mesTexto = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const diaTexto = String(utc.getUTCDate()).padStart(2, "0");
  return `${utc.getUTCFullYear()}-${mesTexto}-${diaTexto}`;
}

export type OrigenSesion = "esquema" | "extra";

/**
 * Sesión ya guardada, vista por el plan de regeneración.
 * `tieneAsistencia` sale de las marcas de asistencia (#132). Si es true,
 * esta sesión no se borra ni se pisa.
 */
export type SesionParaPlan = {
  id: string;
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
  suspendida: boolean;
  modificada: boolean;
  tieneAsistencia: boolean;
};

export type PlanDeRegeneracion = {
  crear: OcurrenciaDeEsquema[];
  actualizar: { id: string; ocurrencia: OcurrenciaDeEsquema }[];
  conservar: string[];
  borrar: string[];
};

/**
 * Una sesión del esquema se puede rehacer si todavía no pasó, nadie la
 * reprogramó ni la suspendió, y no tiene asistencia. El resto se conserva
 * tal cual, también al borrar el esquema.
 */
export function sesionRegenerable(sesion: SesionParaPlan, hoy: string): boolean {
  if (sesion.origen !== "esquema" || sesion.esquemaId === null) return false;
  if (sesion.fecha < hoy) return false;
  if (sesion.modificada || sesion.suspendida || sesion.tieneAsistencia) return false;
  return true;
}

function coincideConOcurrencia(sesion: SesionParaPlan, ocurrencia: OcurrenciaDeEsquema): boolean {
  return (
    sesion.fecha === ocurrencia.fecha &&
    sesion.horaInicio === ocurrencia.horaInicio &&
    sesion.horaFin === ocurrencia.horaFin &&
    sesion.instalacionId === ocurrencia.instalacionId &&
    sesion.nota === ocurrencia.nota &&
    sesion.lugarExterno === ocurrencia.lugarExterno &&
    sesion.lugarExternoMapsUrl === ocurrencia.lugarExternoMapsUrl
  );
}

/**
 * Qué sesiones crear, actualizar o borrar cuando el esquema cambia.
 * `deseadas` vacío es un esquema que se borra. `rellenarPasadas` solo en
 * el alta: un esquema nuevo deja también las ocurrencias ya pasadas del
 * período. Una edición no inventa sesiones pasadas que no existían.
 */
export function planAlCambiarEsquema(input: {
  esquemaId: string;
  deseadas: readonly OcurrenciaDeEsquema[];
  existentes: readonly SesionParaPlan[];
  hoy: string;
  rellenarPasadas: boolean;
}): PlanDeRegeneracion {
  const porFecha = new Map(input.deseadas.map((item) => [item.fechaEsquema, item]));
  const ocupadas = new Set<string>();
  const crear: OcurrenciaDeEsquema[] = [];
  const actualizar: PlanDeRegeneracion["actualizar"] = [];
  const conservar: string[] = [];
  const borrar: string[] = [];

  for (const sesion of input.existentes) {
    if (sesion.esquemaId !== input.esquemaId) {
      conservar.push(sesion.id);
      continue;
    }
    if (sesion.fechaEsquema) ocupadas.add(sesion.fechaEsquema);
    if (!sesionRegenerable(sesion, input.hoy)) {
      conservar.push(sesion.id);
      continue;
    }
    const deseada = sesion.fechaEsquema ? porFecha.get(sesion.fechaEsquema) : undefined;
    if (!deseada) {
      borrar.push(sesion.id);
      continue;
    }
    if (coincideConOcurrencia(sesion, deseada)) conservar.push(sesion.id);
    else actualizar.push({ id: sesion.id, ocurrencia: deseada });
  }

  for (const deseada of input.deseadas) {
    if (ocupadas.has(deseada.fechaEsquema)) continue;
    if (deseada.fecha < input.hoy && !input.rellenarPasadas) continue;
    crear.push(deseada);
  }

  return { crear, actualizar, conservar, borrar };
}

/**
 * Cada día elegido del período de la división-año, inclusive, con el horario
 * y el lugar del esquema.
 */
export function ocurrenciasDelEsquema(
  esquema: EsquemaValidado,
  periodo: Periodo,
): OcurrenciaDeEsquema[] {
  const dias = new Set(esquema.dias);
  const sesiones: OcurrenciaDeEsquema[] = [];
  let cursor = periodo.inicio;
  while (cursor <= periodo.fin) {
    if (dias.has(diaIso(cursor))) {
      sesiones.push({
        fechaEsquema: cursor,
        fecha: cursor,
        horaInicio: esquema.horaInicio,
        horaFin: esquema.horaFin,
        instalacionId: esquema.instalacionId,
        nota: esquema.nota,
        lugarExterno: esquema.lugarExterno,
        lugarExternoMapsUrl: esquema.lugarExternoMapsUrl,
      });
    }
    if (cursor === periodo.fin) break;
    cursor = diaSiguiente(cursor);
  }
  return sesiones;
}

/**
 * Al achicar o agrandar el período de la división-año: un plan por esquema
 * con el período nuevo (`rellenarPasadas: true` para completar el tramo).
 * Conserva pasadas, modificadas, suspendidas y con asistencia; borra
 * futuras regenerables fuera; crea las faltantes.
 */
export function planAlCambiarPeriodo(input: {
  esquemas: readonly { id: string; esquema: EsquemaValidado }[];
  periodo: Periodo;
  existentes: readonly SesionParaPlan[];
  hoy: string;
}): { esquemaId: string; plan: PlanDeRegeneracion }[] {
  return input.esquemas.map((item) => ({
    esquemaId: item.id,
    plan: planAlCambiarEsquema({
      esquemaId: item.id,
      deseadas: ocurrenciasDelEsquema(item.esquema, input.periodo),
      existentes: input.existentes,
      hoy: input.hoy,
      rellenarPasadas: true,
    }),
  }));
}

export type ModoSesiones = "proximas" | "pasadas";

export type FiltroSesiones = {
  modo: ModoSesiones;
  mes: string;
};

/**
 * En el año en curso, próximas del mes de hoy. En un año futuro, próximas
 * de enero. En un año pasado, pasadas de diciembre: ahí ya no hay próximas.
 */
export function filtroInicial(anio: number, hoy: string): FiltroSesiones {
  const anioHoy = Number(hoy.slice(0, 4));
  if (anio === anioHoy) return { modo: "proximas", mes: hoy.slice(0, 7) };
  if (anio > anioHoy) return { modo: "proximas", mes: `${anio}-01` };
  return { modo: "pasadas", mes: `${anio}-12` };
}

/** El mes elegido, y próximas (hoy inclusive) o pasadas (antes de hoy). */
export function sesionEntraEnFiltro(fecha: string, filtro: FiltroSesiones, hoy: string): boolean {
  if (fecha.slice(0, 7) !== filtro.mes) return false;
  if (filtro.modo === "proximas") return fecha >= hoy;
  return fecha < hoy;
}

/** «Mar 15/12». El año no se repite: la pantalla ya está en un año. */
export function textoFechaSesion(fecha: string): string {
  const dia = DIAS_DE_SEMANA.find((item) => item.dia === diaIso(fecha));
  const [, mes, numero] = fecha.split("-");
  return `${dia?.corto ?? ""} ${Number(numero)}/${Number(mes)}`;
}

export type SesionParaAviso = {
  id: string;
  divisionAnioId: string;
  divisionNombre: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  suspendida: boolean;
};

function minutos(valor: string): number | null {
  const coincidencia = /^(\d{1,2}):(\d{2})$/.exec(valor.trim());
  if (!coincidencia) return null;
  const hora = Number(coincidencia[1]);
  const minuto = Number(coincidencia[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

function horariosSePisan(aInicio: string, aFin: string, bInicio: string, bFin: string): boolean {
  const desdeA = minutos(aInicio);
  const hastaA = minutos(aFin);
  const desdeB = minutos(bInicio);
  const hastaB = minutos(bFin);
  if (desdeA === null || hastaA === null || desdeB === null || hastaB === null) return false;
  return desdeA < hastaB && desdeB < hastaA;
}

/**
 * Divisiones que usan la misma instalación en la misma fecha con horario
 * solapado. Una sesión suspendida no ocupa la cancha. El borde exacto
 * (una termina cuando la otra empieza) no es solapamiento. No bloquea.
 */
export function divisionesQueCompartenCanchaEnSesion(
  sesion: {
    id?: string;
    divisionAnioId: string;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    instalacionId: string | null;
    suspendida: boolean;
  },
  otras: readonly SesionParaAviso[],
): string[] {
  if (sesion.suspendida || !sesion.instalacionId) return [];
  const nombres: string[] = [];
  for (const otra of otras) {
    if (otra.id === sesion.id) continue;
    if (otra.divisionAnioId === sesion.divisionAnioId) continue;
    if (otra.suspendida || otra.instalacionId !== sesion.instalacionId) continue;
    if (otra.fecha !== sesion.fecha) continue;
    if (!horariosSePisan(sesion.horaInicio, sesion.horaFin, otra.horaInicio, otra.horaFin)) continue;
    if (!nombres.includes(otra.divisionNombre)) nombres.push(otra.divisionNombre);
  }
  return nombres;
}

const MOTIVO_MAX = 200;

export const MENSAJE_FECHA_FUERA_DEL_ANIO = "La fecha tiene que estar dentro de";
export const MENSAJE_MOTIVO_LARGO = `El motivo puede tener hasta ${MOTIVO_MAX} caracteres.`;

export type EntradaSesionPuntual = EntradaHorarioYLugar & {
  fecha: string;
};

export type SesionPuntualValidada = HorarioYLugarValidado & {
  fecha: string;
};

function fechaReal(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [anio, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

/** Fecha dentro del año, inicio anterior al fin, y un solo lugar. */
export function validarSesionPuntual(input: {
  anio: number;
  entrada: EntradaSesionPuntual;
  instalacionEsDelClub: boolean;
}): { ok: true; sesion: SesionPuntualValidada } | { ok: false; error: string } {
  const { entrada } = input;
  if (!fechaReal(entrada.fecha)) return { ok: false, error: "La fecha no es válida." };
  if (Number(entrada.fecha.slice(0, 4)) !== input.anio) {
    return { ok: false, error: `${MENSAJE_FECHA_FUERA_DEL_ANIO} ${input.anio}.` };
  }
  const horario = validarHorarioYLugar({
    entrada,
    instalacionEsDelClub: input.instalacionEsDelClub,
  });
  if (!horario.ok) return horario;
  return { ok: true, sesion: { fecha: entrada.fecha, ...horario.validado } };
}

/** Lo que muestra la lista de la división-año. El aviso no bloquea. */
export type SesionEnLista = {
  id: string;
  fecha: string;
  fechaTexto: string;
  horaInicio: string;
  horaFin: string;
  lugarTexto: string;
  origen: OrigenSesion;
  suspendida: boolean;
  motivoSuspension: string | null;
  modificada: boolean;
  aviso: string | null;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
  lugarExternoMapsUrl: string | null;
  sedeId: string | null;
};

export type ListaDeSesiones = {
  sesiones: SesionEnLista[];
  otras: SesionParaAviso[];
};

export const TEXTO_SIN_SESIONES = "No hay sesiones en este período.";

/** Fecha civil local, `YYYY-MM-DD`. La generación no usa el reloj sola. */
export function fechaLocal(ahora = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

/** Vacío es motivo nulo. No hace falta un texto para suspender. */
export function motivoDeSuspension(
  texto: string,
): { ok: true; motivo: string | null } | { ok: false; error: string } {
  const motivo = texto.trim();
  if (motivo.length > MOTIVO_MAX) return { ok: false, error: MENSAJE_MOTIVO_LARGO };
  return { ok: true, motivo: motivo.length > 0 ? motivo : null };
}
