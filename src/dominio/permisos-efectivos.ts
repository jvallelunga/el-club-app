/**
 * Resolución de permisos efectivos (#144 / #67).
 * Un único punto tipado sobre el catálogo: UI, server actions y APIs
 * preguntan acá. El Super Admin (5/5) puede pasar `override` para simular.
 */

import {
  permisoEsSoloClub,
  todosLosCodigosDePermiso,
} from "./catalogo-permisos";
import type { AlcanceRol } from "./roles";

export const MENSAJE_SIN_PERMISO = "No tenés permiso para esta acción.";

export type RolActivoParaPermisos = {
  alcance: AlcanceRol;
  permisos: readonly string[];
  divisionAnioId: string | null;
  /** Deporte del club cuando el rol es de nivel deporte_club. */
  deporteId?: string | null;
  /** Actividad cuando el rol es de nivel actividad. */
  actividadId?: string | null;
  /** ISO yyyy-mm-dd */
  alta: string;
  /** ISO yyyy-mm-dd o null si sigue vigente. */
  baja: string | null;
};

/** División-año del club, para expandir roles de actividad o deporte. */
export type DivisionAnioParaAlcance = {
  id: string;
  actividadId: string;
  deporteId: string;
};

/** Rol sintético para quien sigue entrando por `club_miembro` admin (#85 → #144). */
export const ROL_ADMIN_MIEMBRO: RolActivoParaPermisos = {
  alcance: "club",
  permisos: todosLosCodigosDePermiso(),
  divisionAnioId: null,
  alta: "1970-01-01",
  baja: null,
};

export type PermisosEfectivos = {
  /** Permisos que aplican a todo el club (roles de alcance `club` o Super Admin). */
  club: ReadonlySet<string>;
  /** Permisos por división-año (solo roles de alcance `division_anio`). */
  porDivisionAnio: ReadonlyMap<string, ReadonlySet<string>>;
};

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function vigenteEn(
  periodo: Pick<RolActivoParaPermisos, "alta" | "baja">,
  dia: string,
): boolean {
  if (periodo.alta > dia) return false;
  if (periodo.baja === null) return true;
  return periodo.baja >= dia;
}

function vacios(): PermisosEfectivos {
  return { club: new Set(), porDivisionAnio: new Map() };
}

function todosANivelClub(): PermisosEfectivos {
  return { club: new Set(todosLosCodigosDePermiso()), porDivisionAnio: new Map() };
}

/**
 * Calcula los permisos efectivos de un usuario en un club.
 * `override` sustituye el resultado (gancho para la simulación del Super Admin).
 */
function agregarEnDivision(
  porDivisionAnio: Map<string, Set<string>>,
  divisionAnioId: string,
  codigo: string,
) {
  let set = porDivisionAnio.get(divisionAnioId);
  if (!set) {
    set = new Set();
    porDivisionAnio.set(divisionAnioId, set);
  }
  set.add(codigo);
}

function divisionesAlcanzadas(
  rol: RolActivoParaPermisos,
  divisionesAnio: readonly DivisionAnioParaAlcance[],
): string[] {
  if (rol.alcance === "division_anio") {
    return rol.divisionAnioId ? [rol.divisionAnioId] : [];
  }
  if (rol.alcance === "actividad" && rol.actividadId) {
    return divisionesAnio
      .filter((da) => da.actividadId === rol.actividadId)
      .map((da) => da.id);
  }
  if (rol.alcance === "deporte_club" && rol.deporteId) {
    return divisionesAnio
      .filter((da) => da.deporteId === rol.deporteId)
      .map((da) => da.id);
  }
  return [];
}

export function resolverPermisosEfectivos(params: {
  esSuperAdmin: boolean;
  rolesActivos: readonly RolActivoParaPermisos[];
  hoy?: string;
  override?: PermisosEfectivos | null;
  divisionesAnio?: readonly DivisionAnioParaAlcance[];
}): PermisosEfectivos {
  if (params.override) return params.override;
  if (params.esSuperAdmin) return todosANivelClub();

  const dia = params.hoy ?? hoyIso();
  const club = new Set<string>();
  const porDivisionAnio = new Map<string, Set<string>>();
  const divisionesAnio = params.divisionesAnio ?? [];

  for (const rol of params.rolesActivos) {
    if (!vigenteEn(rol, dia)) continue;
    if (rol.alcance === "club") {
      for (const codigo of rol.permisos) club.add(codigo);
      continue;
    }
    const destinos = divisionesAlcanzadas(rol, divisionesAnio);
    for (const codigo of rol.permisos) {
      if (
        (rol.alcance === "deporte_club" || rol.alcance === "actividad") &&
        permisoEsSoloClub(codigo)
      ) {
        club.add(codigo);
        continue;
      }
      for (const id of destinos) {
        agregarEnDivision(porDivisionAnio, id, codigo);
      }
    }
  }

  return { club, porDivisionAnio };
}

