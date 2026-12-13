/**
 * Sesiones del calendario de una división-año (#131). Salen de un esquema
 * semanal, entre el inicio y el fin de actividades, o son un entrenamiento
 * extra. Reprogramar, cambiar lugar o suspender es un cambio de esa sesión.
 */

import {
  DIAS_DE_SEMANA,
  MENSAJE_HORA_NO_AVANZA,
  MENSAJE_INSTALACION_AJENA,
  MENSAJE_LUGAR_OBLIGATORIO,
  type DiaSemana,
  type EsquemaValidado,
} from "@/dominio/esquema-semanal";

/** Una ocurrencia del esquema, todavía sin id. La fecha es la del esquema. */
export type OcurrenciaDeEsquema = {
  fechaEsquema: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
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
 * `tieneAsistencia` es el corte con #132: la tabla de asistencia no existe
 * todavía y el borde SQL lo informa en false. Si es true, esta sesión no
 * se borra ni se pisa.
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
    sesion.lugarExterno === ocurrencia.lugarExterno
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

/** Cada día elegido del período, inclusive, con el horario y el lugar del esquema. */
export function ocurrenciasDelEsquema(esquema: EsquemaValidado): OcurrenciaDeEsquema[] {
  const dias = new Set(esquema.dias);
  const sesiones: OcurrenciaDeEsquema[] = [];
  let cursor = esquema.inicio;
  while (cursor <= esquema.fin) {
    if (dias.has(diaIso(cursor))) {
      sesiones.push({
        fechaEsquema: cursor,
        fecha: cursor,
        horaInicio: esquema.horaInicio,
        horaFin: esquema.horaFin,
        instalacionId: esquema.instalacionId,
        nota: esquema.nota,
        lugarExterno: esquema.lugarExterno,
      });
    }
    if (cursor === esquema.fin) break;
    cursor = diaSiguiente(cursor);
  }
  return sesiones;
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

const NOTA_MAX = 120;
const LUGAR_EXTERNO_MAX = 200;
const MOTIVO_MAX = 200;

export const MENSAJE_FECHA_FUERA_DEL_ANIO = "La fecha tiene que estar dentro de";
export const MENSAJE_MOTIVO_LARGO = `El motivo puede tener hasta ${MOTIVO_MAX} caracteres.`;

export type EntradaSesionPuntual = {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  modoLugar: "instalacion" | "externo";
  instalacionId: string;
  nota: string;
  lugarExterno: string;
};

export type SesionPuntualValidada = {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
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

function horaNormalizada(valor: string): string {
  const [hora, minuto] = valor.trim().split(":");
  return `${hora.padStart(2, "0")}:${minuto}`;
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
  const inicioMin = minutos(entrada.horaInicio);
  const finMin = minutos(entrada.horaFin);
  if (inicioMin === null) return { ok: false, error: "La hora de inicio no es válida." };
  if (finMin === null) return { ok: false, error: "La hora de fin no es válida." };
  if (inicioMin >= finMin) return { ok: false, error: MENSAJE_HORA_NO_AVANZA };

  if (entrada.modoLugar === "instalacion") {
    const instalacionId = entrada.instalacionId.trim();
    if (!instalacionId) return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
    if (!input.instalacionEsDelClub) return { ok: false, error: MENSAJE_INSTALACION_AJENA };
    const nota = entrada.nota.trim();
    if (nota.length > NOTA_MAX) {
      return { ok: false, error: `La nota puede tener hasta ${NOTA_MAX} caracteres.` };
    }
    return {
      ok: true,
      sesion: {
        fecha: entrada.fecha,
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId,
        nota: nota.length > 0 ? nota : null,
        lugarExterno: null,
      },
    };
  }

  if (entrada.modoLugar === "externo") {
    const lugarExterno = entrada.lugarExterno.trim();
    if (!lugarExterno) return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
    if (lugarExterno.length > LUGAR_EXTERNO_MAX) {
      return {
        ok: false,
        error: `El lugar externo puede tener hasta ${LUGAR_EXTERNO_MAX} caracteres.`,
      };
    }
    return {
      ok: true,
      sesion: {
        fecha: entrada.fecha,
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId: null,
        nota: null,
        lugarExterno,
      },
    };
  }

  return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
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
