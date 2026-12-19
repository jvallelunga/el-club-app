/**
 * Historial de altas y bajas de posiciones de juego de la Persona,
 * y foto de la lista al 31/12 23:59 hora de Argentina (#193 / #92).
 * El nombre que se muestra es siempre el actual del catálogo.
 */

export type TipoEventoPosicionDeLaPersona = "alta" | "baja";

export type EventoPosicionDeLaPersona = {
  id: string;
  personaId: string;
  deporteId: string;
  posicionId: string;
  tipo: TipoEventoPosicionDeLaPersona;
  ocurridoEn: string;
};

export type PosicionEnFoto = {
  personaId: string;
  deporteId: string;
  posicionId: string;
};

/** Instante inclusive del cierre: 31/12 23:59:59.999 en America/Argentina/Buenos_Aires (UTC−3). */
export function cierreDelAnioEnArgentina(anio: number): string {
  return new Date(Date.UTC(anio + 1, 0, 1, 2, 59, 59, 999)).toISOString();
}

/**
 * Lista de cada Persona y deporte tal como estaba al cierre de ese año.
 * Gana el último evento de cada posición hasta ese instante.
 */
export function posicionesAlCierreDelAnio(
  eventos: readonly EventoPosicionDeLaPersona[],
  anio: number,
): PosicionEnFoto[] {
  const cierre = cierreDelAnioEnArgentina(anio);
  const ultimo = new Map<string, EventoPosicionDeLaPersona>();
  const ordenados = [...eventos].sort(
    (a, b) => a.ocurridoEn.localeCompare(b.ocurridoEn) || a.id.localeCompare(b.id),
  );
  for (const evento of ordenados) {
    if (evento.ocurridoEn > cierre) continue;
    ultimo.set(`${evento.personaId}:${evento.deporteId}:${evento.posicionId}`, evento);
  }
  return [...ultimo.values()]
    .filter((evento) => evento.tipo === "alta")
    .map((evento) => ({
      personaId: evento.personaId,
      deporteId: evento.deporteId,
      posicionId: evento.posicionId,
    }))
    .sort(
      (a, b) =>
        a.personaId.localeCompare(b.personaId) ||
        a.deporteId.localeCompare(b.deporteId) ||
        a.posicionId.localeCompare(b.posicionId),
    );
}

/** Fecha civil en Argentina, yyyy-mm-dd, para mostrar el evento. */
export function fechaEnArgentina(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function textoEventoPosicionDeLaPersona(input: {
  tipo: TipoEventoPosicionDeLaPersona;
  nombrePosicion: string;
  nombreDeporte: string;
  quien: string | null;
}): { titulo: string; detalle: string } {
  const titulo =
    input.tipo === "alta" ? `Sumó ${input.nombrePosicion}` : `Quitó ${input.nombrePosicion}`;
  const detalle = input.quien ? `${input.nombreDeporte} · ${input.quien}` : input.nombreDeporte;
  return { titulo, detalle };
}
