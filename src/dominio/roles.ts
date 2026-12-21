/**
 * Roles de cada club (#220 / #206).
 * El Super Admin del sistema es el único rol fijo; cada club arma el resto
 * eligiendo nivel y permisos del catálogo en código.
 */

import {
  codigoPerteneceAlCatalogo,
  permisoEsSoloClub,
  todosLosCodigosDePermiso,
} from "./catalogo-permisos";

export const NOMBRE_SUPER_ADMIN = "Super Admin";
export const CLAVE_SUPER_ADMIN = "super_admin";

export type AlcanceRol = "club" | "deporte_club" | "actividad" | "division_anio";

export const ALCANCES_ROL: readonly AlcanceRol[] = [
  "club",
  "deporte_club",
  "actividad",
  "division_anio",
];

export type Rol = {
  id: string;
  nombre: string;
  descripcion: string | null;
  alcance: AlcanceRol;
  /** Códigos guardados; para el fijo se ignoran a favor del catálogo completo. */
  permisos: string[];
  fijo: boolean;
  /** Clave estable del seed (Super Admin y roles iniciales). */
  clave: string | null;
  /** Null solo en el Super Admin del sistema. */
  clubId: string | null;
};

export type RolInput = {
  nombre: string;
  descripcion: string;
  alcance: AlcanceRol;
  permisos: string[];
};

export type ErroresRol = {
  nombre?: string;
  descripcion?: string;
  alcance?: string;
  permisos?: string;
};

export const LARGO_MAXIMO_NOMBRE_ROL = 60;
export const LARGO_MAXIMO_DESCRIPCION_ROL = 280;

export const MENSAJE_ROL_FIJO =
  "El Super Admin es un rol fijo: no se puede editar ni eliminar.";

export function esAlcanceRol(valor: string): valor is AlcanceRol {
  return (ALCANCES_ROL as readonly string[]).includes(valor);
}

export function textoAlcanceRol(alcance: AlcanceRol): string {
  if (alcance === "club") return "club";
  if (alcance === "deporte_club") return "deporte del club";
  if (alcance === "actividad") return "actividad";
  return "división-año";
}

/** Los permisos solo-club no entran en un rol de división-año. */
export function alcanceAdmitePermisosSoloClub(alcance: AlcanceRol): boolean {
  return alcance !== "division_anio";
}

