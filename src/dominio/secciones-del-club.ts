/**
 * Arquitectura del panel del club (#243): las seis secciones del menú y las
 * pestañas de Entrenamiento y de Club, según los permisos efectivos.
 */

import { todosLosCodigosDePermiso } from "./catalogo-permisos";
import { puedeAdministrarClub, type SesionApp } from "./permisos";
import {
  permisoEsClubWide,
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "./permisos-efectivos";

export type SeccionNavClub =
  | "inicio"
  | "deportes-club"
  | "entrenamiento"
  | "torneos"
  | "personas"
  | "club";

/** Una sección visible del menú. Con pestañas, `href` es la primera que permiten los permisos. */
export type SeccionDelMenu = { clave: SeccionNavClub; href?: string };

export type PestanaDeSeccion<Clave extends string = string> = {
  clave: Clave;
  etiqueta: string;
  href: string;
};

export type ClavePestanaEntrenamiento = "planes" | "rutinas" | "contenidos";
export type ClavePestanaClub = "general" | "sedes" | "accesos";

/** Cualquiera de estos, a nivel club, abre la lista completa de Personas. */
export const PERMISOS_LISTA_DE_PERSONAS = [
  "personas.ver",
  "personas.crear_editar",
  "roles.asignar_revocar",
] as const;

export function veTodasLasPersonas(efectivos: PermisosEfectivos): boolean {
  return PERMISOS_LISTA_DE_PERSONAS.some((codigo) => permisoEsClubWide(efectivos, codigo));
}

/**
 * True si crea y edita los roles del club: su Admin o el Super Admin. Cuando el
 * Super Admin simula, vale lo simulado: solo un Admin tiene todo el catálogo.
 */
export function administraRolesDelClub(params: {
  sesion: SesionApp;
  clubId: string;
  efectivos: PermisosEfectivos;
  simulando: boolean;
}): boolean {
  if (!puedeAdministrarClub(params.sesion, params.clubId)) return false;
  if (!params.simulando) return true;
  return todosLosCodigosDePermiso().every((codigo) =>
    permisoEsClubWide(params.efectivos, codigo),
  );
}

export function pestanasDeEntrenamiento(
  slug: string,
  efectivos: PermisosEfectivos,
): PestanaDeSeccion<ClavePestanaEntrenamiento>[] {
  const base = `/c/${slug}/entrenamiento`;
  const pestanas: PestanaDeSeccion<ClavePestanaEntrenamiento>[] = [];
  if (tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver_plan")) {
    pestanas.push(
      { clave: "planes", etiqueta: "Planes", href: `${base}/planes` },
      { clave: "rutinas", etiqueta: "Rutinas", href: `${base}/rutinas` },
    );
  }
  if (tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver_contenidos")) {
    pestanas.push({ clave: "contenidos", etiqueta: "Contenidos", href: `${base}/contenidos` });
  }
  return pestanas;
}

export function pestanasDelClub(
  slug: string,
  efectivos: PermisosEfectivos,
  administraRoles: boolean,
): PestanaDeSeccion<ClavePestanaClub>[] {
  const base = `/c/${slug}/club`;
  const pestanas: PestanaDeSeccion<ClavePestanaClub>[] = [];
  if (permisoEsClubWide(efectivos, "club.ver") || permisoEsClubWide(efectivos, "club.editar")) {
    pestanas.push(
      { clave: "general", etiqueta: "General", href: `${base}/general` },
      { clave: "sedes", etiqueta: "Sedes", href: `${base}/sedes` },
    );
  }
  if (permisoEsClubWide(efectivos, "roles.ver") || administraRoles) {
    pestanas.push({ clave: "accesos", etiqueta: "Accesos", href: `${base}/accesos` });
  }
  return pestanas;
}

/** Secciones del menú del club, en su orden. Inicio está siempre. */
export function seccionesNavDelClub(
  slug: string,
  efectivos: PermisosEfectivos,
  administraRoles: boolean,
): SeccionDelMenu[] {
  const secciones: SeccionDelMenu[] = [{ clave: "inicio" }];
  if (
    tienePermisoEnAlgunAlcance(efectivos, "deportes.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "divisiones_anio.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "entrenamientos.ver")
  ) {
    secciones.push({ clave: "deportes-club" });
  }
  const [entrenamiento] = pestanasDeEntrenamiento(slug, efectivos);
  if (entrenamiento) secciones.push({ clave: "entrenamiento", href: entrenamiento.href });
  if (
    permisoEsClubWide(efectivos, "torneos.ver") ||
    tienePermisoEnAlgunAlcance(efectivos, "torneos.elegir_jugadores")
  ) {
    secciones.push({ clave: "torneos" });
  }
  if (veTodasLasPersonas(efectivos) || tienePermisoEnAlgunAlcance(efectivos, "lesiones.ver")) {
    secciones.push({ clave: "personas" });
  }
  const [club] = pestanasDelClub(slug, efectivos, administraRoles);
  if (club) secciones.push({ clave: "club", href: club.href });
  return secciones;
}
