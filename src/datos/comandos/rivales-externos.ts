"use server";

import { revalidatePath } from "next/cache";
import {
  BUCKET_LOGOS_RIVAL,
  clubNoAfiliadoEditablePor,
  fusionarClubNoAfiliado,
  rutaLogoRival,
  validarArchivoLogoRival,
  validarRivalExterno,
  rivalExternoParaGuardar,
  type EleccionFusion,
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

const MENSAJE_GUARDAR = "No se pudo guardar el club. Probá de nuevo.";
const MENSAJE_SUPER = "Solo el Super Admin hace esto desde su panel.";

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
    ubicacion: texto(form, "ubicacion"),
    redes: jsonCampo<RedSocialInput>(form, "redes"),
    sedes: jsonCampo<SedeInput>(form, "sedes"),
    deporteIds: jsonCampo<string>(form, "deportes"),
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
  revalidatePath("/super-admin/clubes");
  revalidatePath("/super-admin/rivales-externos");
  revalidatePath("/c", "layout");
  if (rivalId) {
    revalidatePath(`/super-admin/clubes/no-afiliados/${rivalId}`);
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

  const { error: errorDeportes } = await supabase
    .from("rival_externo_deporte")
    .delete()
    .eq("rival_id", rivalId);
  if (errorDeportes) return { ok: false, error: MENSAJE_GUARDAR };
  if (guardado.deporteIds.length > 0) {
    const { error } = await supabase.from("rival_externo_deporte").insert(
      guardado.deporteIds.map((deporteId) => ({
        rival_id: rivalId,
        deporte_id: deporteId,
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
      ubicacion: guardado.ubicacion,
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
  if (!actual) return { ok: false, error: "No se encontró el club." };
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
      ubicacion: guardado.ubicacion,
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

export async function crearClubNoAfiliadoEnTorneo(
  clubId: string,
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestionDelClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const supabaseTorneo = await supabaseServidor();
  const { data: torneo, error: errorTorneo } = await supabaseTorneo
    .from("torneo")
    .select("deporte_id, club_id")
    .eq("id", torneoId)
    .maybeSingle();
  if (errorTorneo || !torneo || torneo.club_id !== clubId) {
    return { ok: false, error: "No se encontró el torneo." };
  }
  formData.set("deportes", JSON.stringify([torneo.deporte_id]));
  const creado = await crear(formData, clubId);
  if (!creado.ok) return creado;
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("torneo_rival_externo").insert({
    torneo_id: torneoId,
    rival_externo_id: creado.id,
  });
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };
  revalidatePath(`/c/${clubId}`, "layout");
  revalidatePath("/c", "layout");
  return { ok: true };
}

export async function editarRivalExternoDelClub(
  clubId: string,
  rivalId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirGestionDelClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const actual = await rivalExterno(rivalId);
  if (!actual) return { ok: false, error: "No se encontró el club." };
  if (
    !clubNoAfiliadoEditablePor(actual, { esSuperAdmin: false, clubId })
  ) {
    return {
      ok: false,
      error: "Este club lo edita el Super Admin, o tu club mientras está propuesto.",
    };
  }
  if (!formData.get("deportes")) {
    formData.set("deportes", JSON.stringify(actual.deporteIds));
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

export async function aprobarClubNoAfiliado(
  rivalId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("rival_externo")
    .update({ estado: "aprobado" })
    .eq("id", rivalId)
    .eq("estado", "propuesto");
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };
  revalidar(rivalId);
  return { ok: true };
}

export async function descartarClubNoAfiliado(
  rivalId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc("descartar_club_no_afiliado", {
    p_rival: rivalId,
  });
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };
  revalidar(rivalId);
  return { ok: true };
}

function lado(form: FormData, campo: string): "propuesto" | "existente" {
  return texto(form, campo) === "propuesto" ? "propuesto" : "existente";
}

export async function fusionarClubNoAfiliadoSuperAdmin(
  propuestoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const existenteId = texto(formData, "existenteId");
  if (!existenteId) return { ok: false, error: "Elegí el club existente." };
  const propuesto = await rivalExterno(propuestoId);
  const existente = await rivalExterno(existenteId);
  if (!propuesto || !existente) {
    return { ok: false, error: "No se encontró el club." };
  }
  if (existente.estado !== "aprobado") {
    return { ok: false, error: "Elegí un club no afiliado ya aprobado." };
  }
  const eleccion: EleccionFusion = {
    nombre: lado(formData, "nombre"),
    logo: lado(formData, "logo"),
    colorPrincipal: lado(formData, "colorPrincipal"),
    color2: lado(formData, "color2"),
    telefono: lado(formData, "telefono"),
    email: lado(formData, "email"),
    direccion: lado(formData, "direccion"),
    web: lado(formData, "web"),
    ubicacion: lado(formData, "ubicacion"),
    redes: lado(formData, "redes"),
    sedes: lado(formData, "sedes"),
    deportes: lado(formData, "deportes"),
  };
  fusionarClubNoAfiliado(
    {
      nombre: propuesto.nombre,
      logoRuta: propuesto.logoRuta,
      colorPrincipal: propuesto.colorPrincipal,
      color2: propuesto.color2,
      telefono: propuesto.telefono || null,
      email: propuesto.email || null,
      direccion: propuesto.direccion || null,
      web: propuesto.web || null,
      ubicacion: propuesto.ubicacion || null,
      redes: propuesto.redes,
      sedes: propuesto.sedes,
      deporteIds: propuesto.deporteIds,
    },
    {
      nombre: existente.nombre,
      logoRuta: existente.logoRuta,
      colorPrincipal: existente.colorPrincipal,
      color2: existente.color2,
      telefono: existente.telefono || null,
      email: existente.email || null,
      direccion: existente.direccion || null,
      web: existente.web || null,
      ubicacion: existente.ubicacion || null,
      redes: existente.redes,
      sedes: existente.sedes,
      deporteIds: existente.deporteIds,
    },
    eleccion,
  );
  const supabase = await supabaseServidor();
  const { error } = await supabase.rpc("fusionar_club_no_afiliado", {
    p_propuesto: propuestoId,
    p_existente: existenteId,
    p_eleccion: eleccion,
  });
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };
  revalidar(existenteId);
  return { ok: true };
}
