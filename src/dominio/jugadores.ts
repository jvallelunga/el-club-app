/**
 * Jugadores de un deporte del club (#125): un socio es jugador de un deporte
 * en un año si está en el plantel de alguna división-año de ese deporte ese
 * año. No hay inscripción aparte, ni salida automática por la condición.
 * Quitar el deporte del club o borrar el socio corta esos planteles en
 * cascada; la UI avisa con los conteos (#106).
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

function porNombreEs(a: string, b: string): number {
  return a.localeCompare(b, "es", { sensitivity: "base" });
}
import type { JugadoresPorDeporte } from "./deportes";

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
  personaId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año. */
  edad: number;
};

/**
 * Una fila del plantel de una división-año. La pertenencia al deporte sale de
 * acá: no hay inscripción aparte.
 */
export type ParticipacionEnPlantel = {
  personaId: string;
  nombre: string;
  apellido: string;
  sexo: Sexo;
  /** Fecha ISO, `AAAA-MM-DD`. */
  nacimiento: string;
  deporteId: string;
  anio: number;
  /** Nombre de la división, por ejemplo «M18». */
  division: string;
};

/** Un socio jugador de un deporte en un año: la unión de sus planteles. */
export type JugadorDelDeporteEnAnio = {
  personaId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año elegido. */
  edad: number;
  /** Divisiones de ese deporte en las que está ese año, por nombre. */
  divisiones: string[];
};

/**
 * Quiénes son jugadores de ese deporte en ese año: la unión de los planteles
 * de sus división-año. Quien está en dos divisiones aparece una sola vez.
 * No mira la condición: estar en el plantel alcanza, aunque no la cumpla.
 */
export function jugadoresDelDeporteEnElAnio(
  participaciones: readonly ParticipacionEnPlantel[],
  deporteId: string,
  anio: number,
): JugadorDelDeporteEnAnio[] {
  const porSocio = new Map<
    string,
    { socio: ParticipacionEnPlantel; divisiones: Set<string> }
  >();
  for (const participacion of participaciones) {
    if (participacion.deporteId !== deporteId || participacion.anio !== anio) continue;
    let grupo = porSocio.get(participacion.personaId);
    if (!grupo) {
      grupo = { socio: participacion, divisiones: new Set() };
      porSocio.set(participacion.personaId, grupo);
    }
    grupo.divisiones.add(participacion.division);
  }

  return [...porSocio.values()]
    .sort((a, b) => {
      const porApellido = porNombreEs(a.socio.apellido, b.socio.apellido);
      if (porApellido !== 0) return porApellido;
      return porNombreEs(a.socio.nombre, b.socio.nombre);
    })
    .map(({ socio, divisiones }) => ({
      personaId: socio.personaId,
      nombre: nombreCompleto(socio),
      sexo: socio.sexo,
      edad: edadEnElAnio(socio.nacimiento, anio),
      divisiones: [...divisiones].sort(porNombreEs),
    }));
}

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

/** Socio que está en algún plantel de ese deporte. */
export type VinculoJugador = {
  personaId: string;
  deporteId: string;
};

/** Impacto de quitar un deporte del club sobre sus jugadores (#106). */
export type ImpactoQuitarDeporte = {
  /** Socios anotados en ese deporte: pierden el vínculo. */
  pierdenVinculo: number;
  /** De ésos, los que no tienen otro deporte: dejan de ser jugadores. */
  dejanDeSerJugadores: number;
};

/**
 * Cuántos pierden el vínculo con el deporte y cuántos dejan de ser jugadores
 * (no les queda otro). Todos siguen siendo socios.
 */
export function impactoAlQuitarDeporte(
  vinculos: readonly VinculoJugador[],
  deporteId: string,
): ImpactoQuitarDeporte {
  const deportesPorSocio = new Map<string, Set<string>>();
  for (const vinculo of vinculos) {
    let deportes = deportesPorSocio.get(vinculo.personaId);
    if (!deportes) {
      deportes = new Set();
      deportesPorSocio.set(vinculo.personaId, deportes);
    }
    deportes.add(vinculo.deporteId);
  }

  let pierdenVinculo = 0;
  let dejanDeSerJugadores = 0;
  for (const deportes of deportesPorSocio.values()) {
    if (!deportes.has(deporteId)) continue;
    pierdenVinculo += 1;
    if (deportes.size === 1) dejanDeSerJugadores += 1;
  }
  return { pierdenVinculo, dejanDeSerJugadores };
}

/**
 * Texto de la confirmación al quitar un deporte del club con jugadores.
 * Null si no hay nadie anotado (no hace falta avisar el corte). Siempre dice
 * cuántos pierden el vínculo y cuántos dejan de ser jugadores (#106).
 */
