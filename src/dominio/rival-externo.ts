/**
 * Rival externo (#202): participante que no usa la app. Vive en una lista
 * compartida y solo el nombre es obligatorio. Puede tener logo, dos colores,
 * contacto, redes y sedes con dirección y link de Maps.
 */

import {
  contactoParaGuardar,
  textoOpcional,
  validarContacto,
  type IdRedSocial,
  type RedSocialInput,
} from "./contacto";
import { normalizarHex } from "./paleta";
import { sedeParaGuardar, validarSede, type SedeInput } from "./sedes";

export type { SedeInput };

export const LARGO_MAXIMO_NOMBRE_RIVAL = 80;

export const BUCKET_LOGOS_RIVAL = "logos-rival-externo";

const LOGO_TIPOS = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const LOGO_TAMANIO_MAX = 2 * 1024 * 1024;
const LOGO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const LOGO_RIVAL_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export type RivalExternoInput = {
  nombre: string;
  colorPrincipal: string;
  color2: string;
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  redes: RedSocialInput[];
  sedes: SedeInput[];
};

export type ErroresRivalExterno = {
  nombre?: string;
  colorPrincipal?: string;
  color2?: string;
  email?: string;
  web?: string;
  redes?: string;
  sedes?: string;
};

export type RivalExternoEnLista = {
  id: string;
  nombre: string;
  logoUrl: string | null;
  colorPrincipal: string | null;
  color2: string | null;
};

export type ClubParaVincular = {
  id: string;
  nombre: string;
};

export type RivalExternoDetalle = RivalExternoEnLista & {
  logoRuta: string | null;
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  redes: { red: string; etiqueta: string; valor: string }[];
  sedes: SedeInput[];
  clubId: string | null;
  clubNombre: string | null;
  creadoPorClubId: string | null;
};

const ERROR_COLOR = "El color tiene que ser un hexadecimal, por ejemplo #1d4ed8.";

function errorColor(valor: string): string | undefined {
  if (!valor.trim()) return undefined;
  return normalizarHex(valor) ? undefined : ERROR_COLOR;
}

export function validarRivalExterno(input: RivalExternoInput): ErroresRivalExterno {
  const errores: ErroresRivalExterno = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné el nombre del rival.";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_RIVAL) {
    errores.nombre = "El nombre no puede pasar de 80 caracteres.";
  }

  const colorPrincipal = errorColor(input.colorPrincipal);
  if (colorPrincipal) errores.colorPrincipal = colorPrincipal;
  const color2 = errorColor(input.color2);
  if (color2) errores.color2 = color2;

  const contacto = validarContacto({
    telefono: input.telefono,
    email: input.email,
    direccion: input.direccion,
    web: input.web,
    redes: input.redes,
  });
  if (contacto.email) errores.email = contacto.email;
  if (contacto.web) errores.web = contacto.web;
  if (contacto.redes) errores.redes = contacto.redes;

  for (const sede of input.sedes) {
    if (Object.keys(validarSede(sede)).length > 0) {
      errores.sedes = "Cada sede necesita un nombre.";
      break;
    }
  }
  return errores;
}

export function rivalExternoParaGuardar(input: RivalExternoInput): {
  nombre: string;
  color_principal: string | null;
  color_2: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  web: string | null;
  redes: {
    red: IdRedSocial;
    etiqueta: string | null;
    valor: string;
    orden: number;
  }[];
  sedes: { nombre: string; direccion: string | null; maps_url: string | null }[];
} {
  const contacto = contactoParaGuardar({
    telefono: input.telefono,
    email: input.email,
    direccion: input.direccion,
    web: input.web,
    redes: input.redes,
  });
  return {
    nombre: input.nombre.trim(),
    color_principal: input.colorPrincipal.trim()
      ? normalizarHex(input.colorPrincipal)
      : null,
    color_2: input.color2.trim() ? normalizarHex(input.color2) : null,
    telefono: contacto.telefono,
    email: contacto.email,
    direccion: contacto.direccion,
    web: contacto.web,
    redes: contacto.redes,
    sedes: input.sedes
      .filter((sede) => sede.nombre.trim())
      .map((sede) => sedeParaGuardar(sede)),
  };
}

export function validarArchivoLogoRival(tipo: string, tamanio: number): string | null {
  if (!LOGO_TIPOS.includes(tipo as (typeof LOGO_TIPOS)[number])) {
    return "El logo tiene que ser PNG, JPG, WebP o GIF.";
  }
  if (tamanio > LOGO_TAMANIO_MAX) {
    return "El logo no puede pesar más de 2 MB.";
  }
  return null;
}

export function rutaLogoRival(rivalId: string, tipo: string): string {
  const ext = LOGO_EXTENSIONES[tipo] ?? "png";
  return `${rivalId}/logo.${ext}`;
}

export function urlLogoRival(
  supabaseUrl: string,
  ruta: string | null | undefined,
): string | null {
  if (!ruta) return null;
  const base = supabaseUrl.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${BUCKET_LOGOS_RIVAL}/${ruta}`;
}

