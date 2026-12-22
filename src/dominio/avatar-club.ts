/** Avatar de club (#236): uno solo en toda la app. */

import { normalizarHex, textoConContrasteAA } from "./paleta";
import { inicialesDesdeNombre } from "./slug";

/** Lo que hace falta de un club para mostrar su avatar. */
export type ClubConAvatar = {
  nombre: string;
  escudo: string | null;
  colorPrincipal: string | null;
  color2: string | null;
};

export type AvatarClub = {
  /** Vacías mientras el club no tiene nombre: queda solo el fondo. */
  iniciales: string;
  /** null si el club no tiene colores: va el fondo neutro. */
  colores: { fondo: string; franja: string; texto: "#ffffff" | "#000000" } | null;
};

/** Lo que se ve cuando no hay escudo. La franja es el cuarto inferior. */
export function avatarDeClub(
  club: Pick<ClubConAvatar, "nombre" | "colorPrincipal" | "color2">,
): AvatarClub {
  const secundario = normalizarHex(club.color2 ?? "");
  const fondo = normalizarHex(club.colorPrincipal ?? "") ?? secundario;
  return {
    iniciales: inicialesDesdeNombre(club.nombre),
    colores: fondo
      ? { fondo, franja: secundario ?? fondo, texto: textoConContrasteAA(fondo) }
      : null,
  };
}
