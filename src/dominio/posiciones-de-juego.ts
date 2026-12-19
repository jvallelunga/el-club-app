/**
 * Catálogo de posiciones de juego de cada deporte (#191 / #92).
 * Las define el Super Admin; son las mismas para todos los clubes.
 */

export const LARGO_MAXIMO_NOMBRE_POSICION = 60;

/** Precarga de rugby, en el orden del catálogo. */
export const POSICIONES_RUGBY = [
  "Pilar",
  "Hooker",
  "Segunda línea",
  "Ala",
  "Octavo",
  "Medio scrum",
  "Apertura",
  "Centro",
  "Wing",
  "Fullback",
] as const;

export type PosicionDeJuego = {
  id: string;
  nombre: string;
  orden: number;
  ofrecida: boolean;
};

export function nombrePosicionNormalizado(nombre: string): string {
  return nombre.trim().toLocaleLowerCase("es");
}

/**
 * Rugby y los nombres que empiezan por «Rugby » (Masculino, Femenino).
 * Un nombre que solo contiene rugby en el medio no entra.
 */
export function deporteRecibePrecargaDeRugby(nombre: string): boolean {
  const clave = nombre.trim().toLocaleLowerCase("es");
  return clave === "rugby" || clave.startsWith("rugby ");
}

export function validarNombrePosicion(
  valor: string,
): { ok: true; nombre: string } | { ok: false; error: string } {
  const nombre = valor.trim();
  if (!nombre) {
    return { ok: false, error: "Poné un nombre, por ejemplo «Wing»." };
  }
  if (nombre.length > LARGO_MAXIMO_NOMBRE_POSICION) {
    return {
      ok: false,
      error: `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_POSICION} caracteres.`,
    };
  }
  return { ok: true, nombre };
}

export function posicionesOrdenadas(
  posiciones: readonly PosicionDeJuego[],
): PosicionDeJuego[] {
  return [...posiciones].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
}

/** Mueve `id` a la posición `hacia` (1 = primera) y renumera desde 1. */
export function reordenarPosiciones(
  posiciones: readonly PosicionDeJuego[],
  id: string,
  hacia: number,
): PosicionDeJuego[] {
  const ordenadas = posicionesOrdenadas(posiciones);
  const desde = ordenadas.findIndex((p) => p.id === id);
  if (desde < 0) return ordenadas;
  const destino = Math.min(Math.max(hacia, 1), ordenadas.length) - 1;
  const [movida] = ordenadas.splice(desde, 1);
  ordenadas.splice(destino, 0, movida);
  return ordenadas.map((p, i) => ({ ...p, orden: i + 1 }));
}

export function errorAlBorrarPosicion({
  enUso,
  enHistorial,
}: {
  enUso: boolean;
  enHistorial: boolean;
}): string | null {
  if (enUso) {
    return "No se puede borrar: está en la lista de alguna persona. Dejala de ofrecer.";
  }
  if (enHistorial) {
    return "No se puede borrar: quedó en el historial. Dejala de ofrecer.";
  }
  return null;
}

export function errorSiNombreRepetido(
  nombre: string,
  existentes: readonly { id: string; nombre: string }[],
  exceptoId?: string,
): string | null {
  const clave = nombrePosicionNormalizado(nombre);
  const choque = existentes.some(
    (p) => p.id !== exceptoId && nombrePosicionNormalizado(p.nombre) === clave,
  );
  return choque ? "Ya hay una posición de juego con ese nombre en este deporte." : null;
}
