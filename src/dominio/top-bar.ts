import { ROLES_SEED } from "./roles";

/** Texto bajo el nombre de la pantalla en el Panel del Super Admin. */
export const SUBTITULO_SUPER_ADMIN = "Super Admin";

const NOMBRE_ADMIN_DE_CLUB =
  ROLES_SEED.find((rol) => rol.clave === "admin_club")?.nombre ?? "Admin de Club";

/**
 * Qué va debajo del nombre de la pantalla en el top bar.
 * En el Panel del Super Admin, siempre «Super Admin».
 * En el Panel del club, los roles de la persona en ese club.
 * Si está simulando, son los roles de la simulación.
 * El Admin del club aparece aunque su acceso venga de la membresía.
 * El Super Admin sin rol en el club sigue viendo «Super Admin».
 */
export function subtituloDelTopBar(input: {
  enPanelDelClub: boolean;
  esSuperAdmin: boolean;
  esAdminMiembro: boolean;
  nombresAsignados: readonly string[];
  /** Null cuando no hay simulación activa. */
  nombresSimulados: readonly string[] | null;
}): string {
  if (!input.enPanelDelClub) return SUBTITULO_SUPER_ADMIN;

  const fuente =
    input.nombresSimulados !== null
      ? input.nombresSimulados
      : [
          ...(input.esAdminMiembro ? [NOMBRE_ADMIN_DE_CLUB] : []),
          ...input.nombresAsignados,
        ];
  const roles = nombresUnicos(fuente);
  if (roles.length === 0 && input.esSuperAdmin) return SUBTITULO_SUPER_ADMIN;
  return roles.join(" · ");
}

function nombresUnicos(nombres: readonly string[]): string[] {
  const vistos = new Set<string>();
  const roles: string[] = [];
  for (const nombre of nombres) {
    const limpio = nombre.trim();
    if (!limpio || vistos.has(limpio)) continue;
    vistos.add(limpio);
    roles.push(limpio);
  }
  return roles;
}
