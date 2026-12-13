import "server-only";

import { redirect } from "next/navigation";
import { puedeAdministrarClub, type SesionApp } from "@/dominio/permisos";
import { tienePermiso } from "@/dominio/permisos-efectivos";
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

/**
 * Exige un permiso del catálogo en el club (y opcionalmente en una división-año).
 * Sin permiso: pantalla de acceso restringido del club.
 */
export async function permisoDelClubRequerido(params: {
  clubId: string;
  slug: string;
  codigo: string;
  divisionAnioId?: string | null;
  seccion: string;
  siguiente?: string;
}): Promise<SesionApp> {
  const sesion = await sesionRequerida(params.siguiente);
  const efectivos = await permisosDelClubDelPedido(params.clubId);
  if (!tienePermiso(efectivos, params.codigo, params.divisionAnioId)) {
    const q = new URLSearchParams({ seccion: params.seccion });
    redirect(`/c/${params.slug}/acceso-restringido?${q.toString()}`);
  }
  return sesion;
}
