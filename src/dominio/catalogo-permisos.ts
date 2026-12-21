/**
 * Catálogo de permisos de la app (#142 / #67).
 * Fuente de verdad tipada en código: el Super Admin arma roles eligiendo de esta lista.
 */

export type ClaveModuloPermiso =
  | "club"
  | "deportes"
  | "personas"
  | "divisiones_anio"
  | "entrenamientos"
  | "lesiones"
  | "torneos"
  | "roles";

export type ModuloPermiso = {
  clave: ClaveModuloPermiso;
  nombre: string;
};

export type Permiso = {
  codigo: string;
  modulo: ClaveModuloPermiso;
  nombre: string;
  descripcion: string;
  /** Si es true, un rol de alcance `division_anio` no puede incluirlo. */
  soloClub: boolean;
};

export const MODULOS_PERMISOS: readonly ModuloPermiso[] = [
  { clave: "club", nombre: "Club, sedes e instalaciones" },
  { clave: "deportes", nombre: "Deportes, divisiones y reglas de elegibilidad" },
  { clave: "personas", nombre: "Personas" },
  { clave: "divisiones_anio", nombre: "Divisiones-año y planteles" },
  { clave: "entrenamientos", nombre: "Entrenamientos y asistencia" },
  { clave: "lesiones", nombre: "Lesiones y evolución" },
  { clave: "torneos", nombre: "Torneos" },
  { clave: "roles", nombre: "Roles y accesos del club" },
] as const;

