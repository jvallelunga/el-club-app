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
  /** False: el Super Admin la eliminó, y queda solo para quien ya la tenía y para el historial. */
  ofrecida: boolean;
};

/** Las del catálogo de hoy, sin las eliminadas. */
export function posicionesVigentes(posiciones: readonly PosicionDeJuego[]): PosicionDeJuego[] {
  return posiciones.filter((p) => p.ofrecida);
}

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

/** El orden de una posición nueva: después de la última, aunque haya huecos. */
export function ordenAlFinal(posiciones: readonly PosicionDeJuego[]): number {
  return Math.max(0, ...posiciones.map((p) => p.orden)) + 1;
}

export type AltaDePosicion =
  | { tipo: "crear" }
  /** Se había eliminado con uso: vuelve la misma, con lo que las personas ya tenían. */
  | { tipo: "recuperar"; id: string }
  | { tipo: "error"; error: string };

const NOMBRE_REPETIDO = "Ya hay una posición de juego con ese nombre en este deporte.";

/** `existentes` incluye las eliminadas: siguen ocupando su nombre en el deporte. */
export function altaDePosicion(
  nombre: string,
  existentes: readonly PosicionDeJuego[],
): AltaDePosicion {
  const igual = conEseNombre(nombre, existentes);
  if (!igual) return { tipo: "crear" };
  if (igual.ofrecida) return { tipo: "error", error: NOMBRE_REPETIDO };
  return { tipo: "recuperar", id: igual.id };
}

export function errorAlRenombrarPosicion(
  nombre: string,
  existentes: readonly PosicionDeJuego[],
  id: string,
): string | null {
  const igual = conEseNombre(
    nombre,
    existentes.filter((p) => p.id !== id),
  );
  if (!igual) return null;
  if (igual.ofrecida) return NOMBRE_REPETIDO;
  return `«${igual.nombre}» se eliminó y todavía tiene personas o historial. Para volver a usarla, sumala con ese nombre.`;
}

function conEseNombre(
  nombre: string,
  posiciones: readonly PosicionDeJuego[],
): PosicionDeJuego | undefined {
  const clave = nombrePosicionNormalizado(nombre);
  return posiciones.find((p) => nombrePosicionNormalizado(p.nombre) === clave);
}
