/** Estética del club: modo de color y paleta por modo (#173). */

import {
  acentoVisible,
  derivarPaleta,
  normalizarHex,
  type PaletaDerivada,
} from "./paleta";

export const MODOS_COLOR_CLUB = [
  "libre",
  "fijo-claro",
  "fijo-oscuro",
  "fijo-sistema",
] as const;

export type ModoColorClub = (typeof MODOS_COLOR_CLUB)[number];

export type ColoresClubPorModo = {
  colorPrincipal: string;
  color2: string | null;
  colorPrincipalOscuro: string | null;
  color2Oscuro: string | null;
};

export type ColoresClubGuardados = {
  color_principal: string;
  color_2: string | null;
  color_principal_oscuro: string | null;
  color_2_oscuro: string | null;
};

const FONDO = { claro: "#ffffff", oscuro: "#000000" } as const;

export function esModoColorClub(valor: string): valor is ModoColorClub {
  return (MODOS_COLOR_CLUB as readonly string[]).includes(valor);
}

export function modoColorClubOLibre(
  valor: string | null | undefined,
): ModoColorClub {
  return valor && esModoColorClub(valor) ? valor : "libre";
}

/** El selector Claro / Oscuro / Sistema solo aparece si el club deja elegir. */
export function selectorTemaDelClubVisible(modo: ModoColorClub): boolean {
  return modo === "libre";
}

/**
 * Tema forzado de next-themes. En modo libre no se fuerza nada:
 * cada persona usa su selector.
 */
export function temaForzadoDelClub(
  modo: ModoColorClub,
): "light" | "dark" | "system" | undefined {
  if (modo === "fijo-claro") return "light";
  if (modo === "fijo-oscuro") return "dark";
  if (modo === "fijo-sistema") return "system";
  return undefined;
}

export function coloresPorModoParaGuardar(valores: {
  mismosColores: boolean;
  principalClaro: string;
  secundarioClaro: string;
  principalOscuro: string;
  secundarioOscuro: string;
}): ColoresClubPorModo {
  const colorPrincipal = normalizarHex(valores.principalClaro) ?? "";
  const color2 = normalizarHex(valores.secundarioClaro);
  if (valores.mismosColores) {
    return {
      colorPrincipal,
      color2,
      colorPrincipalOscuro: null,
      color2Oscuro: null,
    };
  }
  return {
    colorPrincipal,
    color2,
    colorPrincipalOscuro: normalizarHex(valores.principalOscuro),
    color2Oscuro: normalizarHex(valores.secundarioOscuro),
  };
}

export function coloresEfectivosDelClub(
  club: ColoresClubGuardados,
  modo: "claro" | "oscuro",
): { principal: string; secundario: string | null } {
  if (modo === "oscuro") {
    return {
      principal: club.color_principal_oscuro ?? club.color_principal,
      secundario: club.color_2_oscuro ?? club.color_2,
    };
  }
  return {
    principal: club.color_principal,
    secundario: club.color_2,
  };
}

/** Paleta del club ajustada para leerse sobre el fondo del modo. */
export function paletaDelClubEnModo(
  club: ColoresClubGuardados,
  modo: "claro" | "oscuro",
): PaletaDerivada {
  const colores = coloresEfectivosDelClub(club, modo);
  const cruda = derivarPaleta(colores.principal, colores.secundario);
  const marca = acentoVisible(cruda.marca, FONDO[modo]);
  const visible = derivarPaleta(
    marca,
    cruda.secundarioExplicito ? cruda.secundario : null,
  );
  return visible;
}

export function paletasDelClub(club: ColoresClubGuardados): {
  claro: PaletaDerivada;
  oscuro: PaletaDerivada;
} {
  return {
    claro: paletaDelClubEnModo(club, "claro"),
    oscuro: paletaDelClubEnModo(club, "oscuro"),
  };
}
