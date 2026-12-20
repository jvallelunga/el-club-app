"use server";

import { revalidatePath } from "next/cache";
import {
  BUCKET_LOGOS_RIVAL,
  rutaLogoRival,
  validarArchivoLogoRival,
  validarRivalExterno,
  rivalExternoParaGuardar,
  type RivalExternoInput,
} from "@/dominio/rival-externo";
import type { RedSocialInput } from "@/dominio/contacto";
import type { SedeInput } from "@/dominio/sedes";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { PERMISO_GESTIONAR_TORNEOS } from "@/dominio/torneo";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { rivalExterno } from "../consultas/rivales-externos";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const MENSAJE_GUARDAR = "No se pudo guardar el rival. Probá de nuevo.";
const MENSAJE_SUPER = "Solo el Super Admin hace esto desde su panel.";
const MENSAJE_VINCULO = "Solo el Super Admin vincula un rival externo a un club.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

function archivoLogo(form: FormData): File | null {
  const valor = form.get("logo");
  return valor instanceof File && valor.size > 0 ? valor : null;
}

function jsonCampo<T>(form: FormData, campo: string): T[] {
  const crudo = texto(form, campo);
  if (!crudo) return [];
  try {
    const valor = JSON.parse(crudo) as unknown;
    return Array.isArray(valor) ? (valor as T[]) : [];
  } catch {
    return [];
  }
}

function inputDelForm(form: FormData): RivalExternoInput {
  return {
    nombre: texto(form, "nombre"),
    colorPrincipal: texto(form, "colorPrincipal"),
    color2: texto(form, "color2"),
    telefono: texto(form, "telefono"),
    email: texto(form, "email"),
    direccion: texto(form, "direccion"),
    web: texto(form, "web"),
    redes: jsonCampo<RedSocialInput>(form, "redes"),
    sedes: jsonCampo<SedeInput>(form, "sedes"),
  };
}

function primerError(errores: ReturnType<typeof validarRivalExterno>): string | null {
  return (
    errores.nombre ??
    errores.colorPrincipal ??
    errores.color2 ??
    errores.email ??
    errores.web ??
    errores.redes ??
    errores.sedes ??
    null
  );
}

async function exigirGestionDelClub(clubId: string): Promise<string | null> {
  const { error } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_GESTIONAR_TORNEOS,
  });
  return error;
}

async function exigirSuperAdmin(): Promise<string | null> {
  const sesion = await cargarSesion();
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return MENSAJE_SUPER;
  return null;
}

function revalidar(rivalId?: string) {
  revalidatePath("/super-admin/rivales-externos");
  revalidatePath("/c", "layout");
  if (rivalId) {
    revalidatePath(`/super-admin/rivales-externos/${rivalId}`);
  }
}

async function guardarDetalle(
  rivalId: string,
  guardado: ReturnType<typeof rivalExternoParaGuardar>,
): Promise<ResultadoSimple> {
  const supabase = await supabaseServidor();
  const { error: errorRedes } = await supabase
    .from("rival_externo_red_social")
    .delete()
    .eq("rival_id", rivalId);
  if (errorRedes) return { ok: false, error: MENSAJE_GUARDAR };
  if (guardado.redes.length > 0) {
    const { error } = await supabase.from("rival_externo_red_social").insert(
      guardado.redes.map((red) => ({
        rival_id: rivalId,
        red: red.red,
        etiqueta: red.etiqueta,
        valor: red.valor,
        orden: red.orden,
      })),
    );
    if (error) return { ok: false, error: MENSAJE_GUARDAR };
  }

  const { error: errorSedes } = await supabase
    .from("rival_externo_sede")
    .delete()
    .eq("rival_id", rivalId);
  if (errorSedes) return { ok: false, error: MENSAJE_GUARDAR };
  if (guardado.sedes.length > 0) {
    const { error } = await supabase.from("rival_externo_sede").insert(
      guardado.sedes.map((sede) => ({
        rival_id: rivalId,
        nombre: sede.nombre,
        direccion: sede.direccion,
        maps_url: sede.maps_url,
      })),
    );
    if (error) return { ok: false, error: MENSAJE_GUARDAR };
  }
  return { ok: true };
}

