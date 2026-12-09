/**
 * Jugadores de un deporte del club (#104–#107): el vínculo socio ↔ deporte del
 * club. Anotar exige cumplir la condición efectiva (deporte Y club) y que el
 * deporte no esté borrado del catálogo. Sacar corta el vínculo; el socio sigue
 * en el padrón. Quien ya no cumple queda en conflicto en el listado hasta que el
 * Admin lo saque. Quitar el deporte del club o borrar el socio corta los
 * vínculos (cascada en la base); la UI avisa con los conteos (#106).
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
  socioId: string;
  nombre: string;
  sexo: Sexo;
  /** Edad que cumple en el año. */
  edad: number;
};

/**
 * Fila del listado de jugadores (#105): si ya no cumple la condición efectiva
 * queda en conflicto (sigue anotado hasta que el Admin lo saque).
 */
export type JugadorEnLista = JugadorDelDeporte & {
  enConflicto: boolean;
  motivoConflicto: string | null;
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

/** Una fila de jugador: socio anotado en un deporte del club. */
export type VinculoJugador = {
  socioId: string;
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
    let deportes = deportesPorSocio.get(vinculo.socioId);
    if (!deportes) {
      deportes = new Set();
      deportesPorSocio.set(vinculo.socioId, deportes);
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
    return `${corte} Deja de ser jugador porque no tiene otro deporte. Sigue siendo socio.`;
  }

  const dejan =
    dejanDeSerJugadores === 1
      ? "1 deja de ser jugador porque no tiene otro deporte."
      : `${dejanDeSerJugadores} dejan de ser jugadores porque no tienen otro deporte.`;
  return `${corte} ${dejan} Todos siguen siendo socios.`;
}

/**
 * Texto extra al borrar un socio que es jugador. Null si no tiene vínculos.
 * Los nombres ya vienen ordenados como los muestra el listado.
 */
export function textoConfirmacionBorrarSocio(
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

/** Cantidad de jugadores por deporte_id, a partir de los vínculos del club. */
export function cantidadJugadoresPorDeporte(
  vinculos: readonly VinculoJugador[],
): JugadoresPorDeporte {
  const cantidades: JugadoresPorDeporte = {};
  for (const vinculo of vinculos) {
    cantidades[vinculo.deporteId] = (cantidades[vinculo.deporteId] ?? 0) + 1;
  }
  return cantidades;
}

/** Nombres de deportes por socio_id. Sin entrada, el socio no es jugador. */
export type DeportesPorSocio = Record<string, string[]>;

/**
 * Nombres de deportes por socio_id, ordenados. Sirve para la confirmación al
 * borrar un socio que es jugador.
 */
export function nombresDeportesPorSocio(
  vinculos: readonly VinculoJugador[],
  deportes: readonly { id: string; nombre: string }[],
): DeportesPorSocio {
  const nombrePorId = new Map(deportes.map((deporte) => [deporte.id, deporte.nombre]));
  const porSocio = new Map<string, string[]>();
  for (const vinculo of vinculos) {
    const nombre = nombrePorId.get(vinculo.deporteId);
    if (!nombre) continue;
    const lista = porSocio.get(vinculo.socioId) ?? [];
    lista.push(nombre);
    porSocio.set(vinculo.socioId, lista);
  }
  const resultado: DeportesPorSocio = {};
  for (const [socioId, nombres] of porSocio) {
    resultado[socioId] = [...nombres].sort((a, b) =>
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
  /** Soft-delete del catálogo: se puede listar y sacar, no anotar (#107). */
  deporteBorrado?: boolean;
}): string | null {
  if (params.deporteBorrado) {
    return "Ese deporte está borrado del catálogo: no se pueden anotar jugadores.";
  }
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

/**
 * Null si sigue cumpliendo. Si no, el texto del listado (mock D):
 * «En conflicto: no cumple «16 años o más»».
 */
export function motivoEnConflicto(
  efectiva: CondicionEfectiva,
  persona: Persona,
  anioActual: number,
): string | null {
  const motivo = motivoNoPuedeAnotar(efectiva, persona, anioActual);
  if (!motivo) return null;
  return `En conflicto: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`;
}

/**
 * Jugadores anotados con estado de conflicto según la condición efectiva
 * (deporte Y club). Quien cumple no se marca en conflicto.
 */
export function jugadoresEnLista(
  socios: readonly SocioParaJugar[],
  efectiva: CondicionEfectiva,
  anioActual: number,
): JugadorEnLista[] {
  return socios.map((socio) => {
    const base = jugadorDelDeporte(socio, anioActual);
    const motivoConflicto = motivoEnConflicto(
      efectiva,
      personaDelSocio(socio),
      anioActual,
    );
    return {
      ...base,
      enConflicto: motivoConflicto !== null,
      motivoConflicto,
    };
  });
}

/** Aviso arriba del listado; null si nadie está en conflicto. */
export function textoAvisoConflicto(cantidad: number): string | null {
  if (cantidad <= 0) return null;
  if (cantidad === 1) return "1 jugador ya no cumple la condición.";
  return `${cantidad} jugadores ya no cumplen la condición.`;
}
