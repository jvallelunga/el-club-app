/**
 * Simulación de permisos para el Super Admin (#145 / #67).
 * Estado tipado, resumen de la barra y armado de roles sintéticos
 * para el gancho `override` de `resolverPermisosEfectivos` (#144).
 */

import type { AlcanceRol } from "./roles";
import type { RolActivoParaPermisos } from "./permisos-efectivos";

export const COOKIE_SIMULACION = "el_club_simulacion";

export const MENSAJE_SIN_ROLES_SIMULACION = "Elegí al menos un rol.";
export const MENSAJE_DIVISION_ANIO_SIMULACION =
  "Elegí al menos una división-año para los roles de división-año.";

export type RolParaSimular = {
  id: string;
  nombre: string;
  alcance: AlcanceRol;
  permisos: readonly string[];
};

export type SeleccionRolSimulacion = {
  rol: RolParaSimular;
  divisionAnioIds: readonly string[];
};

/** Detalle de un rol ya resuelto para mostrar y para armar el override. */
export type RolEnSimulacion = {
  nombre: string;
  alcance: AlcanceRol;
  etiquetaDivisionAnio: string | null;
  /** Presentes cuando el estado está listo para override (cookie / activación). */
  rolId?: string;
  divisionAnioId?: string | null;
  deporteId?: string | null;
  actividadId?: string | null;
  permisos?: readonly string[];
};

export type EstadoSimulacion = {
  clubId: string;
  modo: "persona" | "roles";
  personaId?: string;
  etiquetaPersona?: string;
  roles: RolEnSimulacion[];
};

/** Datos de la barra «Ver como…» para el shell del club (#145). */
export type DatosBarraSimulacion = {
  clubId: string;
  slug: string;
  nombreClub: string;
  estado: EstadoSimulacion | null;
  personas: PersonaOpcionSimulacion[];
  roles: RolParaSimular[];
  divisionesAnio: { id: string; anio: number; etiqueta: string }[];
};

/** Rol vigente de una persona, listo para simular o para la barra. */
export type RolActivoDePersona = {
  rolId: string;
  nombre: string;
  alcance: AlcanceRol;
  divisionAnioId: string | null;
  deporteId: string | null;
  actividadId: string | null;
  etiquetaDivisionAnio: string | null;
  permisos: readonly string[];
};

export type PersonaOpcionSimulacion = {
  id: string;
  nombre: string;
  apellido: string;
  etiqueta: string;
  rolesActivos: RolActivoDePersona[];
};

function etiquetasDaUnicas(roles: readonly RolEnSimulacion[]): string[] {
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const rol of roles) {
    const et = rol.etiquetaDivisionAnio?.trim();
    if (!et || vistas.has(et)) continue;
    vistas.add(et);
    out.push(et);
  }
  return out;
}

/**
 * Texto inequívoco para la barra ámbar.
 * Persona: «Apellido, Nombre · Rol (DA)».
 * Roles: «RolA + RolB (DA)».
 */
export function resumenSimulacion(estado: EstadoSimulacion): string {
  const nombresRoles = estado.roles.map((r) => r.nombre);
  const das = etiquetasDaUnicas(estado.roles);
  const sufijoDa = das.length > 0 ? ` (${das.join(", ")})` : "";

  if (estado.modo === "persona") {
    const quien = estado.etiquetaPersona?.trim() || "Persona";
    const rolesTxt = nombresRoles.length > 0 ? nombresRoles.join(" + ") : "sin roles";
    return `${quien} · ${rolesTxt}${sufijoDa}`;
  }

  const rolesTxt =
    nombresRoles.length > 0 ? nombresRoles.join(" + ") : "sin roles";
  return `${rolesTxt}${sufijoDa}`;
}

export function validarSimulacionRoles(
  selecciones: readonly SeleccionRolSimulacion[],
): string | null {
  if (selecciones.length === 0) return MENSAJE_SIN_ROLES_SIMULACION;
  for (const sel of selecciones) {
    if (sel.rol.alcance === "division_anio" && sel.divisionAnioIds.length === 0) {
      return MENSAJE_DIVISION_ANIO_SIMULACION;
    }
  }
  return null;
}

/**
 * Roles sintéticos vigentes (alta hoy, sin baja) para alimentar el resolvedor.
 * Un rol `division_anio` se replica por cada división-año elegida.
 */