export function validarRol(
  input: RolInput,
  opts?: { nombresExistentes?: readonly string[]; excluirNombre?: string },
): ErroresRol {
  const errores: ErroresRol = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné un nombre para el rol.";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_ROL) {
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_ROL} caracteres.`;
  } else if (nombre.toLowerCase() === NOMBRE_SUPER_ADMIN.toLowerCase()) {
    errores.nombre = "Ese nombre está reservado para el rol fijo.";
  } else if (opts?.nombresExistentes) {
    const excluir = opts.excluirNombre?.trim().toLowerCase();
    const repetido = opts.nombresExistentes.some(
      (existente) =>
        existente.trim().toLowerCase() === nombre.toLowerCase() &&
        existente.trim().toLowerCase() !== excluir,
    );
    if (repetido) {
      errores.nombre = "Ya hay un rol con ese nombre.";
    }
  }

  if (input.descripcion.trim().length > LARGO_MAXIMO_DESCRIPCION_ROL) {
    errores.descripcion = `La descripción puede tener hasta ${LARGO_MAXIMO_DESCRIPCION_ROL} caracteres.`;
  }

  if (!esAlcanceRol(input.alcance)) {
    errores.alcance = "Elegí el nivel del rol.";
  }

  const permisos = [...new Set(input.permisos.map((p) => p.trim()).filter(Boolean))];
  if (permisos.length === 0) {
    errores.permisos = "Elegí al menos un permiso.";
  } else {
    const desconocidos = permisos.filter((codigo) => !codigoPerteneceAlCatalogo(codigo));
    if (desconocidos.length > 0) {
      errores.permisos = "Hay permisos que no existen en el catálogo.";
    } else if (!alcanceAdmitePermisosSoloClub(input.alcance)) {
      const incompatibles = permisos.filter((codigo) => permisoEsSoloClub(codigo));
      if (incompatibles.length > 0) {
        errores.permisos =
          "Un rol de división-año no puede incluir permisos que solo tienen sentido a nivel club.";
      }
    }
  }

  return errores;
}

/** Solo para un input que pasó `validarRol`. */
export function rolParaGuardar(input: RolInput): {
  nombre: string;
  descripcion: string | null;
  alcance: AlcanceRol;
  permisos: string[];
} {
  const descripcion = input.descripcion.trim();
  return {
    nombre: input.nombre.trim(),
    descripcion: descripcion ? descripcion : null,
    alcance: input.alcance,
    permisos: [...new Set(input.permisos.map((p) => p.trim()).filter(Boolean))],
  };
}

export function errorAlModificarRolFijo(rol: {
  fijo: boolean;
  nombre?: string;
}): string | null {
  if (rol.fijo) return MENSAJE_ROL_FIJO;
  return null;
}

export type AsignacionActivaResumen = {
  personaNombre: string;
  detalle: string;
};

export function errorAlEliminarRol(params: {
  fijo: boolean;
  asignacionesActivas: readonly AsignacionActivaResumen[];
}): string | null {
  const fijo = errorAlModificarRolFijo({ fijo: params.fijo });
  if (fijo) return fijo;
  const n = params.asignacionesActivas.length;
  if (n === 0) return null;
  if (n === 1) {
    return "Este rol tiene 1 asignación activa. Revocala antes de eliminarlo.";
  }
  return `Este rol tiene ${n} asignaciones activas. Revocalas antes de eliminarlo.`;
}

export function permisosEfectivosDelRol(rol: {
  fijo: boolean;
  clave: string | null;
  permisos: readonly string[];
}): string[] {
  if (rol.fijo || rol.clave === CLAVE_SUPER_ADMIN) {
    return todosLosCodigosDePermiso();
  }
  return [...rol.permisos];
}

/** Permisos iniciales razonables de los roles seed (editables). */
export const PERMISOS_SEED_ROLES: Record<string, readonly string[]> = {
  admin_club: todosLosCodigosDePermiso(),
  secretaria: [
    "club.ver",
    "deportes.ver",
    "personas.ver",
    "personas.crear_editar",
    "personas.gestionar_membresia",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "roles.ver",
    "roles.habilitar_acceso",
  ],
  entrenador: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "entrenamientos.tomar_asistencia",
    "entrenamientos.ver_contenidos",
    "entrenamientos.gestionar_contenidos",
    "entrenamientos.ver_plan",
    "entrenamientos.gestionar_plan",
  ],
  dt: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "divisiones_anio.gestionar_jugadores",
    "divisiones_anio.gestionar_posiciones_de_juego",
    "entrenamientos.ver",
    "entrenamientos.tomar_asistencia",
    "entrenamientos.ver_contenidos",
    "entrenamientos.gestionar_contenidos",
    "entrenamientos.ver_plan",
    "entrenamientos.gestionar_plan",
    "torneos.elegir_jugadores",
  ],
  manager: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "divisiones_anio.gestionar_jugadores",
    "divisiones_anio.gestionar_staff",
    "entrenamientos.ver",
    "entrenamientos.tomar_asistencia",
  ],
  pf: [
    "personas.ver",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "entrenamientos.ver_contenidos",
    "entrenamientos.gestionar_contenidos",
    "entrenamientos.ver_plan",
    "entrenamientos.gestionar_plan",
  ],
};

export const ROLES_SEED: readonly {
  clave: string;
  nombre: string;
  descripcion: string;
  alcance: AlcanceRol;
}[] = [
  {
    clave: "admin_club",
    nombre: "Admin de Club",
    descripcion: "Gestión completa del club.",
    alcance: "club",
  },
  {
    clave: "secretaria",
    nombre: "Secretaría",
    descripcion: "Personas y acceso del club.",
    alcance: "club",
  },
  {
    clave: "entrenador",
    nombre: "Entrenador",
    descripcion: "Entrenos y asistencia de la división-año.",
    alcance: "division_anio",
  },
  {
    clave: "dt",
    nombre: "DT",
    descripcion: "Plantel y asistencia de la división-año.",
    alcance: "division_anio",
  },
  {
    clave: "manager",
    nombre: "Manager",
    descripcion: "Plantel, staff y asistencia de la división-año.",
    alcance: "division_anio",
  },
  {
    clave: "pf",
    nombre: "PF",
    descripcion: "Seguimiento de entrenamientos de la división-año.",
    alcance: "division_anio",
  },
];

export type RolSeedDelClub = {
  clubId: string;
  clave: string;
  nombre: string;
  descripcion: string;
  alcance: AlcanceRol;
  permisos: string[];
  fijo: false;
};

/** Roles iniciales que el Super Admin deja en cada club; el club puede cambiarlos. */
export function rolesSeedParaClub(clubId: string): RolSeedDelClub[] {
  return ROLES_SEED.map((rol) => ({
    clubId,
    clave: rol.clave,
    nombre: rol.nombre,
    descripcion: rol.descripcion,
    alcance: rol.alcance,
    permisos: [...(PERMISOS_SEED_ROLES[rol.clave] ?? [])],
    fijo: false as const,
  }));
}