export const CATALOGO_PERMISOS: readonly Permiso[] = [
  {
    codigo: "club.ver",
    modulo: "club",
    nombre: "Ver",
    descripcion: "Ver datos del club, sedes e instalaciones.",
    soloClub: false,
  },
  {
    codigo: "club.editar",
    modulo: "club",
    nombre: "Editar",
    descripcion: "Editar datos del club, sedes e instalaciones.",
    soloClub: true,
  },
  {
    codigo: "deportes.ver",
    modulo: "deportes",
    nombre: "Ver",
    descripcion: "Ver deportes del club, divisiones y reglas de elegibilidad.",
    soloClub: false,
  },
  {
    codigo: "deportes.crear_editar",
    modulo: "deportes",
    nombre: "Crear/editar",
    descripcion: "Crear y editar divisiones y reglas de elegibilidad del club.",
    soloClub: true,
  },
  {
    codigo: "deportes.archivar",
    modulo: "deportes",
    nombre: "Archivar",
    descripcion: "Archivar o restaurar deportes y divisiones del club.",
    soloClub: true,
  },
  {
    codigo: "personas.ver",
    modulo: "personas",
    nombre: "Ver",
    descripcion: "Ver personas y su ficha.",
    soloClub: false,
  },
  {
    codigo: "personas.crear_editar",
    modulo: "personas",
    nombre: "Crear/editar",
    descripcion: "Dar de alta y editar datos de personas.",
    soloClub: true,
  },
  {
    codigo: "personas.gestionar_membresia",
    modulo: "personas",
    nombre: "Gestionar membresía",
    descripcion: "Permiso legado de membresía; ya no se usa en la ficha.",
    soloClub: true,
  },
  {
    codigo: "divisiones_anio.ver",
    modulo: "divisiones_anio",
    nombre: "Ver",
    descripcion: "Ver divisiones-año, planteles y conflictos.",
    soloClub: false,
  },
  {
    codigo: "divisiones_anio.gestionar_jugadores",
    modulo: "divisiones_anio",
    nombre: "Gestionar jugadores y conflictos",
    descripcion: "Anotar, sacar y resolver conflictos de jugadores en el plantel.",
    soloClub: false,
  },
  {
    codigo: "divisiones_anio.gestionar_staff",
    modulo: "divisiones_anio",
    nombre: "Gestionar staff",
    descripcion: "Asignar y quitar staff de la división-año.",
    soloClub: false,
  },
  {
    codigo: "divisiones_anio.gestionar_posiciones_de_juego",
    modulo: "divisiones_anio",
    nombre: "Gestionar posiciones de juego",
    descripcion: "Sumar y quitar posiciones de juego de la Persona.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.ver",
    modulo: "entrenamientos",
    nombre: "Ver",
    descripcion: "Ver esquema semanal, sesiones y asistencia.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.gestionar_cronograma",
    modulo: "entrenamientos",
    nombre: "Gestionar cronograma y sesiones",
    descripcion: "Editar el esquema semanal y las sesiones de entrenamiento.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.tomar_asistencia",
    modulo: "entrenamientos",
    nombre: "Tomar asistencia",
    descripcion: "Registrar la asistencia de los jugadores en una sesión.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.ver_contenidos",
    modulo: "entrenamientos",
    nombre: "Ver contenidos",
    descripcion: "Ver la base de contenidos del club.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.gestionar_contenidos",
    modulo: "entrenamientos",
    nombre: "Gestionar contenidos",
    descripcion: "Cargar contenidos y crear tags de la base del club.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.ver_plan",
    modulo: "entrenamientos",
    nombre: "Ver plan del día",
    descripcion: "Ver el plan de entrenamiento del día de las divisiones-año.",
    soloClub: false,
  },
  {
    codigo: "entrenamientos.gestionar_plan",
    modulo: "entrenamientos",
    nombre: "Gestionar plan del día",
    descripcion: "Armar y editar el plan de entrenamiento del día.",
    soloClub: false,
  },
  {
    codigo: "lesiones.ver",
    modulo: "lesiones",
    nombre: "Ver",
    descripcion: "Ver el historial de lesiones, el diagnóstico y la evolución.",
    soloClub: false,
  },
  {
    codigo: "lesiones.gestionar",
    modulo: "lesiones",
    nombre: "Gestionar",
    descripcion: "Crear lesiones, agregar evolución o notas, cambiar el estado y dar el alta.",
    soloClub: false,
  },
  {
    codigo: "torneos.ver",
    modulo: "torneos",
    nombre: "Ver",
    descripcion: "Ver los torneos propios del club.",
    soloClub: true,
  },
  {
    codigo: "torneos.gestionar",
    modulo: "torneos",
    nombre: "Gestionar",
    descripcion: "Crear, editar y borrar los torneos propios del club.",
    soloClub: true,
  },
  {
    codigo: "torneos.elegir_jugadores",
    modulo: "torneos",
    nombre: "Elegir jugadores",
    descripcion: "Elegir los jugadores de un partido de la división-año.",
    soloClub: false,
  },
  {
    codigo: "roles.ver",
    modulo: "roles",
    nombre: "Ver",
    descripcion: "Ver roles asignados y accesos del club.",
    soloClub: true,
  },
  {
    codigo: "roles.asignar_revocar",
    modulo: "roles",
    nombre: "Asignar/revocar roles",
    descripcion: "Asignar y revocar roles a personas del club.",
    soloClub: true,
  },
  {
    codigo: "roles.habilitar_acceso",
    modulo: "roles",
    nombre: "Habilitar/revocar acceso por email",
    descripcion: "Habilitar o revocar el acceso a la app por email.",
    soloClub: true,
  },
] as const;

const POR_CODIGO = new Map(CATALOGO_PERMISOS.map((p) => [p.codigo, p]));

export function codigoPerteneceAlCatalogo(codigo: string): boolean {
  return POR_CODIGO.has(codigo);
}

export function permisoPorCodigo(codigo: string): Permiso | undefined {
  return POR_CODIGO.get(codigo);
}

export function permisoEsSoloClub(codigo: string): boolean {
  return POR_CODIGO.get(codigo)?.soloClub === true;
}

export function permisosDelModulo(modulo: ClaveModuloPermiso): readonly Permiso[] {
  return CATALOGO_PERMISOS.filter((p) => p.modulo === modulo);
}

/** Todos los códigos del catálogo (p. ej. el Super Admin fijo). */
export function todosLosCodigosDePermiso(): string[] {
  return CATALOGO_PERMISOS.map((p) => p.codigo);
}

/** Códigos válidos para un rol de alcance `division_anio`. */
export function codigosPermitidosEnDivisionAnio(): string[] {
  return CATALOGO_PERMISOS.filter((p) => !p.soloClub).map((p) => p.codigo);
}
