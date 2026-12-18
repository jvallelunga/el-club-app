/**
 * Historial del socio (#126). Eventos fechados de su paso por una
 * división-año, como jugador y como staff. «En conflicto» no es un evento:
 * es estado del plantel vigente. Quitar del plantel borra el rastro de esa
 * participación (alta, exclusión y reincorporación).
 *
 * Exclusión y reincorporación son el gancho para #122: no las dispara el
 * alta ni la quita. Una ficha que no es socia no entra en este historial.
 */

import {
  rangoDelAnio,
  resumenDeAsistencia,
  textoResumenAsistencia,
  type MarcaParaResumen,
  type SesionParaResumen,
} from "./resumen-asistencia";
import { esClavePuestoStaff, textoPuestoStaff, type ClavePuestoStaff } from "./staff";

export const TIPOS_EVENTO_HISTORIAL = [
  "alta_plantel",
  "exclusion",
  "reincorporacion",
  "alta_puesto",
  "baja_puesto",
] as const;

export type TipoEventoHistorial = (typeof TIPOS_EVENTO_HISTORIAL)[number];

const TIPOS_JUGADOR = new Set<TipoEventoHistorial>([
  "alta_plantel",
  "exclusion",
  "reincorporacion",
]);

export type EventoHistorial = {
  id: string;
  personaId: string;
  divisionAnioId: string;
  tipo: TipoEventoHistorial;
  deporte: string;
  division: string;
  anio: number;
  puesto: ClavePuestoStaff | null;
  motivo: string | null;
  /** Instantáneo ISO. La ficha lo muestra en hora de Argentina. */
  ocurridoEn: string;
};

export type EventoNuevo = Omit<EventoHistorial, "id">;

export type ParticipacionHistorial = {
  personaId: string;
  divisionAnioId: string;
  deporte: string;
  division: string;
  anio: number;
};

type ResultadoEvento =
  | { ok: true; evento: EventoNuevo | null }
  | { ok: false; error: string };

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export const MENSAJE_EXCLUSION_SIN_MOTIVO = "La exclusión necesita un motivo.";
export const MENSAJE_NO_HAY_EXCLUSION = "No hay una exclusión para reincorporar.";
export const MENSAJE_PUESTO_INVALIDO = "Elegí un puesto de la lista.";

function fechaVisible(iso: string): string {
  return FORMATO_FECHA.format(new Date(iso));
}

function mismoLugar(
  evento: Pick<EventoHistorial, "personaId" | "divisionAnioId">,
  participacion: Pick<ParticipacionHistorial, "personaId" | "divisionAnioId">,
): boolean {
  return (
    evento.personaId === participacion.personaId &&
    evento.divisionAnioId === participacion.divisionAnioId
  );
}

function porFecha(a: EventoHistorial, b: EventoHistorial): number {
  return a.ocurridoEn.localeCompare(b.ocurridoEn) || a.id.localeCompare(b.id);
}

function eventosDeJugador(
  eventos: readonly EventoHistorial[],
  participacion: Pick<ParticipacionHistorial, "personaId" | "divisionAnioId">,
): EventoHistorial[] {
  return eventos
    .filter((evento) => mismoLugar(evento, participacion) && TIPOS_JUGADOR.has(evento.tipo))
    .sort(porFecha);
}

function ultimoDePuesto(
  eventos: readonly EventoHistorial[],
  participacion: ParticipacionHistorial,
  puesto: ClavePuestoStaff,
): EventoHistorial | undefined {
  return eventos
    .filter(
      (evento) =>
        mismoLugar(evento, participacion) &&
        evento.puesto === puesto &&
        (evento.tipo === "alta_puesto" || evento.tipo === "baja_puesto"),
    )
    .sort(porFecha)
    .at(-1);
}

function base(
  participacion: ParticipacionHistorial,
  tipo: TipoEventoHistorial,
  ocurridoEn: string,
  puesto: ClavePuestoStaff | null,
  motivo: string | null,
): EventoNuevo {
  return {
    personaId: participacion.personaId,
    divisionAnioId: participacion.divisionAnioId,
    tipo,
    deporte: participacion.deporte,
    division: participacion.division,
    anio: participacion.anio,
    puesto,
    motivo,
    ocurridoEn,
  };
}

