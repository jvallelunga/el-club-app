/**
 * Resolución de permisos efectivos (#144 / #67).
 * Un único punto tipado sobre el catálogo: UI, server actions y APIs
 * preguntan acá. El Super Admin (5/5) puede pasar `override` para simular.
 */

import { todosLosCodigosDePermiso } from "./catalogo-permisos";
import type { AlcanceRol } from "./roles";

export const MENSAJE_SIN_PERMISO = "No tenés permiso para esta acción.";

export type RolActivoParaPermisos = {
  alcance: AlcanceRol;
  permisos: readonly string[];
  divisionAnioId: string | null;
  /** ISO yyyy-mm-dd */
  alta: string;
  /** ISO yyyy-mm-dd o null si sigue vigente. */
  baja: string | null;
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
export function resolverPermisosEfectivos(params: {
  esSuperAdmin: boolean;
  rolesActivos: readonly RolActivoParaPermisos[];
  hoy?: string;
  override?: PermisosEfectivos | null;
}): PermisosEfectivos {
  if (params.override) return params.override;
  if (params.esSuperAdmin) return todosANivelClub();

  const dia = params.hoy ?? hoyIso();
  const club = new Set<string>();
  const porDivisionAnio = new Map<string, Set<string>>();

  for (const rol of params.rolesActivos) {
    if (!vigenteEn(rol, dia)) continue;
    if (rol.alcance === "club") {
      for (const codigo of rol.permisos) club.add(codigo);
      continue;
    }
    if (!rol.divisionAnioId) continue;
    let set = porDivisionAnio.get(rol.divisionAnioId);
    if (!set) {
      set = new Set();
      porDivisionAnio.set(rol.divisionAnioId, set);
    }
    for (const codigo of rol.permisos) set.add(codigo);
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
