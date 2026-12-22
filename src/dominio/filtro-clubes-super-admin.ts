import type { ClubConAvatar } from "./avatar-club";
import type { EstadoClubNoAfiliado } from "./rival-externo";

/** Filtro del listado de clubes del Super Admin. */
export const FILTROS_CLUBES_SUPER_ADMIN = [
  "todos",
  "afiliados",
  "no-afiliados",
  "propuestos",
] as const;

export type FiltroClubesSuperAdmin = (typeof FILTROS_CLUBES_SUPER_ADMIN)[number];

export const ETIQUETA_FILTRO_CLUBES: Record<FiltroClubesSuperAdmin, string> = {
  todos: "Todos",
  afiliados: "Afiliados",
  "no-afiliados": "No afiliados",
  propuestos: "Propuestos",
};

export const VACIO_FILTRO_CLUBES: Record<FiltroClubesSuperAdmin, string> = {
  todos: "Todavía no hay clubes. Creá el primero para empezar.",
  afiliados: "Todavía no hay clubes afiliados.",
  "no-afiliados": "Todavía no hay clubes no afiliados.",
  propuestos: "No hay clubes propuestos.",
};

export function esFiltroClubesSuperAdmin(
  valor: string,
): valor is FiltroClubesSuperAdmin {
  return (FILTROS_CLUBES_SUPER_ADMIN as readonly string[]).includes(valor);
}

export type ClubAfiliadoEnLista = ClubConAvatar & {
  id: string;
  slug: string;
  /** «Sin Admins», «1 Admin», «3 Admins». */
  textoAdmins: string;
};

export type ClubDelListado<Afiliado, NoAfiliado> =
  | { tipo: "afiliado"; club: Afiliado }
  | { tipo: "no-afiliado"; club: NoAfiliado };

/** La lista única del Super Admin: todos los clubes juntos, por nombre. */
export function clubesDelListado<
  Afiliado extends { nombre: string },
  NoAfiliado extends { nombre: string; estado: EstadoClubNoAfiliado },
>(
  afiliados: Afiliado[],
  noAfiliados: NoAfiliado[],
  filtro: FiltroClubesSuperAdmin,
): ClubDelListado<Afiliado, NoAfiliado>[] {
  const deAfiliados = filtro === "todos" || filtro === "afiliados" ? afiliados : [];
  const deNoAfiliados = noAfiliados.filter(({ estado }) => {
    if (estado === "aprobado") return filtro === "todos" || filtro === "no-afiliados";
    if (estado === "propuesto") return filtro === "todos" || filtro === "propuestos";
    return false;
  });
  return [
    ...deAfiliados.map((club) => ({ tipo: "afiliado" as const, club })),
    ...deNoAfiliados.map((club) => ({ tipo: "no-afiliado" as const, club })),
  ].sort((a, b) => a.club.nombre.localeCompare(b.club.nombre, "es-AR", { sensitivity: "base" }));
}

export function filtroMuestraEliminados(filtro: FiltroClubesSuperAdmin): boolean {
  return filtro === "todos" || filtro === "afiliados";
}

export function contarClubes(
  afiliados: readonly unknown[],
  noAfiliados: readonly { estado: EstadoClubNoAfiliado }[],
): { afiliados: number; noAfiliados: number; propuestos: number } {
  return {
    afiliados: afiliados.length,
    noAfiliados: noAfiliados.filter(({ estado }) => estado === "aprobado").length,
    propuestos: noAfiliados.filter(({ estado }) => estado === "propuesto").length,
  };
}
