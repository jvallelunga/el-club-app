/** Mocks del restyling (#171): pantallas, paletas de ejemplo y reglas de revisión. */

export const PANTALLAS_MOCK = [
  { id: "portada", etiqueta: "Portada" },
  { id: "ingreso", etiqueta: "Ingreso" },
  { id: "inicio", etiqueta: "Inicio del club" },
  { id: "personas", etiqueta: "Personas" },
  { id: "ficha", etiqueta: "Ficha" },
  { id: "division", etiqueta: "División-año" },
  { id: "asistencia", etiqueta: "Asistencia" },
  { id: "club", etiqueta: "Club y estética" },
] as const;

export type PantallaMock = (typeof PANTALLAS_MOCK)[number]["id"];

export const PALETAS_MOCK = ["producto", "club-oscuro", "club-claro"] as const;
export type PaletaMock = (typeof PALETAS_MOCK)[number];

export const VISTAS_MOCK = ["escritorio", "mobile"] as const;
export type VistaMock = (typeof VISTAS_MOCK)[number];

export const MODOS_APARIENCIA_MOCK = ["claro", "oscuro"] as const;
export type ModoAparienciaMock = (typeof MODOS_APARIENCIA_MOCK)[number];

export const MODOS_CLUB_MOCK = [
  "libre",
  "fijo-claro",
  "fijo-oscuro",
  "fijo-sistema",
] as const;
export type ModoClubMock = (typeof MODOS_CLUB_MOCK)[number];

export type ParametrosMock = {
  pantalla: PantallaMock;
  paleta: PaletaMock;
  vista: VistaMock;
  modoClub: ModoClubMock;
};

/** Club de ejemplo de los mocks. No es un club real. */
export const CLUB_EJEMPLO = {
  nombre: "Club Atlético Ejemplo",
  slug: "club-atletico-ejemplo",
  iniciales: "CAE",
} as const;

const PANTALLAS = new Set<string>(PANTALLAS_MOCK.map((p) => p.id));
const PALETAS = new Set<string>(PALETAS_MOCK);
const VISTAS = new Set<string>(VISTAS_MOCK);
const MODOS = new Set<string>(MODOS_CLUB_MOCK);

function unoDe<T extends string>(
  valor: string | string[] | undefined,
  validos: Set<string>,
  fallback: T,
): T {
  const crudo = Array.isArray(valor) ? valor[0] : valor;
  if (crudo && validos.has(crudo)) return crudo as T;
  return fallback;
}

export function parametrosMockDesdeQuery(query: {
  pantalla?: string | string[];
  paleta?: string | string[];
  vista?: string | string[];
  modoClub?: string | string[];
}): ParametrosMock {
  return {
    pantalla: unoDe(query.pantalla, PANTALLAS, "portada"),
    paleta: unoDe(query.paleta, PALETAS, "producto"),
    vista: unoDe(query.vista, VISTAS, "escritorio"),
    modoClub: unoDe(query.modoClub, MODOS, "libre"),
  };
}

export function esPantallaProducto(pantalla: PantallaMock): boolean {
  return pantalla === "portada" || pantalla === "ingreso";
}

/** Portada e ingreso usan el naranja. El club usa su color principal. */
export function paletaDePantalla(
  pantalla: PantallaMock,
  paletaPedida: PaletaMock,
): PaletaMock {
  if (esPantallaProducto(pantalla)) return "producto";
  if (paletaPedida === "producto") return "club-oscuro";
  return paletaPedida;
}

export function selectorTemaVisible(modoClub: ModoClubMock): boolean {
  return modoClub === "libre";
}

export function vistaMobileRequerida(pantalla: PantallaMock): boolean {
  return pantalla === "portada" || pantalla === "inicio" || pantalla === "asistencia";
}

export function hrefMock(params: Partial<ParametrosMock> & { pantalla: PantallaMock }): string {
  const query = new URLSearchParams();
  query.set("pantalla", params.pantalla);
  if (params.paleta) query.set("paleta", params.paleta);
  if (params.vista) query.set("vista", params.vista);
  if (params.modoClub) query.set("modoClub", params.modoClub);
  return `/mocks/redeseno?${query.toString()}`;
}
