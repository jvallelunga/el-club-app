/**
 * Lesiones en Personas (#243): quién tiene una lesión activa hoy, con el estado
 * más restrictivo, y el orden de la ficha. Lógica pura: las reglas del estado
 * viven en `lesiones.ts`.
 */

import { lesionCubreLaFecha, type EstadoOperativo, type Lesion } from "./lesiones";
import {
  divisionesAnioConPermiso,
  permisoEsClubWide,
  type PermisosEfectivos,
} from "./permisos-efectivos";
import type { PlantelDelAnio } from "./lista-personas";

export const PERMISO_VER_LESIONES = "lesiones.ver";

export type LesionAbierta = Pick<
  Lesion,
  "personaId" | "estado" | "fechaInicio" | "fechaAltaReal"
>;

/** Estado de hoy por Persona. Quien no tiene una lesión activa no aparece. */
export type EstadosDeLesion = Record<string, EstadoOperativo>;

/** Una Persona al alcance de quien ve lesiones, sin documento ni contacto. */
export type PersonaConLesion = {
  id: string;
  apellido: string;
  nombre: string;
  planteles: PlantelDelAnio[];
};

export function estadosDeLesion(
  lesiones: readonly LesionAbierta[],
  hoy: string,
): EstadosDeLesion {
  const estados: EstadosDeLesion = {};
  for (const lesion of lesiones) {
    if (lesion.estado === "alta" || !lesionCubreLaFecha(lesion, hoy)) continue;
    if (estados[lesion.personaId] !== "reposo_total") estados[lesion.personaId] = lesion.estado;
  }
  return estados;
}

/**
 * True si las lesiones de quien juega en esas divisiones-año se pueden ver: con
 * alcance de club, siempre; si no, con `lesiones.ver` en alguna. La base ya lo
 * exige con RLS; acá se aplica también cuando el Super Admin simula.
 */
export function alcanzaLesionesDe(
  efectivos: PermisosEfectivos,
  divisionAnioIds: readonly string[],
): boolean {
  if (permisoEsClubWide(efectivos, PERMISO_VER_LESIONES)) return true;
  const permitidas = divisionesAnioConPermiso(efectivos, PERMISO_VER_LESIONES);
  return divisionAnioIds.some((id) => permitidas.includes(id));
}

const ORDEN_ACTIVA: Record<string, number> = { reposo_total: 0, diferenciado: 1 };

/** Activas: más restrictiva primero, luego la más reciente. Cerradas: alta más reciente primero. */
export function separarLesionesDeLaFicha<
  L extends Pick<Lesion, "estado" | "fechaInicio" | "fechaAltaReal">,
>(lesiones: readonly L[]): { activas: L[]; cerradas: L[] } {
  const activas = lesiones
    .filter((l) => l.estado !== "alta")
    .sort(
      (a, b) =>
        (ORDEN_ACTIVA[a.estado] ?? 9) - (ORDEN_ACTIVA[b.estado] ?? 9) ||
        b.fechaInicio.localeCompare(a.fechaInicio),
    );
  const cerradas = lesiones
    .filter((l) => l.estado === "alta")
    .sort((a, b) => (b.fechaAltaReal ?? "").localeCompare(a.fechaAltaReal ?? ""));
  return { activas, cerradas };
}

export function duracionEnDias(inicio: string, fin: string): number {
  const ms = Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function textoDuracion(dias: number): string {
  return dias === 1 ? "1 día" : `${dias} días`;
}

/** «02/12 19:10» en hora de Argentina (igual en servidor y navegador). */
export function fechaHoraCorta(instanteIso: string): string {
  const partes = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instanteIso));
  const v = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  const dos = (t: string) => v(t).padStart(2, "0");
  return `${dos("day")}/${dos("month")} ${dos("hour")}:${dos("minute")}`;
}
