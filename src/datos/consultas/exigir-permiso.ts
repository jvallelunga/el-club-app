import "server-only";

import {
  errorSiNoTienePermiso,
  MENSAJE_SIN_PERMISO,
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import { cargarSesion } from "./sesion";
import { cargarPermisosEfectivosDelClub } from "./permisos-efectivos";

/**
 * Carga la sesión y los permisos efectivos del club; mensaje limpio si falta el permiso.
 * Con `enAlgunAlcance`, alcanza con tenerlo en cualquier división-año.
 */
export async function errorSiFaltaPermiso(params: {
  clubId: string;
  codigo: string;
  divisionAnioId?: string | null;
  enAlgunAlcance?: boolean;
}): Promise<{ error: string | null; efectivos: PermisosEfectivos | null }> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { error: "Tenés que ingresar de nuevo.", efectivos: null };
  }
  const efectivos = await cargarPermisosEfectivosDelClub(sesion, params.clubId);
  if (params.enAlgunAlcance) {
    return {
      error: tienePermisoEnAlgunAlcance(efectivos, params.codigo)
        ? null
        : MENSAJE_SIN_PERMISO,
      efectivos,
    };
  }
  return {
    error: errorSiNoTienePermiso(
      efectivos,
      params.codigo,
      params.divisionAnioId,
    ),
    efectivos,
  };
}
