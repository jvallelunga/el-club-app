/**
 * Club no afiliado (#228): el rival externo pasa a ser un club que no es
 * cliente de la app. Solo el nombre es obligatorio. Puede tener escudo, dos
 * colores, contacto, ubicación, redes, sedes y una lista de deportes.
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

export const ESTADOS_CLUB_NO_AFILIADO = [
  "aprobado",
  "propuesto",
  "descartado",
] as const;

export type EstadoClubNoAfiliado = (typeof ESTADOS_CLUB_NO_AFILIADO)[number];

export type RivalExternoInput = {
  nombre: string;
  colorPrincipal: string;
  color2: string;
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  ubicacion: string;
  redes: RedSocialInput[];
  sedes: SedeInput[];
  deporteIds: string[];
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
  estado: EstadoClubNoAfiliado;
  creadoPorClubId: string | null;
};

export type RivalExternoDetalle = RivalExternoEnLista & {
  logoRuta: string | null;
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  ubicacion: string;
  redes: { red: string; etiqueta: string; valor: string }[];
  sedes: SedeInput[];
  deporteIds: string[];
};

export type VistaClubNoAfiliado = {
  esSuperAdmin: boolean;
  clubId: string | null;
};

export type ClubNoAfiliadoVisible = {
  estado: EstadoClubNoAfiliado;
  creadoPorClubId: string | null;
};

export type LadoFusion = "propuesto" | "existente";

export type EleccionFusion = {
  nombre: LadoFusion;
  logo: LadoFusion;
  colorPrincipal: LadoFusion;
  color2: LadoFusion;
  telefono: LadoFusion;
  email: LadoFusion;
  direccion: LadoFusion;
  web: LadoFusion;
  ubicacion: LadoFusion;
  redes: LadoFusion;
  sedes: LadoFusion;
  deportes: LadoFusion;
};

export type ClubNoAfiliadoParaFusion = {
  nombre: string;
  logoRuta: string | null;
  colorPrincipal: string | null;
  color2: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  web: string | null;
  ubicacion: string | null;
  redes: { red: string; etiqueta: string; valor: string }[];
  sedes: SedeInput[];
  deporteIds: string[];
};

const ERROR_COLOR = "El color tiene que ser un hexadecimal, por ejemplo #1d4ed8.";

function errorColor(valor: string): string | undefined {
  if (!valor.trim()) return undefined;
  return normalizarHex(valor) ? undefined : ERROR_COLOR;
}

export function esEstadoClubNoAfiliado(
  valor: string,
): valor is EstadoClubNoAfiliado {
  return (ESTADOS_CLUB_NO_AFILIADO as readonly string[]).includes(valor);
}

export function validarRivalExterno(input: RivalExternoInput): ErroresRivalExterno {
  const errores: ErroresRivalExterno = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné el nombre del club.";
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
  ubicacion: string | null;
  redes: {
    red: IdRedSocial;
    etiqueta: string | null;
    valor: string;
    orden: number;
  }[];
  sedes: { nombre: string; direccion: string | null; maps_url: string | null }[];
  deporteIds: string[];
} {
  const contacto = contactoParaGuardar({
    telefono: input.telefono,
    email: input.email,
    direccion: input.direccion,
    web: input.web,
    redes: input.redes,
  });
  const deporteIds = [...new Set(input.deporteIds.filter((id) => id.trim()))];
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
    ubicacion: textoOpcional(input.ubicacion),
    redes: contacto.redes,
    sedes: input.sedes
      .filter((sede) => sede.nombre.trim())
      .map((sede) => sedeParaGuardar(sede)),
    deporteIds,
  };
}

export function clubNoAfiliadoVisiblePara(
  club: ClubNoAfiliadoVisible,
  vista: VistaClubNoAfiliado,
): boolean {
  if (club.estado === "aprobado") return true;
  if (club.estado === "propuesto") {
    return vista.esSuperAdmin || vista.clubId === club.creadoPorClubId;
  }
  return !vista.esSuperAdmin && vista.clubId === club.creadoPorClubId;
}

export function clubNoAfiliadoEditablePor(
  club: ClubNoAfiliadoVisible,
  vista: VistaClubNoAfiliado,
): boolean {
  if (vista.esSuperAdmin) return club.estado !== "descartado";
  if (!vista.clubId || vista.clubId !== club.creadoPorClubId) return false;
  return club.estado === "propuesto" || club.estado === "descartado";
}

export function clubNoAfiliadoEnPicker(
  club: ClubNoAfiliadoVisible & { deporteIds: readonly string[] },
  params: { deporteId: string; clubCreadorId: string | null },
): boolean {
  if (!club.deporteIds.includes(params.deporteId)) return false;
  if (club.estado === "aprobado") return true;
  if (!params.clubCreadorId) return false;
  return (
    club.creadoPorClubId === params.clubCreadorId &&
    (club.estado === "propuesto" || club.estado === "descartado")
  );
}

function lado<T>(
  eleccion: LadoFusion,
  propuesto: T,
  existente: T,
): T {
  return eleccion === "propuesto" ? propuesto : existente;
}

export function fusionarClubNoAfiliado(
  propuesto: ClubNoAfiliadoParaFusion,
  existente: ClubNoAfiliadoParaFusion,
  eleccion: EleccionFusion,
): ClubNoAfiliadoParaFusion {
  const deporteIds = lado(
    eleccion.deportes,
    propuesto.deporteIds,
    existente.deporteIds,
  );
  return {
    nombre: lado(eleccion.nombre, propuesto.nombre, existente.nombre),
    logoRuta: lado(eleccion.logo, propuesto.logoRuta, existente.logoRuta),
    colorPrincipal: lado(
      eleccion.colorPrincipal,
      propuesto.colorPrincipal,
      existente.colorPrincipal,
    ),
    color2: lado(eleccion.color2, propuesto.color2, existente.color2),
    telefono: lado(eleccion.telefono, propuesto.telefono, existente.telefono),
    email: lado(eleccion.email, propuesto.email, existente.email),
    direccion: lado(eleccion.direccion, propuesto.direccion, existente.direccion),
    web: lado(eleccion.web, propuesto.web, existente.web),
    ubicacion: lado(eleccion.ubicacion, propuesto.ubicacion, existente.ubicacion),
    redes: lado(eleccion.redes, propuesto.redes, existente.redes),
    sedes: lado(eleccion.sedes, propuesto.sedes, existente.sedes),
    deporteIds,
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
