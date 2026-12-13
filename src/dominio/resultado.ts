/** El resultado de un comando: lo devuelven los comandos de `datos` y lo reciben los componentes de `ui`. */

export type ResultadoSimple = { ok: true } | { ok: false; error: string };

export type ResultadoConId = { ok: true; id: string } | { ok: false; error: string };

/** Éxito con email opcional (p. ej. habilitar acceso y mandar magic link). */
export type ResultadoConEmail =
  | { ok: true; email?: string }
  | { ok: false; error: string };

/** Éxito con datos (`{ ok: true, ...T }`) o error con mensaje. */
export type Resultado<T extends object> = ({ ok: true } & T) | { ok: false; error: string };
