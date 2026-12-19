/**
 * Inicio del panel del club: conteos y próximas sesiones de la semana.
 * Cada número se acota a lo que el usuario ya puede ver en Deportes o Lesionados.
 */

import { DIAS_DE_SEMANA } from "./esquema-semanal";
import {
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "./permisos-efectivos";

const PERMISOS_JUGADORES = [
  "deportes.ver",
  "divisiones_anio.ver",
  "entrenamientos.ver",
] as const;

export type AhoraDelClub = {
  /** Fecha civil `YYYY-MM-DD` en Argentina. */
  fecha: string;
  /** Hora `HH:MM` en Argentina. */
  hora: string;
};

export type SesionParaInicio = {
  id: string;
  divisionAnioId: string;
  divisionId: string;
  deporteId: string;
  divisionNombre: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  lugar: string;
  suspendida: boolean;
};

export type PlantelParaInicio = {
  personaId: string;
  divisionAnioId: string;
  anio: number;
};

/** Conteos del inicio. Null = el usuario no puede ver ese dato. */
export type ResumenInicioClub = {
  jugadores: number | null;
  lesionados: number | null;
  sesionesDeLaSemana: number | null;
  proximas: SesionParaInicio[];
};

function partesArgentina(ahora: Date): Record<string, string> {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ahora);
  return Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
}

/** Fecha y hora civiles de Argentina, iguales en servidor y navegador. */
export function ahoraDelClub(ahora = new Date()): AhoraDelClub {
  const partes = partesArgentina(ahora);
  return {
    fecha: `${partes.year}-${partes.month}-${partes.day}`,
    hora: `${partes.hour}:${partes.minute}`,
  };
}

function diaSiguiente(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia + 1));
  const mesTexto = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const diaTexto = String(utc.getUTCDate()).padStart(2, "0");
  return `${utc.getUTCFullYear()}-${mesTexto}-${diaTexto}`;
}

function diaIso(fecha: string): number {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const domingoCero = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
  return domingoCero === 0 ? 7 : domingoCero;
}

/** Domingo de la semana de esa fecha (lunes a domingo). */
export function domingoDeLaSemana(fecha: string): string {
  let cursor = fecha;
  while (diaIso(cursor) !== 7) cursor = diaSiguiente(cursor);
  return cursor;
}

function sesionSigueAbierta(sesion: SesionParaInicio, ahora: AhoraDelClub): boolean {
  if (sesion.fecha > ahora.fecha) return true;
  if (sesion.fecha < ahora.fecha) return false;
  return sesion.horaFin >= ahora.hora;
}

/**
 * Sesiones de hoy al domingo de esta semana que todavía no terminaron.
 * Las suspendidas no entran.
 */
export function proximasSesionesDeLaSemana(
  sesiones: readonly SesionParaInicio[],
  ahora: AhoraDelClub,
): SesionParaInicio[] {
  const domingo = domingoDeLaSemana(ahora.fecha);
  return sesiones
    .filter(
      (sesion) =>
        !sesion.suspendida &&
        sesion.fecha >= ahora.fecha &&
        sesion.fecha <= domingo &&
        sesionSigueAbierta(sesion, ahora),
    )
    .sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio),
    );
}

/** «Hoy 18:00», «Mañana 19:30» o «Sáb 10:00». */
export function textoCuandoSesion(
  fecha: string,
  horaInicio: string,
  hoy: string,
): string {
  if (fecha === hoy) return `Hoy ${horaInicio}`;
  if (fecha === diaSiguiente(hoy)) return `Mañana ${horaInicio}`;
  const corto = DIAS_DE_SEMANA.find((item) => item.dia === diaIso(fecha))?.corto ?? "";
  return `${corto} ${horaInicio}`;
}

/**
 * Null = todos los planteles del club. Un set vacío = no puede ver jugadores.
 * Un set con ids = solo esas división-año.
 */
export function divisionesAnioParaJugadores(
  efectivos: PermisosEfectivos,
): ReadonlySet<string> | null {
  if (PERMISOS_JUGADORES.some((codigo) => efectivos.club.has(codigo))) return null;
  const ids = new Set<string>();
  for (const [id, set] of efectivos.porDivisionAnio) {
    if (PERMISOS_JUGADORES.some((codigo) => set.has(codigo))) ids.add(id);
  }
  return ids;
}

export function puedeVerSesionesDelInicio(efectivos: PermisosEfectivos): boolean {
  return tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver");
}

export function puedeVerLesionadosDelInicio(efectivos: PermisosEfectivos): boolean {
  return tienePermisoEnAlgunAlcance(efectivos, "lesiones.ver");
}

/** Un socio en dos planteles cuenta una vez. `visibles` null = todo el club. */
export function cantidadJugadoresUnicos(
  plantel: readonly PlantelParaInicio[],
  anio: number,
  visibles: ReadonlySet<string> | null,
): number {
  const personas = new Set<string>();
  for (const fila of plantel) {
    if (fila.anio !== anio) continue;
    if (visibles && !visibles.has(fila.divisionAnioId)) continue;
    personas.add(fila.personaId);
  }
  return personas.size;
}