/** Alta al plantel. Si ya había una en esa división-año, no duplica. */
export function altaDePlantel(
  eventos: readonly EventoHistorial[],
  input: ParticipacionHistorial & { ocurridoEn: string },
): ResultadoEvento {
  const ya = eventosDeJugador(eventos, input).some((evento) => evento.tipo === "alta_plantel");
  if (ya) return { ok: true, evento: null };
  return { ok: true, evento: base(input, "alta_plantel", input.ocurridoEn, null, null) };
}

/**
 * Quitar del plantel: esa participación desaparece (alta, exclusión y
 * reincorporación). El staff de la misma división-año queda.
 */
export function quitarDelHistorial(
  eventos: readonly EventoHistorial[],
  participacion: Pick<ParticipacionHistorial, "personaId" | "divisionAnioId">,
): EventoHistorial[] {
  return eventos.filter(
    (evento) => !(mismoLugar(evento, participacion) && TIPOS_JUGADOR.has(evento.tipo)),
  );
}

/** Exclusión con motivo. La llama #122; el alta del plantel no. */
export function exclusionDelPlantel(
  eventos: readonly EventoHistorial[],
  input: ParticipacionHistorial & { motivo: string; ocurridoEn: string },
): ResultadoEvento {
  const motivo = input.motivo.trim();
  if (!motivo) return { ok: false, error: MENSAJE_EXCLUSION_SIN_MOTIVO };
  const ultimo = eventosDeJugador(eventos, input).at(-1);
  if (ultimo?.tipo === "exclusion") return { ok: true, evento: null };
  return {
    ok: true,
    evento: base(input, "exclusion", input.ocurridoEn, null, motivo),
  };
}

/** Vuelve al plantel después de una exclusión. No crea otra alta. */
export function reincorporacionAlPlantel(
  eventos: readonly EventoHistorial[],
  input: ParticipacionHistorial & { ocurridoEn: string },
): ResultadoEvento {
  const ultimo = eventosDeJugador(eventos, input).at(-1);
  if (ultimo?.tipo !== "exclusion") return { ok: false, error: MENSAJE_NO_HAY_EXCLUSION };
  return { ok: true, evento: base(input, "reincorporacion", input.ocurridoEn, null, null) };
}

/** Alta de un puesto de staff. Solo si la persona es socia. */
export function altaDePuesto(
  eventos: readonly EventoHistorial[],
  input: ParticipacionHistorial & { puesto: string; ocurridoEn: string },
): ResultadoEvento {
  if (!esClavePuestoStaff(input.puesto)) return { ok: false, error: MENSAJE_PUESTO_INVALIDO };
  const ultimo = ultimoDePuesto(eventos, input, input.puesto);
  if (ultimo?.tipo === "alta_puesto") return { ok: true, evento: null };
  return {
    ok: true,
    evento: base(input, "alta_puesto", input.ocurridoEn, input.puesto, null),
  };
}

/** Baja de un puesto. Queda fechada; no borra el alta. */
export function bajaDePuesto(
  eventos: readonly EventoHistorial[],
  input: ParticipacionHistorial & { puesto: string; ocurridoEn: string },
): ResultadoEvento {
  if (!esClavePuestoStaff(input.puesto)) return { ok: false, error: MENSAJE_PUESTO_INVALIDO };
  const ultimo = ultimoDePuesto(eventos, input, input.puesto);
  if (ultimo?.tipo === "baja_puesto") return { ok: true, evento: null };
  return {
    ok: true,
    evento: base(input, "baja_puesto", input.ocurridoEn, input.puesto, null),
  };
}

export type LineaHistorial = { id: string; texto: string };

/** Lo que muestra la ficha del socio: líneas de jugador y de staff. */
export type FichaHistorial = {
  jugador: LineaHistorial[];
  staff: LineaHistorial[];
};

function textoDe(evento: EventoHistorial): string {
  const fecha = fechaVisible(evento.ocurridoEn);
  const lugar = `${evento.deporte} · ${evento.division} · ${evento.anio}`;
  switch (evento.tipo) {
    case "alta_plantel":
      return `${fecha} · Alta al plantel · ${lugar}`;
    case "exclusion":
      return `${fecha} · Exclusión · ${lugar} · ${evento.motivo}`;
    case "reincorporacion":
      return `${fecha} · Reincorporación · ${lugar}`;
    case "alta_puesto":
      return `${fecha} · Alta de puesto · ${textoPuestoStaff(evento.puesto!)} · ${lugar}`;
    case "baja_puesto":
      return `${fecha} · Baja de puesto · ${textoPuestoStaff(evento.puesto!)} · ${lugar}`;
  }
}

