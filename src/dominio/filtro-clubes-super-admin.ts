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

export function esFiltroClubesSuperAdmin(
  valor: string,
): valor is FiltroClubesSuperAdmin {
  return (FILTROS_CLUBES_SUPER_ADMIN as readonly string[]).includes(valor);
}

/** Qué grupos muestra cada opción del filtro. */
export function gruposDelFiltroClubes(filtro: FiltroClubesSuperAdmin): {
  afiliados: boolean;
  noAfiliados: boolean;
  propuestos: boolean;
} {
  return {
    afiliados: filtro === "todos" || filtro === "afiliados",
    noAfiliados: filtro === "todos" || filtro === "no-afiliados",
    propuestos: filtro === "todos" || filtro === "propuestos",
  };
}
