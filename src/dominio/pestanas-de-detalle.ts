/**
 * Pestañas del detalle de una cosa (un club, un deporte, un torneo), #245. La
 * pestaña va en `?pestana=`, así se puede compartir y volver con «atrás»; la
 * primera es la que abre sin parámetro.
 */

import type { PestanaDeSeccion } from "./secciones-del-club";

type Pestana<Clave extends string> = { clave: Clave; etiqueta: string };

export const PESTANAS_DE_LA_FICHA_DEL_CLUB = [
  { clave: "general", etiqueta: "General" },
  { clave: "deportes", etiqueta: "Deportes" },
] as const;

export const PESTANAS_DEL_DEPORTE = [
  { clave: "general", etiqueta: "General" },
  { clave: "posiciones", etiqueta: "Posiciones" },
] as const;

export const PESTANAS_DEL_TORNEO = [
  { clave: "general", etiqueta: "General" },
  { clave: "puntuacion", etiqueta: "Puntuación y desempate" },
  { clave: "equipos", etiqueta: "Equipos participantes" },
  { clave: "partidos", etiqueta: "Partidos" },
] as const;

type PestanaDelTorneo = (typeof PESTANAS_DEL_TORNEO)[number]["clave"];

/** General y Puntuación son un mismo formulario: pasar de una a otra no pierde lo cargado. */
export function esDelFormularioDelTorneo(
  pestana: PestanaDelTorneo,
): pestana is "general" | "puntuacion" {
  return pestana === "general" || pestana === "puntuacion";
}

/** La pestaña que pide la URL, o la primera si no pide ninguna de estas. */
export function pestanaPedida<Clave extends string>(
  pestanas: readonly [Pestana<Clave>, ...Pestana<Clave>[]],
  valor: string | string[] | undefined,
): Clave {
  return (pestanas.find((pestana) => pestana.clave === valor) ?? pestanas[0]).clave;
}

export function pestanasConLink<Clave extends string>(
  pestanas: readonly Pestana<Clave>[],
  ruta: string,
): PestanaDeSeccion<Clave>[] {
  return pestanas.map(({ clave, etiqueta }, indice) => ({
    clave,
    etiqueta,
    href: indice === 0 ? ruta : `${ruta}?pestana=${clave}`,
  }));
}