export type GrupoJugadorEnFicha = {
  divisionAnioId: string;
  titulo: string;
  deporte: string;
  eventos: LineaHistorial[];
  asistencia: string;
};

/**
 * Una entrada por división-año en la que jugó, con sus eventos y el resumen
 * de asistencia de ese año. El staff no entra. El año más nuevo va primero.
 */
export function gruposDeJugadorConAsistencia(
  eventos: readonly EventoHistorial[],
  sesiones: readonly (SesionParaResumen & { divisionAnioId: string })[],
  marcas: readonly MarcaParaResumen[],
): GrupoJugadorEnFicha[] {
  const porDivision = new Map<string, EventoHistorial[]>();
  for (const evento of eventos) {
    if (!TIPOS_JUGADOR.has(evento.tipo)) continue;
    const lista = porDivision.get(evento.divisionAnioId) ?? [];
    lista.push(evento);
    porDivision.set(evento.divisionAnioId, lista);
  }

  const grupos: (GrupoJugadorEnFicha & { anio: number; division: string })[] =
    [];
  for (const [divisionAnioId, lista] of porDivision) {
    const ordenados = [...lista].sort(porFecha);
    const muestra = ordenados[0]!;
    const delAnio = sesiones.filter((sesion) => sesion.divisionAnioId === divisionAnioId);
    const ids = new Set(delAnio.map((sesion) => sesion.id));
    const fila = resumenDeAsistencia({
      plantel: [{ personaId: muestra.personaId, nombre: "" }],
      sesiones: delAnio,
      marcas: marcas.filter((marca) => ids.has(marca.sesionId)),
      rango: rangoDelAnio(muestra.anio),
    })[0];
    grupos.push({
      divisionAnioId,
      titulo: `${muestra.anio} · ${muestra.deporte} · ${muestra.division}`,
      deporte: muestra.deporte,
      eventos: ordenados.map((evento) => ({ id: evento.id, texto: textoDe(evento) })),
      asistencia: fila
        ? textoResumenAsistencia(fila)
        : "— (0 de 0) · Presentes 0 (N 0 · D 0 · No 0) · Ausentes 0 (J 0 · S 0)",
      anio: muestra.anio,
      division: muestra.division,
    });
  }

  grupos.sort(
    (a, b) =>
      b.anio - a.anio ||
      a.deporte.localeCompare(b.deporte, "es") ||
      a.division.localeCompare(b.division, "es") ||
      a.divisionAnioId.localeCompare(b.divisionAnioId),
  );
  return grupos.map(({ divisionAnioId, titulo, deporte, eventos: lineas, asistencia }) => ({
    divisionAnioId,
    titulo,
    deporte,
    eventos: lineas,
    asistencia,
  }));
}

export type FichaConAsistencia = {
  ficha: FichaHistorial;
  gruposJugador: GrupoJugadorEnFicha[];
};

/** Ficha de cada socio, con el resumen de asistencia de las divisiones-año en las que jugó. */
export function historialesConAsistencia(
  eventos: readonly EventoHistorial[],
  sesiones: readonly (SesionParaResumen & { divisionAnioId: string })[],
  marcas: readonly MarcaParaResumen[],
): Record<string, FichaConAsistencia> {
  const porSocio = new Map<string, EventoHistorial[]>();
  for (const evento of eventos) {
    const lista = porSocio.get(evento.personaId) ?? [];
    lista.push(evento);
    porSocio.set(evento.personaId, lista);
  }
  const fichas: Record<string, FichaConAsistencia> = {};
  for (const [personaId, lista] of porSocio) {
    fichas[personaId] = {
      ficha: historialEnFicha(lista),
      gruposJugador: gruposDeJugadorConAsistencia(lista, sesiones, marcas),
    };
  }
  return fichas;
}

/** Lo que muestra la ficha: jugador y staff, del más antiguo al más nuevo. */
export function historialEnFicha(eventos: readonly EventoHistorial[]): FichaHistorial {
  const ordenados = [...eventos].sort(porFecha);
  const jugador: LineaHistorial[] = [];
  const staff: LineaHistorial[] = [];
  for (const evento of ordenados) {
    const linea = { id: evento.id, texto: textoDe(evento) };
    if (TIPOS_JUGADOR.has(evento.tipo)) jugador.push(linea);
    else staff.push(linea);
  }
  return { jugador, staff };
}
