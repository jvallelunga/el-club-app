import type { ClubConAvatar } from "./avatar-club";
import { rutaFallbackClub, type SuperficieApp } from "./host";

export type RolClub = "admin";

export type RolEnClub = "admin" | "acceso";

export type MembresiaClub = {
  clubId: string;
  slug: string;
  nombre: string;
  rol: RolEnClub;
};

export type SesionApp = {
  usuarioId: string;
  email: string;
  nombre: string;
  /** Foto https de la cuenta, si el ingreso la trajo. */
  fotoUrl?: string | null;
  esSuperAdmin: boolean;
  membresias: MembresiaClub[];
};

export type { PermisosEfectivos } from "./permisos-efectivos";
export {
  errorSiNoTienePermiso,
  mensajeAccesoRestringido,
  tienePermiso,
} from "./permisos-efectivos";

/** Un club al que se puede ir con el selector de panel. */
export type ClubDelSelector = ClubConAvatar & { slug: string };

/**
 * Los paneles a los que puede ir quien está en sesión: el Panel del Super
 * Admin (si lo es) y el Panel de cada club de la lista.
 */
export type PanelesSesion = {
  esSuperAdmin: boolean;
  clubes: ClubDelSelector[];
};

export function puedeAdministrarClub(
  sesion: SesionApp,
  clubId: string,
): boolean {
  if (sesion.esSuperAdmin) return true;
  return sesion.membresias.some(
    (membresia) => membresia.clubId === clubId && membresia.rol === "admin",
  );
}

export function clubesAdministrables(sesion: SesionApp): MembresiaClub[] {
  if (sesion.esSuperAdmin) return sesion.membresias;
  return sesion.membresias.filter((membresia) => membresia.rol === "admin");
}

export function siguienteSeguro(valor?: string | null): string | null {
  if (!valor) return null;
  if (!valor.startsWith("/")) return null;
  if (valor.startsWith("//") || valor.startsWith("/\\")) return null;
  if (valor.includes("://")) return null;
  if (valor.startsWith("/ingreso") || valor.startsWith("/auth/")) return null;
  return valor;
}

export function tieneAccesoApp(params: {
  esSuperAdmin: boolean;
  clubes: { slug: string }[];
}): boolean {
  return params.esSuperAdmin || params.clubes.length > 0;
}

export function destinoTrasIngreso(params: {
  esSuperAdmin: boolean;
  clubes: { slug: string }[];
  siguiente?: string | null;
}): string {
  // Sin invitación (ni Super Admin ni Admin) no se entra a ningún destino.
  if (!tieneAccesoApp(params)) return "/sin-acceso";
  const siguiente = siguienteSeguro(params.siguiente);
  if (siguiente) return siguiente;
  if (params.esSuperAdmin) return "/super-admin";
  if (params.clubes.length === 1) {
    const slug = params.clubes[0]?.slug;
    if (slug) return `/c/${slug}`;
  }
  if (params.clubes.length > 1) return "/elegir-club";
  return "/sin-acceso";
}

export function rutaClub(slug: string, superficie: SuperficieApp = "admin"): string {
  return rutaFallbackClub(slug, superficie);
}

/** Mensaje si no puede editar los datos de ese club, o null si está habilitado. */
export function errorSiNoPuedeEditarClub(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para editar los datos de este club.";
  }
  return null;
}

/** Solo el Super Admin puede cambiar identificador o dominio (rutas de acceso). */
export function puedeEditarRutasDelClub(sesion: SesionApp): boolean {
  return sesion.esSuperAdmin;
}

/** Mensaje si no puede gestionar Admins de ese club, o null si está habilitado. */
export function errorSiNoPuedeAdministrarAdmins(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para administrar los Admins de este club.";
  }
  return null;
}

/** El aviso cuando un Admin intenta quitarse a sí mismo (también lo da la base). */
export const MENSAJE_NO_QUITARSE = "No te podés quitar a vos mismo.";

/**
 * Mensaje si no se puede quitar a ese Admin, o null si se puede. Un Admin
 * puede quitar a los otros Admins del club pero no a sí mismo; el Super
 * Admin puede quitar a cualquiera.
 */
export function errorAlQuitarAdmin(params: {
  actorUsuarioId: string;
  objetivoUsuarioId: string;
  esSuperAdmin: boolean;
}): string | null {
  if (params.esSuperAdmin) return null;
  if (params.actorUsuarioId === params.objetivoUsuarioId) {
    return MENSAJE_NO_QUITARSE;
  }
  return null;
}

/** Mensaje si no puede eliminar o restaurar un club: solo el Super Admin. */
export function errorSiNoPuedeEliminarClub(sesion: SesionApp | null): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return "Solo el Super Admin puede eliminar o restaurar un club.";
  return null;
}

/** Mensaje si no puede administrar sedes o instalaciones de ese club. */
export function errorSiNoPuedeAdministrarSedes(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para administrar las sedes de este club.";
  }
  return null;
}

/** Mensaje si no puede editar el predio de una sede: solo el Super Admin. */
export function errorSiNoPuedeEditarPredio(sesion: SesionApp | null): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return "Solo el Super Admin puede editar el predio.";
  return null;
}

/** Mensaje si no puede armar los elementos personalizados de un club: solo el Super Admin. */
export function errorSiNoPuedeEditarElementosPersonalizados(sesion: SesionApp | null): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return "Solo el Super Admin puede armar elementos personalizados.";
  return null;
}

/** Mensaje si no puede administrar el catálogo de deportes: solo el Super Admin. */
export function errorSiNoPuedeAdministrarDeportes(sesion: SesionApp | null): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return "Solo el Super Admin puede administrar el catálogo de deportes.";
  return null;
}

/** Mensaje si no puede administrar roles y permisos: solo el Super Admin. */
export function errorSiNoPuedeAdministrarRoles(sesion: SesionApp | null): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) {
    return "Solo el Super Admin puede administrar los roles y permisos.";
  }
  return null;
}

/**
 * Los roles de un club los crean y los cambian su Admin y el Super Admin.
 * Quien solo tiene acceso (aunque gestione asignaciones) no los crea ni los cambia.
 */
export function errorSiNoPuedeAdministrarRolesDelClub(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "Solo el Admin del club y el Super Admin pueden crear o cambiar los roles de este club.";
  }
  return null;
}

/** Mensaje si no puede asignar roles o accesos de un club: su Admin o Super Admin. */
export function errorSiNoPuedeAsignarRoles(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para gestionar roles y accesos de este club.";
  }
  return null;
}

/** Mensaje si no puede cargar o borrar socios de ese club: su Admin o el Super Admin. */
export function errorSiNoPuedeAdministrarSocios(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para cargar personas de este club.";
  }
  return null;
}

/** Mensaje si no puede elegir los deportes de ese club: su Admin o el Super Admin. */
export function errorSiNoPuedeElegirDeportesDelClub(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para elegir los deportes de este club.";
  }
  return null;
}

/** Mensaje si no puede administrar los jugadores de ese club: su Admin o el Super Admin. */
export function errorSiNoPuedeAdministrarJugadores(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para administrar los jugadores de este club.";
  }
  return null;
}

/** Mensaje si no puede gestionar divisiones de ese club: su Admin o el Super Admin. */
export function errorSiNoPuedeAdministrarDivisiones(
  sesion: SesionApp | null,
  clubId: string,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!puedeAdministrarClub(sesion, clubId)) {
    return "No tenés permiso para administrar las divisiones de este club.";
  }
  return null;
}
