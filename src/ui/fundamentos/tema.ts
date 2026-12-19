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

function varsDePaleta(paleta: PaletaDerivada, sufijo: "claro" | "oscuro") {
  const frente = textoConContrasteAA(paleta.marca);
  return {
    [`--primary-${sufijo}`]: paleta.marca,
    [`--primary-foreground-${sufijo}`]: frente,
    [`--primary-hover-${sufijo}`]: paleta.hover || colorHover(paleta.marca),
    [`--primary-active-${sufijo}`]: paleta.pressed || colorPressed(paleta.marca),
    [`--ring-${sufijo}`]: paleta.marca,
    [`--sidebar-primary-${sufijo}`]: paleta.marca,
    [`--sidebar-primary-foreground-${sufijo}`]: frente,
    [`--sidebar-ring-${sufijo}`]: paleta.marca,
    [`--secundario-${sufijo}`]: paleta.secundario,
    [`--enlace-${sufijo}`]: colorEnlace(
      paleta.marca,
      sufijo === "oscuro" ? "#000000" : "#ffffff",
    ),
  };
}

/**
 * Variables CSS del acento a partir de la paleta.
 * El fondo y el texto los define el modo claro u oscuro en `globals.css`.
 * Si hay paleta oscura distinta, `globals.css` elige según el modo.
 */
export function variablesCssAcento(
  paleta: PaletaDerivada,
  paletaOscuro: PaletaDerivada = paleta,
): CSSProperties {
  return {
    ...varsDePaleta(paleta, "claro"),
    ...varsDePaleta(paletaOscuro, "oscuro"),
  } as CSSProperties;
}