async function guardarLogo(
  rivalId: string,
  archivo: File,
  rutaAnterior: string | null,
): Promise<ResultadoSimple> {
  const errorArchivo = validarArchivoLogoRival(archivo.type, archivo.size);
  if (errorArchivo) return { ok: false, error: errorArchivo };
  const supabase = await supabaseServidor();
  const ruta = rutaLogoRival(rivalId, archivo.type);
  const { error } = await supabase.storage.from(BUCKET_LOGOS_RIVAL).upload(ruta, archivo, {
    contentType: archivo.type,
    upsert: true,
  });
  if (error) return { ok: false, error: "No se pudo subir el logo. Probá de nuevo." };
  if (rutaAnterior && rutaAnterior !== ruta) {
    await supabase.storage.from(BUCKET_LOGOS_RIVAL).remove([rutaAnterior]);
  }
  const { error: errorFila } = await supabase
    .from("rival_externo")
    .update({ logo_ruta: ruta })
    .eq("id", rivalId);
  if (errorFila) return { ok: false, error: MENSAJE_GUARDAR };
  return { ok: true };
}

async function crear(
  formData: FormData,
  creadoPorClubId: string | null,
): Promise<ResultadoConId> {
  const input = inputDelForm(formData);
  const error = primerError(validarRivalExterno(input));
  if (error) return { ok: false, error };
  const guardado = rivalExternoParaGuardar(input);
  const sesion = await cargarSesion();
  const supabase = await supabaseServidor();
  const { data, error: errorInsert } = await supabase
    .from("rival_externo")
    .insert({
      nombre: guardado.nombre,
      color_principal: guardado.color_principal,
      color_2: guardado.color_2,
      telefono: guardado.telefono,
      email: guardado.email,
      direccion: guardado.direccion,
      web: guardado.web,
      creado_por_club_id: creadoPorClubId,
      creado_por_usuario_id: sesion?.usuarioId ?? null,
    })
    .select("id")
    .single();
  if (errorInsert || !data) return { ok: false, error: MENSAJE_GUARDAR };

  const detalle = await guardarDetalle(data.id, guardado);
  if (!detalle.ok) return detalle;

  const logo = archivoLogo(formData);
  if (logo) {
    const subido = await guardarLogo(data.id, logo, null);
    if (!subido.ok) return subido;
  }
  revalidar(data.id);
  return { ok: true, id: data.id };
}

async function editar(rivalId: string, formData: FormData): Promise<ResultadoSimple> {
  const actual = await rivalExterno(rivalId);
  if (!actual) return { ok: false, error: "No se encontró el rival." };
  const input = inputDelForm(formData);
  const error = primerError(validarRivalExterno(input));
  if (error) return { ok: false, error };
  const guardado = rivalExternoParaGuardar(input);
  const supabase = await supabaseServidor();
  const { error: errorUpdate } = await supabase
    .from("rival_externo")
    .update({
      nombre: guardado.nombre,
      color_principal: guardado.color_principal,
      color_2: guardado.color_2,
      telefono: guardado.telefono,
      email: guardado.email,
      direccion: guardado.direccion,
      web: guardado.web,
    })
    .eq("id", rivalId);
  if (errorUpdate) return { ok: false, error: MENSAJE_GUARDAR };

  const detalle = await guardarDetalle(rivalId, guardado);
  if (!detalle.ok) return detalle;

  const logo = archivoLogo(formData);
  if (logo) {
    const subido = await guardarLogo(rivalId, logo, actual.logoRuta);
    if (!subido.ok) return subido;
  } else if (texto(formData, "quitarLogo") === "si") {
    const { error: errorLogo } = await supabase
      .from("rival_externo")
      .update({ logo_ruta: null })
      .eq("id", rivalId);
    if (errorLogo) return { ok: false, error: MENSAJE_GUARDAR };
    if (actual.logoRuta) {
      await supabase.storage.from(BUCKET_LOGOS_RIVAL).remove([actual.logoRuta]);
    }
  }
  revalidar(rivalId);
  return { ok: true };
}

export async function crearRivalExternoDelClub(
  clubId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const permiso = await exigirGestionDelClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  return crear(formData, clubId);
}

export async function editarRivalExternoDelClub(
  clubId: string,
  rivalId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestionDelClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const actual = await rivalExterno(rivalId);
  if (!actual) return { ok: false, error: "No se encontró el rival." };
  if (actual.creadoPorClubId !== clubId) {
    return { ok: false, error: "Este rival lo edita el club que lo cargó." };
  }
  return editar(rivalId, formData);
}

export async function crearRivalExternoSuperAdmin(
  formData: FormData,
): Promise<ResultadoConId> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  return crear(formData, null);
}

export async function editarRivalExternoSuperAdmin(
  rivalId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  return editar(rivalId, formData);
}

export async function vincularRivalExterno(
  rivalId: string,
  clubId: string | null,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) return { ok: false, error: "Tenés que ingresar de nuevo." };
  if (!sesion.esSuperAdmin) return { ok: false, error: MENSAJE_VINCULO };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("rival_externo")
    .update({ club_id: clubId })
    .eq("id", rivalId);
  if (error) return { ok: false, error: MENSAJE_GUARDAR };
  revalidar(rivalId);
  return { ok: true };
}