/** True si el permiso aplica a nivel club o, si se pasa, en esa división-año. */
export function tienePermiso(
  efectivos: PermisosEfectivos,
  codigo: string,
  divisionAnioId?: string | null,
): boolean {
  if (efectivos.club.has(codigo)) return true;
  if (!divisionAnioId) return false;
  return efectivos.porDivisionAnio.get(divisionAnioId)?.has(codigo) === true;
}

/** Null si puede; mensaje limpio si no (para server actions / UI). */
export function errorSiNoTienePermiso(
  efectivos: PermisosEfectivos,
  codigo: string,
  divisionAnioId?: string | null,
): string | null {
  if (tienePermiso(efectivos, codigo, divisionAnioId)) return null;
  return MENSAJE_SIN_PERMISO;
}

export function mensajeAccesoRestringido(params: {
  seccion: string;
  nombreClub: string;
}): string {
  return `No tenés permiso para ver «${params.seccion}» en ${params.nombreClub}.`;
}

/** Permisos efectivos vacíos (sin roles / sin acceso). */
export function permisosVacios(): PermisosEfectivos {
  return vacios();
}

/**
 * Arma la lista de roles a resolver: asignaciones de la Persona más, si
 * corresponde, el Admin histórico vía `club_miembro` (regresión del Admin).
 */
export function rolesParaUsuarioEnClub(params: {
  esAdminMiembro: boolean;
  asignaciones: readonly RolActivoParaPermisos[];
}): RolActivoParaPermisos[] {
  if (!params.esAdminMiembro) return [...params.asignaciones];
  return [ROL_ADMIN_MIEMBRO, ...params.asignaciones];
}

/** Divisiones-año donde el usuario tiene al menos un permiso del catálogo. */
export function divisionesAnioConPermiso(
  efectivos: PermisosEfectivos,
  codigo: string,
): string[] {
  if (efectivos.club.has(codigo)) return []; // club-wide: no lista acotada
  const ids: string[] = [];
  for (const [id, set] of efectivos.porDivisionAnio) {
    if (set.has(codigo)) ids.push(id);
  }
  return ids;
}

/** True si el permiso aplica a nivel club (no hace falta división-año). */
export function permisoEsClubWide(
  efectivos: PermisosEfectivos,
  codigo: string,
): boolean {
  return efectivos.club.has(codigo);
}

/** True si el permiso está en club o en alguna división-año. */
export function tienePermisoEnAlgunAlcance(
  efectivos: PermisosEfectivos,
  codigo: string,
): boolean {
  if (efectivos.club.has(codigo)) return true;
  for (const set of efectivos.porDivisionAnio.values()) {
    if (set.has(codigo)) return true;
  }
  return false;
}

/** True si hay al menos un permiso efectivo (acceso al club). */
export function tieneAccesoAlClub(efectivos: PermisosEfectivos): boolean {
  if (efectivos.club.size > 0) return true;
  for (const set of efectivos.porDivisionAnio.values()) {
    if (set.size > 0) return true;
  }
  return false;
}

export type SeccionNavClub =
  | "inicio"
  | "club"
  | "sedes"
  | "deportes-club"
  | "torneos"
  | "contenidos"
  | "planes"
  | "rutinas"
  | "personas"
  | "lesiones"
  | "admins"
  | "roles";

/**
 * Secciones del menú del club según permisos efectivos.
 * Club / Sedes / Personas / Roles requieren permiso a nivel club;
 * Deportes aparece si hay permiso de deportes/divisiones/entrenos en cualquier alcance.
 */
export function seccionesNavDelClub(
  efectivos: PermisosEfectivos,
): SeccionNavClub[] {
  const secciones: SeccionNavClub[] = ["inicio"];
  if (
    permisoEsClubWide(efectivos, "club.ver") ||
    permisoEsClubWide(efectivos, "club.editar")
  ) {
    secciones.push("club", "sedes");
  }
  if (
    tienePermisoEnAlgunAlcance(efectivos, "deportes.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "divisiones_anio.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver")
  ) {
    secciones.push("deportes-club");
  }
  if (
    permisoEsClubWide(efectivos, "torneos.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "torneos.elegir_jugadores")
  ) {
    secciones.push("torneos");
  }
  if (tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver_contenidos")) {
    secciones.push("contenidos");
  }
  if (tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver_plan")) {
    secciones.push("planes");
    secciones.push("rutinas");
  }
  if (
    permisoEsClubWide(efectivos, "personas.ver") ||
    permisoEsClubWide(efectivos, "personas.crear_editar") ||
    permisoEsClubWide(efectivos, "roles.asignar_revocar")
  ) {
    secciones.push("personas");
  }
  if (tienePermisoEnAlgunAlcance(efectivos, "lesiones.ver")) {
    secciones.push("lesiones");
  }
  if (permisoEsClubWide(efectivos, "roles.ver")) {
    secciones.push("admins");
  }
  return secciones;
}
