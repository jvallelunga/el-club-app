import type { Sexo } from "./condicion";

export const BUCKET_FOTOS_SOCIOS = "fotos-socios";

export const FOTO_TIPOS_ACEPTADOS = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const FOTO_ACCEPT = FOTO_TIPOS_ACEPTADOS.join(",");

export const FOTO_TAMANIO_MAX = 2 * 1024 * 1024;

/** Tope del body de una Server Action: la foto de 2 MB más el resto del formulario. */
export const BODY_ACCION_MAX = FOTO_TAMANIO_MAX + 256 * 1024;

const FOTO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type AltaSocio = {
  nombre: string;
  apellido: string;
  documento: string;
  /** ISO yyyy-mm-dd. */
  nacimiento: string;
  sexo: "" | Sexo;
};

export type ErroresAltaSocio = Partial<
  Record<"nombre" | "apellido" | "documento" | "nacimiento" | "sexo", string>
>;

/** Un socio del padrón, como lo muestra la planilla. Sin foto, `fotoUrl` es null. */
export type Socio = {
  id: string;
  nombre: string;
  apellido: string;
  documento: string;
  nacimiento: string;
  sexo: Sexo;
  fotoUrl: string | null;
  /** Había foto guardada y no se pudo firmar. La fila igual se muestra. */
  fotoNoSePudoMostrar: boolean;
};

export type FirmaDeFoto = {
  path: string | null;
  signedUrl: string | null;
};

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

/**
 * Errores del alta o de la edición. `documentos` son los del club.
 * En edición, `documentoActual` es el del mismo socio: no cuenta como repetido.
 */
export function validarAltaSocio(
  alta: AltaSocio,
  documentos: readonly string[],
  documentoActual?: string,
): ErroresAltaSocio {
  const errores: ErroresAltaSocio = {};
  if (!alta.nombre.trim()) errores.nombre = "Poné el nombre.";
  if (!alta.apellido.trim()) errores.apellido = "Poné el apellido.";
  const documento = alta.documento.trim();
  const actual = documentoActual?.trim() ?? "";
  if (!documento) errores.documento = "Poné el documento.";
  else if (
    !(actual && documento === actual) &&
    documentos.some((existente) => existente.trim() === documento)
  ) {
    errores.documento = "Ya hay una persona con ese documento.";
  }
  if (!alta.nacimiento) errores.nacimiento = "Poné la fecha de nacimiento.";
  else if (alta.nacimiento > hoyIso()) errores.nacimiento = "La fecha no puede ser futura.";
  if (alta.sexo !== "M" && alta.sexo !== "F") {
    errores.sexo = "Elegí masculino o femenino.";
  }
  return errores;
}

/** Primera letra del nombre y del apellido. Sin ninguna, «?». */
export function inicialesDelSocio(nombre: string, apellido: string): string {
  const letras = `${nombre.trim()[0] ?? ""}${apellido.trim()[0] ?? ""}`.toUpperCase();
  return letras || "?";
}

export function validarArchivoFoto(tipo: string, tamanio: number): string | null {
  if (!FOTO_TIPOS_ACEPTADOS.includes(tipo as (typeof FOTO_TIPOS_ACEPTADOS)[number])) {
    return "La foto tiene que ser PNG, JPG, WebP o GIF.";
  }
  if (tamanio > FOTO_TAMANIO_MAX) {
    return "La foto no puede pesar más de 2 MB.";
  }
  return null;
}

/** Deja las firmas que tienen ruta y URL. Una que falla no anula al resto. */
export function fotosFirmadas(firmas: readonly FirmaDeFoto[]): Map<string, string> {
  const utiles = new Map<string, string>();
  for (const firma of firmas) {
    if (firma.path && firma.signedUrl) utiles.set(firma.path, firma.signedUrl);
  }
  return utiles;
}

/** URL de la planilla. Si hay ruta y no hay firma, la foto no se pudo mostrar. */
export function fotoParaMostrar(
  ruta: string | null,
  firmas: ReadonlyMap<string, string>,
): { fotoUrl: string | null; fotoNoSePudoMostrar: boolean } {
  if (!ruta) return { fotoUrl: null, fotoNoSePudoMostrar: false };
  const fotoUrl = firmas.get(ruta) ?? null;
  return { fotoUrl, fotoNoSePudoMostrar: fotoUrl === null };
}

/** Ruta en el bucket: <club_id>/<socio_id>.<ext>. El tipo ya fue aceptado. */
export function rutaFotoSocio(clubId: string, personaId: string, tipo: string): string {
  const ext = FOTO_EXTENSIONES[tipo];
  if (!ext) throw new Error("Tipo de foto no aceptado.");
  return `${clubId}/${personaId}.${ext}`;
}