export function armarRolesDeSimulacion(
  selecciones: readonly SeleccionRolSimulacion[],
  hoy = "1970-01-01",
): RolActivoParaPermisos[] {
  const out: RolActivoParaPermisos[] = [];
  for (const sel of selecciones) {
    if (sel.rol.alcance === "club") {
      out.push({
        alcance: "club",
        permisos: sel.rol.permisos,
        divisionAnioId: null,
        alta: hoy,
        baja: null,
      });
      continue;
    }
    for (const daId of sel.divisionAnioIds) {
      out.push({
        alcance: "division_anio",
        permisos: sel.rol.permisos,
        divisionAnioId: daId,
        alta: hoy,
        baja: null,
      });
    }
  }
  return out;
}

/** Roles activos a partir del estado ya guardado en cookie. */
export function rolesActivosDesdeEstado(
  estado: EstadoSimulacion,
  hoy = "1970-01-01",
): RolActivoParaPermisos[] {
  const out: RolActivoParaPermisos[] = [];
  for (const rol of estado.roles) {
    if (!rol.permisos || rol.permisos.length === 0) continue;
    if (rol.alcance === "club") {
      out.push({
        alcance: "club",
        permisos: rol.permisos,
        divisionAnioId: null,
        alta: hoy,
        baja: null,
      });
      continue;
    }
    if (rol.alcance === "deporte_club") {
      if (!rol.deporteId) continue;
      out.push({
        alcance: "deporte_club",
        permisos: rol.permisos,
        divisionAnioId: null,
        deporteId: rol.deporteId,
        alta: hoy,
        baja: null,
      });
      continue;
    }
    if (rol.alcance === "actividad") {
      if (!rol.actividadId) continue;
      out.push({
        alcance: "actividad",
        permisos: rol.permisos,
        divisionAnioId: null,
        actividadId: rol.actividadId,
        alta: hoy,
        baja: null,
      });
      continue;
    }
    if (!rol.divisionAnioId) continue;
    out.push({
      alcance: "division_anio",
      permisos: rol.permisos,
      divisionAnioId: rol.divisionAnioId,
      alta: hoy,
      baja: null,
    });
  }
  return out;
}

export function serializarCookieSimulacion(estado: EstadoSimulacion): string {
  return JSON.stringify(estado);
}

function esAlcance(valor: unknown): valor is AlcanceRol {
  return (
    valor === "club" ||
    valor === "deporte_club" ||
    valor === "actividad" ||
    valor === "division_anio"
  );
}

function esRolEnSimulacion(valor: unknown): valor is RolEnSimulacion {
  if (!valor || typeof valor !== "object") return false;
  const r = valor as Record<string, unknown>;
  if (typeof r.nombre !== "string") return false;
  if (!esAlcance(r.alcance)) return false;
  if (r.etiquetaDivisionAnio !== null && typeof r.etiquetaDivisionAnio !== "string") {
    return false;
  }
  return true;
}

function esEstadoSimulacion(valor: unknown): valor is EstadoSimulacion {
  if (!valor || typeof valor !== "object") return false;
  const e = valor as Record<string, unknown>;
  if (typeof e.clubId !== "string" || !e.clubId) return false;
  if (e.modo !== "persona" && e.modo !== "roles") return false;
  if (!Array.isArray(e.roles) || !e.roles.every(esRolEnSimulacion)) return false;
  if (e.modo === "persona" && typeof e.personaId !== "string") return false;
  return true;
}

/**
 * Parsea la cookie. Con `clubId` exigido, un club distinto desactiva
 * (cambiar de club limpia la simulación a efectos prácticos).
 */
export function parsearCookieSimulacion(
  raw: string | null | undefined,
  clubId?: string,
): EstadoSimulacion | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!esEstadoSimulacion(parsed)) return null;
    if (clubId !== undefined && parsed.clubId !== clubId) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Búsqueda del selector «Ver como…» por apellido/nombre. */
export function filtrarPersonasPorBusqueda<
  T extends { apellido: string; nombre: string },
>(personas: readonly T[], busqueda: string): T[] {
  const q = busqueda.trim().toLowerCase();
  if (!q) return [...personas];
  return personas.filter((p) => {
    const etiqueta = `${p.apellido}, ${p.nombre}`.toLowerCase();
    return etiqueta.includes(q);
  });
}

/** Texto de un rol activo en la lista del selector. */
export function textoRolActivoParaLista(rol: {
  nombre: string;
  etiquetaDivisionAnio: string | null;
}): string {
  if (rol.etiquetaDivisionAnio) {
    return `${rol.nombre} (${rol.etiquetaDivisionAnio})`;
  }
  return rol.nombre;
}
