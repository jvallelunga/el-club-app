/** La cuenta con la que se ingresó: nombre, email y foto opcionales. */

export type CuentaVisible = {
  nombre: string;
  email: string;
  fotoUrl: string | null;
};

function urlHttps(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Foto que trae el ingreso (Google). El link por email no trae ninguna. */
export function fotoDeLaCuenta(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const datos = metadata as { avatar_url?: unknown; picture?: unknown };
  return urlHttps(datos.avatar_url) ?? urlHttps(datos.picture);
}
