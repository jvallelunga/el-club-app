/**
 * Vistas de lesiones (#147): lista de «Lesionados activos» del club y orden de
 * la ficha de la Persona. Lógica pura: las reglas del estado viven en `lesiones.ts`.
 */

import {
  lesionCubreLaFecha,
  type EstadoOperativo,
  type Lesion,
  type ZonaCuerpo,
} from "./lesiones";
import { fechaHoyIso } from "./asignacion-roles";
import {
  divisionesAnioConPermiso,
  permisoEsClubWide,
  tienePermiso,
  type PermisosEfectivos,
} from "./permisos-efectivos";

export type DivisionAnioDeLesionado = {
  id: string;
  deporteId: string;
  deporteNombre: string;
  divisionNombre: string;
  anio: number;
};

/** Una lesión abierta con los datos de la Persona y de su plantel. */
export type LesionActivaFila = {
  lesionId: string;
  personaId: string;
  apellido: string;
  nombre: string;
  estado: Lesion["estado"];
  zonaCuerpo: ZonaCuerpo;
  descripcion: string;
  fechaInicio: string;
  fechaEstimadaAlta: string | null;
  fechaAltaReal: string | null;
  divisionesAnio: DivisionAnioDeLesionado[];
};

export type LesionDeLesionado = Pick<
  LesionActivaFila,
  "lesionId" | "zonaCuerpo" | "descripcion" | "fechaInicio" | "fechaEstimadaAlta"
> & { estado: EstadoOperativo };

export type LesionadoActivo = {
  personaId: string;
  apellido: string;
  nombre: string;
  /** El más restrictivo entre sus lesiones activas. */
  estado: EstadoOperativo;
  lesiones: LesionDeLesionado[];
  divisionesAnio: DivisionAnioDeLesionado[];
};

export const PERMISO_VER_LESIONES = "lesiones.ver";
export const PERMISO_GESTIONAR_LESIONES = "lesiones.gestionar";

/** Una fila por Persona con al menos una lesión activa en `hoy`. */
export function agruparLesionadosActivos(
  filas: readonly LesionActivaFila[],
  hoy: string = fechaHoyIso(),
): LesionadoActivo[] {
  const porPersona = new Map<string, LesionadoActivo>();
  for (const f of filas) {
    if (f.estado === "alta" || !lesionCubreLaFecha(f, hoy)) continue;
    const lesion: LesionDeLesionado = {
      lesionId: f.lesionId,
      estado: f.estado,
      zonaCuerpo: f.zonaCuerpo,
      descripcion: f.descripcion,
      fechaInicio: f.fechaInicio,
      fechaEstimadaAlta: f.fechaEstimadaAlta,
    };
    const actual = porPersona.get(f.personaId);
    if (!actual) {
      porPersona.set(f.personaId, {
        personaId: f.personaId,
        apellido: f.apellido,
        nombre: f.nombre,
        estado: f.estado,
        lesiones: [lesion],
        divisionesAnio: f.divisionesAnio,
      });
      continue;
    }
    actual.lesiones.push(lesion);
    if (f.estado === "reposo_total") actual.estado = "reposo_total";
  }
  return [...porPersona.values()].sort(
    (a, b) => a.apellido.localeCompare(b.apellido, "es") || a.nombre.localeCompare(b.nombre, "es"),
  );
}

export type FiltrosLesionados = {
  deporteId?: string | null;
  divisionAnioId?: string | null;
  estado?: EstadoOperativo | null;
};

export function filtrarLesionados(
  lista: readonly LesionadoActivo[],
  filtros: FiltrosLesionados,
): LesionadoActivo[] {
  return lista.filter((l) => {
    if (filtros.estado && l.estado !== filtros.estado) return false;
    if (filtros.deporteId && !l.divisionesAnio.some((d) => d.deporteId === filtros.deporteId)) {
      return false;
    }
    if (
      filtros.divisionAnioId &&
      !l.divisionesAnio.some((d) => d.id === filtros.divisionAnioId)
    ) {
      return false;
    }
    return true;
  });
}

export function opcionesDeFiltroLesionados(lista: readonly LesionadoActivo[]): {
  deportes: { id: string; nombre: string }[];
  divisionesAnio: DivisionAnioDeLesionado[];
} {
  const deportes = new Map<string, string>();
  const divisiones = new Map<string, DivisionAnioDeLesionado>();
  for (const l of lista) {
    for (const d of l.divisionesAnio) {
      deportes.set(d.deporteId, d.deporteNombre);
      divisiones.set(d.id, d);
    }
  }
  return {
    deportes: [...deportes].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    divisionesAnio: [...divisiones.values()].sort(
      (a, b) =>
        a.deporteNombre.localeCompare(b.deporteNombre, "es") ||
        a.divisionNombre.localeCompare(b.divisionNombre, "es") ||
        b.anio - a.anio,
    ),
  };
}

/**
 * Acota a lo que el usuario puede ver: todo el club con `lesiones.ver` de alcance
 * club; si no, solo Personas de las divisiones-año donde lo tiene. (La base ya lo
 * exige con RLS; esto es el segundo seguro de la UI.)
 */
export function acotarLesionadosAlAlcance(
  lista: readonly LesionadoActivo[],
  efectivos: PermisosEfectivos,
): LesionadoActivo[] {
  if (permisoEsClubWide(efectivos, PERMISO_VER_LESIONES)) return [...lista];
  const permitidas = new Set(divisionesAnioConPermiso(efectivos, PERMISO_VER_LESIONES));
  if (permitidas.size === 0) return [];
  return lista.filter((l) => l.divisionesAnio.some((d) => permitidas.has(d.id)));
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

/** `lesiones.gestionar` a nivel club, o en alguna división-año del plantel de la Persona. */
export function puedeGestionarLesionesDe(
  efectivos: PermisosEfectivos,
  divisionesAnioDeLaPersona: readonly string[],
): boolean {
  if (tienePermiso(efectivos, PERMISO_GESTIONAR_LESIONES)) return true;
  return divisionesAnioDeLaPersona.some((id) => tienePermiso(efectivos, PERMISO_GESTIONAR_LESIONES, id));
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
