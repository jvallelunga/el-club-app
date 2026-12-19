import {
  acentoVisible,
  derivarPaleta,
  type PaletaDerivada,
} from "@/dominio/paleta";
import type { ModoAparienciaMock, PaletaMock } from "@/dominio/mocks-redeseno";
import { paletaProducto } from "@/ui/fundamentos/tema";

const FONDO = { claro: "#ffffff", oscuro: "#000000" } as const;

export const COLORES_PALETA_MOCK = {
  "club-oscuro": {
    principalClaro: "#1f4b3a",
    principalOscuro: "#7dcea0",
    secundarioClaro: "#c4a035",
    secundarioOscuro: "#e0c36a",
  },
  "club-claro": {
    principalClaro: "#1a6f8a",
    principalOscuro: "#9adcf6",
    secundarioClaro: "#737373",
    secundarioOscuro: "#a3a3a3",
  },
} as const;

export function paletaDesdeColores(
  principal: string,
  secundario: string,
  modo: ModoAparienciaMock,
): PaletaDerivada {
  const cruda = derivarPaleta(principal, secundario);
  return { ...cruda, marca: acentoVisible(cruda.marca, FONDO[modo]) };
}

/**
 * Paletas de ejemplo. El principal crudo puede no leerse en un modo;
 * el mock muestra el acento ya ajustado a ese fondo, y en Club y estética
 * se ven colores distintos para claro y para oscuro.
 */
export function paletaDelMock(
  clave: PaletaMock,
  modo: ModoAparienciaMock = "claro",
): PaletaDerivada {
  if (clave === "producto") {
    const marca = acentoVisible(paletaProducto.marca, FONDO[modo]);
    return { ...paletaProducto, marca };
  }

  const colores = COLORES_PALETA_MOCK[clave];
  return paletaDesdeColores(
    modo === "oscuro" ? colores.principalOscuro : colores.principalClaro,
    modo === "oscuro" ? colores.secundarioOscuro : colores.secundarioClaro,
    modo,
  );
}

export const ETIQUETA_PALETA: Record<PaletaMock, string> = {
  producto: "Producto · naranja",
  "club-oscuro": "Club · principal oscuro",
  "club-claro": "Club · principal claro",
};
