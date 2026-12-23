import "server-only";

import { redirect } from "next/navigation";
import { puedeAdministrarClub, type SesionApp } from "@/dominio/permisos";
import {
  tieneAccesoAlClub,
  tienePermiso,
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import { permisosDelClubDelPedido } from "./permisos-efectivos";
import { sesionDelPedido } from "./sesion";

export async function sesionRequerida(siguiente?: string): Promise<SesionApp> {
  const sesion = await sesionDelPedido();
  if (!sesion) {
    const dest = siguiente
      ? `/ingreso?siguiente=${encodeURIComponent(siguiente)}`
      : "/ingreso";
    redirect(dest);
  }
  return sesion;
}

export async function superAdminRequerido(siguiente?: string): Promise<SesionApp> {
  const sesion = await sesionRequerida(siguiente);
  if (!sesion.esSuperAdmin) {
    redirect("/sin-acceso");
  }
  return sesion;
}

export async function adminDelClubRequerido(
  clubId: string,
  siguiente?: string,
): Promise<SesionApp> {
  const sesion = await sesionRequerida(siguiente);
  if (!puedeAdministrarClub(sesion, clubId)) {
    redirect("/sin-acceso");
  }
  return sesion;
}

/** Para las páginas cuyo acceso no se resuelve con un solo permiso. */
export function irAAccesoRestringido(slug: string, seccion: string): never {
  const q = new URLSearchParams({ seccion });
  redirect(`/c/${slug}/acceso-restringido?${q.toString()}`);
}

function cumplePermiso(
  efectivos: PermisosEfectivos,
  params: {
    codigo?: string;
    codigos?: readonly string[];
    divisionAnioId?: string | null;
    enAlgunAlcance?: boolean;
  },
): boolean {
  const lista =
    params.codigos && params.codigos.length > 0
      ? params.codigos
      : params.codigo
        ? [params.codigo]
        : [];
  for (const codigo of lista) {
    const ok = params.enAlgunAlcance
      ? tienePermisoEnAlgunAlcance(efectivos, codigo)
      : tienePermiso(efectivos, codigo, params.divisionAnioId);
    if (ok) return true;
  }
  return false;
}

/**
 * Exige un permiso del catálogo en el club (y opcionalmente en una división-año).
 * Sin permiso: pantalla de acceso restringido del club.
 * Con `enAlgunAlcance`, alcanza con tenerlo en cualquier división-año.
 * Con `codigos`, alcanza con cualquiera de la lista.
 */
export async function permisoDelClubRequerido(params: {
  clubId: string;
  slug: string;
  codigo?: string;
  codigos?: readonly string[];
  divisionAnioId?: string | null;
  enAlgunAlcance?: boolean;
  seccion: string;
  siguiente?: string;
}): Promise<{ sesion: SesionApp; efectivos: PermisosEfectivos }> {
  const sesion = await sesionRequerida(params.siguiente);
  const efectivos = await permisosDelClubDelPedido(params.clubId);
  if (!cumplePermiso(efectivos, params)) {
    irAAccesoRestringido(params.slug, params.seccion);
  }
  return { sesion, efectivos };
}

/** Exige al menos un permiso efectivo en el club (inicio del panel). */
export async function accesoAlClubRequerido(params: {
  clubId: string;
  slug: string;
  seccion?: string;
  siguiente?: string;
}): Promise<{ sesion: SesionApp; efectivos: PermisosEfectivos }> {
  const sesion = await sesionRequerida(params.siguiente);
  const efectivos = await permisosDelClubDelPedido(params.clubId);
  if (!tieneAccesoAlClub(efectivos)) {
    irAAccesoRestringido(params.slug, params.seccion ?? "el panel del club");
  }
  return { sesion, efectivos };
}
