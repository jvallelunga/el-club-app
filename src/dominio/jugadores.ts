/**
 * Jugadores de un deporte del club (#104): el vínculo socio ↔ deporte del club.
 * Anotar exige cumplir la condición efectiva (deporte Y club). Sacar corta el
 * vínculo; el socio sigue en el padrón.
 */

import {
  cumpleCondicion,
  cumpleCondicionEfectiva,
  describirCondicionEnFrase,
  edadEnElAnio,
  esSubgrupo,
  type Condicion,
  type CondicionEfectiva,
  type Persona,
  type Sexo,
} from "./condicion";

/** Socio del padrón con lo mínimo para evaluar si puede anotarse. */
export type SocioParaJugar = {
  id: string;
  nombre: string;
  apellido: string;
  sexo: Sexo;
  /** Fecha ISO, `AAAA-MM-DD`. */
  nacimiento: string;
};

/** Un socio ya anotado en el deporte, como lo muestra el listado. */
export type JugadorDelDeporte = {
  socioId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año. */
  edad: number;
};

/** Fila del picker «Anotar socio»: deshabilitada si no cumple, con el motivo. */
export type OpcionAnotar = {
  socioId: string;
  nombre: string;
  sexo: Sexo;
  edad: number;
  puede: boolean;
  motivo: string | null;
};

export function personaDelSocio(socio: Pick<SocioParaJugar, "sexo" | "nacimiento">): Persona {
  return { sexo: socio.sexo, fechaNacimiento: socio.nacimiento };
}

export function nombreCompleto(socio: Pick<SocioParaJugar, "nombre" | "apellido">): string {
  return `${socio.nombre.trim()} ${socio.apellido.trim()}`.trim();
}

/** «Jugadores (N)» en Deportes del club. */
export function textoJugadores(cantidad: number): string {
  return `Jugadores (${cantidad})`;
}

/**
 * Motivos de primer nivel que no cumple una condición (como en el mock de
 * conflictos): con Y, cada chequeo o subgrupo que falla; con O, el bloque entero.
 */
function motivosDeCondicion(
  condicion: Condicion,
  persona: Persona,
  anioActual: number,
): string[] {
  if (cumpleCondicion(condicion, persona, anioActual)) return [];
  if (condicion.conector === "O") {
    return [`ninguna de: ${describirCondicionEnFrase(condicion)}`];
  }
  return condicion.items
    .filter((item) =>
      esSubgrupo(item)
        ? !cumpleCondicion({ conector: item.conector, items: item.items }, persona, anioActual)
        : !cumpleCondicion({ conector: "Y", items: [item] }, persona, anioActual),
    )
    .map((item) =>
      esSubgrupo(item)
        ? `(${describirCondicionEnFrase({ conector: item.conector, items: item.items })})`
        : describirCondicionEnFrase({ conector: "Y", items: [item] }),
    );
}

/**
 * Null si puede anotarse. Si no, el motivo para el picker o el rechazo del
 * comando: «No cumple «16 años o más»».
 */
export function motivoNoPuedeAnotar(
  efectiva: CondicionEfectiva,
  persona: Persona,
  anioActual: number,
): string | null {
  if (cumpleCondicionEfectiva(efectiva, persona, anioActual)) return null;
  const partes = efectiva.flatMap((condicion) =>
    motivosDeCondicion(condicion, persona, anioActual),
  );
  if (partes.length === 0) return "No cumple la condición para anotarse.";
  return `No cumple «${partes.join(", y además ")}»`;
}

/** Null si se puede anotar; si no, el mensaje de error del comando. */
export function errorAlAnotar(params: {
  efectiva: CondicionEfectiva;
  persona: Persona;
  anioActual: number;
  yaAnotado: boolean;
}): string | null {
  if (params.yaAnotado) return "Ese socio ya está anotado en este deporte.";
  return motivoNoPuedeAnotar(params.efectiva, params.persona, params.anioActual);
}

/**
 * Socios del padrón que aún no están en el deporte: los que no cumplen quedan
 * deshabilitados con el motivo.
 */
export function opcionesParaAnotar(
  socios: readonly SocioParaJugar[],
  anotadosIds: ReadonlySet<string>,
  efectiva: CondicionEfectiva,
  anioActual: number,
): OpcionAnotar[] {
  return socios
    .filter((socio) => !anotadosIds.has(socio.id))
    .map((socio) => {
      const persona = personaDelSocio(socio);
      const motivo = motivoNoPuedeAnotar(efectiva, persona, anioActual);
      return {
        socioId: socio.id,
        nombre: nombreCompleto(socio),
        sexo: socio.sexo,
        edad: edadEnElAnio(socio.nacimiento, anioActual),
        puede: motivo === null,
        motivo,
      };
    });
}

export function jugadorDelDeporte(
  socio: SocioParaJugar,
  anioActual: number,
): JugadorDelDeporte {
  return {
    socioId: socio.id,
    nombre: nombreCompleto(socio),
    sexo: socio.sexo,
    edad: edadEnElAnio(socio.nacimiento, anioActual),
  };
}
