/**
 * División-año (#120): la instancia de una división en un año calendario.
 * Nace vacía al elegir el año. Los pasados son solo lectura; el en curso y
 * los futuros se pueden editar. Los candidatos salen de la condición efectiva
 * (deporte + club + división) evaluada en ese año, y no incluyen a quien ya
 * está en el plantel. La exclusión y el estado en conflicto quedan para
 * tickets posteriores.
 */

import {
  condicionEfectiva,
  cumpleCondicionEfectiva,
  edadEnElAnio,
  type Condicion,
  type Sexo,
} from "./condicion";
import { nombreCompleto, personaDelSocio, type SocioParaJugar } from "./jugadores";

export const ANIO_MINIMO = 1900;
export const ANIO_MAXIMO = 2100;

/** Años hacia atrás y hacia adelante que ofrece el selector, además del en curso. */
const ANIOS_ATRAS = 5;
const ANIOS_ADELANTE = 2;

/**
 * El año que se muestra. Sin un año válido en la URL, el en curso.
 * Un año fuera de 1900–2100 tampoco se acepta.
 */
export function anioPedido(valor: string | undefined, anioEnCurso: number): number {
  if (!valor || !/^\d{4}$/.test(valor)) return anioEnCurso;
  const anio = Number(valor);
  if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) return anioEnCurso;
  return anio;
}

/** Pasado = solo lectura. El año en curso y los futuros se pueden preparar. */
export function anioSoloLectura(anio: number, anioEnCurso: number): boolean {
  return anio < anioEnCurso;
}

/**
 * Años del selector: una ventana alrededor del en curso. Si el elegido cae
 * afuera (un link viejo), igual entra para que se pueda ver.
 */
export function aniosDelSelector(anioEnCurso: number, anioElegido: number): number[] {
  const desde = Math.min(anioEnCurso - ANIOS_ATRAS, anioElegido);
  const hasta = Math.max(anioEnCurso + ANIOS_ADELANTE, anioElegido);
  const anios: number[] = [];
  for (let anio = desde; anio <= hasta; anio += 1) anios.push(anio);
  return anios;
}

/** Un socio como se muestra en el plantel o entre los candidatos. */
export type SocioEnDivisionAnio = {
  socioId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año de la división-año. */
  edad: number;
};

export type CondicionesDeLaDivisionAnio = {
  condicionDeporte: Condicion;
  condicionClub: Condicion;
  condicionDivision: Condicion;
};

function ordenarSocios(socios: readonly SocioParaJugar[]): SocioParaJugar[] {
  return [...socios].sort(
    (a, b) =>
      a.apellido.localeCompare(b.apellido, "es") ||
      a.nombre.localeCompare(b.nombre, "es") ||
      a.id.localeCompare(b.id),
  );
}

function socioEnListado(socio: SocioParaJugar, anio: number): SocioEnDivisionAnio {
  return {
    socioId: socio.id,
    nombre: nombreCompleto(socio),
    sexo: socio.sexo,
    edad: edadEnElAnio(socio.nacimiento, anio),
  };
}

/**
 * Socios que cumplen la condición efectiva en ese año calendario y todavía
 * no están en el plantel. La exclusión no se filtra acá (#122).
 */
export function candidatosDeDivisionAnio(
  input: CondicionesDeLaDivisionAnio & {
    socios: readonly SocioParaJugar[];
    anio: number;
    socioIdsEnPlantel: readonly string[];
  },
): SocioEnDivisionAnio[] {
  const enPlantel = new Set(input.socioIdsEnPlantel);
  const efectiva = condicionEfectiva(
    input.condicionDeporte,
    input.condicionClub,
    input.condicionDivision,
  );
  return ordenarSocios(input.socios)
    .filter((socio) => !enPlantel.has(socio.id))
    .filter((socio) =>
      cumpleCondicionEfectiva(efectiva, personaDelSocio(socio), input.anio),
    )
    .map((socio) => socioEnListado(socio, input.anio));
}

export type VistaDivisionAnio = {
  anio: number;
  anios: number[];
  soloLectura: boolean;
  plantel: SocioEnDivisionAnio[];
  candidatos: SocioEnDivisionAnio[];
};

/** Lo que ve el Admin al abrir una división en un año: plantel y candidatos. */
export function vistaDeDivisionAnio(
  input: CondicionesDeLaDivisionAnio & {
    anio: number;
    anioEnCurso: number;
    socios: readonly SocioParaJugar[];
    socioIdsEnPlantel: readonly string[];
  },
): VistaDivisionAnio {
  const enPlantel = new Set(input.socioIdsEnPlantel);
  const plantel = ordenarSocios(input.socios.filter((socio) => enPlantel.has(socio.id))).map(
    (socio) => socioEnListado(socio, input.anio),
  );
  return {
    anio: input.anio,
    anios: aniosDelSelector(input.anioEnCurso, input.anio),
    soloLectura: anioSoloLectura(input.anio, input.anioEnCurso),
    plantel,
    candidatos: candidatosDeDivisionAnio(input),
  };
}
