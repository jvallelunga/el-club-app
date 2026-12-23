/**
 * Tipos de elemento de referencia (#46): lo que se ubica en el predio sin ser
 * una instalación. Viven en código, como los tipos de instalación (ADR 0001):
 * cada uno tiene su forma 3D y sus medidas, con su valor por defecto. No hay
 * escala libre: el tamaño sale solo de estas medidas.
 *
 * Agregar o quitar un tipo también pide una migración: la base solo acepta
 * estas claves en `elemento_predio.tipo_referencia`. Caminos y vallas se
 * dibujan punto a punto y van aparte, en TIPOS_LINEA (#47).
 */

import type { MedidaInstalacion } from "./tipos-instalacion";

/** Las medidas se describen igual que las de una instalación, en metros. */
export type MedidaReferencia = MedidaInstalacion;

export type TipoReferencia = {
  clave: string;
  nombre: string;
  /** Redonda (árbol, piedra, farol) o rectangular, para la huella en el mapa. */
  planta: "redonda" | "rectangular";
  /** Si tiene un frente que hay que orientar (gradas, tribuna y torre de luces). */
  conFrente: boolean;
  medidas: readonly MedidaReferencia[];
};

const medida = (clave: string, etiqueta: string, porDefecto: number): MedidaReferencia => ({
  clave,
  etiqueta,
  porDefecto,
});

/** En el orden en que se ofrecen en el editor. */
export const TIPOS_REFERENCIA = [
  {
    clave: "arbol",
    nombre: "Árbol",
    planta: "redonda",
    conFrente: false,
    medidas: [medida("alto", "Altura", 10), medida("copa", "Diámetro de copa", 7)],
  },
  {
    clave: "piedra",
    nombre: "Piedra",
    planta: "redonda",
    conFrente: false,
    medidas: [medida("diametro", "Diámetro", 1.5), medida("alto", "Alto", 1)],
  },
  {
    clave: "bebedero",
    nombre: "Bebedero",
    planta: "rectangular",
    conFrente: false,
    medidas: [medida("largo", "Largo", 1), medida("ancho", "Ancho", 0.5), medida("alto", "Alto", 1)],
  },
  {
    // Escalones descubiertos. La cantidad de escalones sale del alto.
    clave: "gradas",
    nombre: "Gradas",
    planta: "rectangular",
    conFrente: true,
    medidas: [medida("largo", "Largo", 20), medida("ancho", "Ancho (fondo)", 4), medida("alto", "Alto", 2)],
  },
  {
    // Gradas con techo: las mismas medidas.
    clave: "tribuna",
    nombre: "Tribuna",
    planta: "rectangular",
    conFrente: true,
    medidas: [medida("largo", "Largo", 30), medida("ancho", "Ancho (fondo)", 6), medida("alto", "Alto", 3)],
  },
  // Las luminarias: de noche dan luz (luzDeReferencia, en piezas-3d.ts).
  {
    // La de una cancha: ilumina hacia su frente.
    clave: "torre_luces",
    nombre: "Torre de luces",
    planta: "rectangular",
    conFrente: true,
    medidas: [medida("largo", "Largo del cabezal", 3), medida("ancho", "Ancho (fondo)", 1), medida("alto", "Alto", 18)],
  },
  {
    // La de un camino o una entrada: ilumina alrededor.
    clave: "farol",
    nombre: "Farol",
    planta: "redonda",
    conFrente: false,
    medidas: [medida("diametro", "Diámetro", 0.6), medida("alto", "Alto", 4.5)],
  },
] as const satisfies readonly TipoReferencia[];

export type ClaveTipoReferencia = (typeof TIPOS_REFERENCIA)[number]["clave"];

const TIPO_POR_CLAVE = new Map<string, TipoReferencia>(
  TIPOS_REFERENCIA.map((tipo) => [tipo.clave, tipo]),
);

export function esClaveTipoReferencia(valor: unknown): valor is ClaveTipoReferencia {
  return typeof valor === "string" && TIPO_POR_CLAVE.has(valor);
}

export function tipoReferencia(clave: ClaveTipoReferencia): TipoReferencia {
  return TIPO_POR_CLAVE.get(clave)!;
}

export function medidasPorDefectoDeReferencia(clave: ClaveTipoReferencia): Record<string, number> {
  return Object.fromEntries(tipoReferencia(clave).medidas.map((m) => [m.clave, m.porDefecto]));
}

// ---------------------------------------------------------------------------
// Caminos y vallas (#47): elementos de referencia que se dibujan punto a punto.
// En vez de posición y rotación guardan una lista de puntos; la medida da el
// ancho del camino o el alto de la valla.
// ---------------------------------------------------------------------------

export type TipoLinea = {
  clave: string;
  nombre: string;
  medidas: readonly MedidaReferencia[];
};

/** En el orden en que se ofrecen en el editor, después de los puntuales. */
export const TIPOS_LINEA = [
  { clave: "camino", nombre: "Camino", medidas: [medida("ancho", "Ancho", 4)] },
  { clave: "valla", nombre: "Valla", medidas: [medida("alto", "Alto", 1.5)] },
] as const satisfies readonly TipoLinea[];

export type ClaveTipoLinea = (typeof TIPOS_LINEA)[number]["clave"];

const TIPO_LINEA_POR_CLAVE = new Map<string, TipoLinea>(
  TIPOS_LINEA.map((tipo) => [tipo.clave, tipo]),
);

export function esClaveTipoLinea(valor: unknown): valor is ClaveTipoLinea {
  return typeof valor === "string" && TIPO_LINEA_POR_CLAVE.has(valor);
}

export function tipoLinea(clave: ClaveTipoLinea): TipoLinea {
  return TIPO_LINEA_POR_CLAVE.get(clave)!;
}

export function medidasPorDefectoDeLinea(clave: ClaveTipoLinea): Record<string, number> {
  return Object.fromEntries(tipoLinea(clave).medidas.map((m) => [m.clave, m.porDefecto]));
}

/** El largo y el ancho que ocupa en el piso (en la huella del mapa). */
export function plantaDeReferencia(
  clave: ClaveTipoReferencia,
  medidas: Record<string, number>,
): { largo: number; ancho: number } {
  switch (clave) {
    case "arbol":
      return { largo: medidas.copa, ancho: medidas.copa };
    case "piedra":
    case "farol":
      return { largo: medidas.diametro, ancho: medidas.diametro };
    default:
      return { largo: medidas.largo, ancho: medidas.ancho };
  }
}
