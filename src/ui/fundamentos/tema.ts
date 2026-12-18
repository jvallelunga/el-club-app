import type { CSSProperties } from "react";
import {
  colorEnlace,
  colorHover,
  colorPressed,
  derivarPaleta,
  textoConContrasteAA,
  type PaletaDerivada,
} from "@/dominio/paleta";

/** Naranja del logo de El Club App. Solo en superficies de producto. */
export const COLOR_PRODUCTO = "#FF8C42";

export const paletaProducto: PaletaDerivada = derivarPaleta(COLOR_PRODUCTO);

/**
 * Variables CSS del acento a partir de la paleta.
 * El fondo y el texto los define el modo claro u oscuro en `globals.css`.
 * En producto se usa el naranja; dentro de un club, el color principal.
 */
export function variablesCssAcento(paleta: PaletaDerivada): CSSProperties {
  const frente = textoConContrasteAA(paleta.marca);
  return {
    "--primary": paleta.marca,
    "--primary-foreground": frente,
    "--primary-hover": paleta.hover || colorHover(paleta.marca),
    "--primary-active": paleta.pressed || colorPressed(paleta.marca),
    "--ring": paleta.marca,
    "--sidebar-primary": paleta.marca,
    "--sidebar-primary-foreground": frente,
    "--sidebar-ring": paleta.marca,
    "--secundario": paleta.secundario,
    "--enlace-claro": colorEnlace(paleta.marca, "#ffffff"),
    "--enlace-oscuro": colorEnlace(paleta.marca, "#000000"),
  } as CSSProperties;
}
