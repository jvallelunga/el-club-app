import { validarDominioBase } from "./host";
import {
  coloresPorModoParaGuardar,
  esModoColorClub,
  type ColoresClubPorModo,
  type ModoColorClub,
} from "./estetica-club";
import { esHexValido } from "./paleta";
import { slugDesdeNombre } from "./slug";

export const SLUG_FORMATO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BUCKET_ESCUDOS = "escudos";

export const ESCUDO_TIPOS_ACEPTADOS = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const ESCUDO_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export const ESCUDO_TAMANIO_MAX = 2 * 1024 * 1024;

const ESCUDO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type ErroresNuevoClub = {
  nombre?: string;
  slug?: string;
  marca?: string;
  secundario?: string;
  marcaOscuro?: string;
  secundarioOscuro?: string;
  modoColor?: string;
  dominioBase?: string;
  escudo?: string;
};

export type DatosNuevoClub = {
  nombre: string;
  slug: string;
  slugManual?: boolean;
  marca: string;
  secundario: string;
  dominioBase: string;
  modoColor?: string;
  mismosColores?: boolean;
  marcaOscuro?: string;
  secundarioOscuro?: string;
};

export type ColoresClub = ColoresClubPorModo & {
  modoColor: ModoColorClub;
};

/** Devuelve el mensaje de error, o null si el identificador está bien. */
export function validarSlug(valor: string): string | null {
  const slug = valor.trim();
  if (!slug) {
    return "El identificador se arma con el nombre, o lo podés escribir vos.";
  }
  if (!SLUG_FORMATO.test(slug)) {
    return "Usá solo letras minúsculas, números y guiones, sin guión al inicio o al final.";
  }
  return null;
}

export function validarDatosNuevoClub(valores: DatosNuevoClub): ErroresNuevoClub {
  const errores: ErroresNuevoClub = {};
  if (!valores.nombre.trim()) {
    errores.nombre = "Escribí el nombre del club.";
  }
  const slug = valores.slugManual
    ? valores.slug.trim()
    : slugDesdeNombre(valores.nombre);
  const errorSlug = validarSlug(slug);
  if (errorSlug) errores.slug = errorSlug;
  if (!esHexValido(valores.marca)) {
    errores.marca = "Usá un color hexadecimal, por ejemplo #1f4b3a.";
  }
  if (valores.secundario.trim() !== "" && !esHexValido(valores.secundario)) {
    errores.secundario =
      "El color secundario va en hexadecimal, por ejemplo #c47a2c. Si lo dejás vacío, los detalles usan un gris.";
  }
  const mismosColores = valores.mismosColores !== false;
  if (!mismosColores) {
    if (!esHexValido(valores.marcaOscuro ?? "")) {
      errores.marcaOscuro =
        "Usá un color hexadecimal para el principal del modo oscuro, por ejemplo #7dcea0.";
    }
    if (
      (valores.secundarioOscuro ?? "").trim() !== "" &&
      !esHexValido(valores.secundarioOscuro ?? "")
    ) {
      errores.secundarioOscuro =
        "El secundario del modo oscuro va en hexadecimal, por ejemplo #e0c36a. Si lo dejás vacío, los detalles usan un gris.";
    }
  }
  if (valores.modoColor && !esModoColorClub(valores.modoColor)) {
    errores.modoColor = "Elegí si las personas pueden cambiar el modo o fijá uno.";
  }
  const errorDominio = validarDominioBase(valores.dominioBase);
  if (errorDominio) errores.dominioBase = errorDominio;
  return errores;
}

export function primerError(errores: ErroresNuevoClub): string | undefined {
  return (
    errores.nombre ??
    errores.slug ??
    errores.marca ??
    errores.secundario ??
    errores.marcaOscuro ??
    errores.secundarioOscuro ??
    errores.modoColor ??
    errores.dominioBase ??
    errores.escudo
  );
}

export function coloresParaGuardar(
  marca: string,
  secundario: string,
  extras?: {
    mismosColores?: boolean;
    marcaOscuro?: string;
    secundarioOscuro?: string;
    modoColor?: string;
  },
): ColoresClub {
  const colores = coloresPorModoParaGuardar({
    mismosColores: extras?.mismosColores !== false,
    principalClaro: marca,
    secundarioClaro: secundario,
    principalOscuro: extras?.marcaOscuro ?? "",
    secundarioOscuro: extras?.secundarioOscuro ?? "",
  });
  return {
    ...colores,
    modoColor:
      extras?.modoColor && esModoColorClub(extras.modoColor)
        ? extras.modoColor
        : "libre",
  };
}

export function validarArchivoEscudo(
  tipo: string,
  tamanio: number,
): string | null {
  if (!ESCUDO_TIPOS_ACEPTADOS.includes(tipo as (typeof ESCUDO_TIPOS_ACEPTADOS)[number])) {
    return "El escudo tiene que ser PNG, JPG, WebP o GIF.";
  }
  if (tamanio > ESCUDO_TAMANIO_MAX) {
    return "El escudo no puede pesar más de 2 MB.";
  }
  return null;
}

export function rutaEscudo(clubId: string, tipo: string): string {
  const ext = ESCUDO_EXTENSIONES[tipo] ?? "png";
  return `${clubId}/escudo.${ext}`;
}

export function urlEscudoPublico(
  supabaseUrl: string,
  ruta: string | null | undefined,
): string | null {
  if (!ruta) return null;
  const base = supabaseUrl.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${BUCKET_ESCUDOS}/${ruta}`;
}

/** Si el escudo nuevo va a otra ruta, hay que borrar la anterior para no dejar un archivo viejo. */
export function rutaEscudoObsoleta(
  rutaAnterior: string | null | undefined,
  rutaNueva: string,
): string | null {
  if (!rutaAnterior || rutaAnterior === rutaNueva) return null;
  return rutaAnterior;
}