export function textoConfirmacionQuitarDeporte(
  impacto: ImpactoQuitarDeporte,
): string | null {
  const { pierdenVinculo, dejanDeSerJugadores } = impacto;
  if (pierdenVinculo <= 0) return null;

  const corte =
    pierdenVinculo === 1
      ? "Se corta el vínculo de 1 jugador con este deporte."
      : `Se cortan los vínculos de ${pierdenVinculo} jugadores con este deporte.`;

  if (pierdenVinculo === 1 && dejanDeSerJugadores === 1) {
    return `${corte} Deja de ser jugador porque no tiene otro deporte. Sigue siendo persona del club.`;
  }

  const dejan =
    dejanDeSerJugadores === 1
      ? "1 deja de ser jugador porque no tiene otro deporte."
      : `${dejanDeSerJugadores} dejan de ser jugadores porque no tienen otro deporte.`;
  return `${corte} ${dejan} Todas siguen siendo personas del club.`;
}

/**
 * Texto extra al borrar una persona que es jugadora. Null si no tiene vínculos.
 * Los nombres ya vienen ordenados como los muestra el listado.
 */
export function textoConfirmacionBorrarPersona(
  nombresDeportes: readonly string[],
): string | null {
  if (nombresDeportes.length === 0) return null;
  if (nombresDeportes.length === 1) {
    return `También deja de contar en ${nombresDeportes[0]}.`;
  }
  const ultimos = nombresDeportes.slice(0, -1).join(", ");
  const ultimo = nombresDeportes[nombresDeportes.length - 1];
  return `También deja de contar en ${ultimos} y ${ultimo}.`;
}

/**
 * Vínculos del plantel de un año calendario. El «Uso» del catálogo cuenta
 * solo ese año: un plantel de otro año no es un jugador actual.
 */
export function vinculosDelPlantelEnElAnio(
  anios: readonly { id: string; deporteId: string; anio: number }[],
  plantel: readonly { divisionAnioId: string; personaId: string }[],
  anio: number,
): VinculoJugador[] {
  const deportePorAnio = new Map(
    anios.filter((fila) => fila.anio === anio).map((fila) => [fila.id, fila.deporteId]),
  );
  const vinculos: VinculoJugador[] = [];
  for (const fila of plantel) {
    const deporteId = deportePorAnio.get(fila.divisionAnioId);
    if (!deporteId) continue;
    vinculos.push({ personaId: fila.personaId, deporteId });
  }
  return vinculos;
}

/** Cantidad de jugadores por deporte_id. Un socio en varios planteles cuenta una vez. */
export function cantidadJugadoresPorDeporte(
  vinculos: readonly VinculoJugador[],
): JugadoresPorDeporte {
  const sociosPorDeporte = new Map<string, Set<string>>();
  for (const vinculo of vinculos) {
    let socios = sociosPorDeporte.get(vinculo.deporteId);
    if (!socios) {
      socios = new Set();
      sociosPorDeporte.set(vinculo.deporteId, socios);
    }
    socios.add(vinculo.personaId);
  }
  const cantidades: JugadoresPorDeporte = {};
  for (const [deporteId, socios] of sociosPorDeporte) {
    cantidades[deporteId] = socios.size;
  }
  return cantidades;
}

/** Jugadores de cada deporte en un año: solo los planteles de ese año. */
export function cantidadJugadoresPorDeporteEnElAnio(
  participaciones: readonly (VinculoJugador & { anio: number })[],
  anio: number,
): JugadoresPorDeporte {
  return cantidadJugadoresPorDeporte(
    participaciones.filter((participacion) => participacion.anio === anio),
  );
}

/** Nombres de deportes por persona_id. Sin entrada, el socio no es jugador. */
export type DeportesPorSocio = Record<string, string[]>;

/**
 * Nombres de deportes por persona_id, ordenados. Sirve para la confirmación al
 * borrar un socio que es jugador.
 */
export function nombresDeportesPorSocio(
  vinculos: readonly VinculoJugador[],
  deportes: readonly { id: string; nombre: string }[],
): DeportesPorSocio {
  const nombrePorId = new Map(deportes.map((deporte) => [deporte.id, deporte.nombre]));
  const porSocio = new Map<string, Set<string>>();
  for (const vinculo of vinculos) {
    const nombre = nombrePorId.get(vinculo.deporteId);
    if (!nombre) continue;
    const lista = porSocio.get(vinculo.personaId) ?? new Set<string>();
    lista.add(nombre);
    porSocio.set(vinculo.personaId, lista);
  }
  const resultado: DeportesPorSocio = {};
  for (const [personaId, nombres] of porSocio) {
    resultado[personaId] = [...nombres].sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" }),
    );
  }
  return resultado;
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
 * Null si cumple la condición efectiva. Si no, el motivo («No cumple «16 años
 * o más»»). La condición no saca del plantel: la división-año lo usa para
 * marcar en conflicto.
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

export function jugadorDelDeporte(
  socio: SocioParaJugar,
  anioActual: number,
): JugadorDelDeporte {
  return {
    personaId: socio.id,
    nombre: nombreCompleto(socio),
    sexo: socio.sexo,
    edad: edadEnElAnio(socio.nacimiento, anioActual),
  };
}

