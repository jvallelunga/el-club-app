"use server";

import { revalidatePath } from "next/cache";
import {
  BUCKET_LOGOS_TORNEO,
  PERMISO_GESTIONAR_TORNEOS,
  rutaLogoTorneo,
  esTipoBonusOfensivo,
  validarArchivoLogoTorneo,
  validarTorneo,
  type PuntuacionTorneo,
} from "@/dominio/torneo";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import { cargarSesion } from "../consultas/sesion";
import {
  deportesParaTorneoDelClub,
  deportesParaTorneoExterno,
  torneoDelClub,
  torneoExterno,
} from "../consultas/torneos";
import { supabaseServidor } from "../supabase-servidor";
import type { Json } from "../tipos";

const MENSAJE_GUARDAR = "No se pudo guardar el torneo. Probá de nuevo.";
const MENSAJE_BORRAR = "No se pudo borrar el torneo. Probá de nuevo.";
const MENSAJE_SUPER = "Solo el Super Admin arma un torneo de una entidad externa.";

function texto(form: FormData, campo: string): string {
  const valor = form.get(campo);
  return typeof valor === "string" ? valor : "";
}

function entero(form: FormData, campo: string): number {
  const valor = texto(form, campo).trim();
  if (!/^-?\d+$/.test(valor)) return Number.NaN;
  return Number(valor);
}

function archivoLogo(form: FormData): File | null {
  const valor = form.get("logo");
  return valor instanceof File && valor.size > 0 ? valor : null;
}

function puntuacionDelForm(form: FormData): PuntuacionTorneo {
  const tipo = texto(form, "bonusOfensivo");
  const ofensivo = esTipoBonusOfensivo(tipo)
    ? {
        tipo,
        n: entero(form, "bonusOfensivoN"),
        puntos: entero(form, "bonusOfensivoPuntos"),
      }
    : null;
  const defensivoActivo = texto(form, "bonusDefensivo") === "si";
  return {
    ganado: entero(form, "ganado"),
    empate: entero(form, "empate"),
    perdido: entero(form, "perdido"),
    bonusOfensivo: ofensivo,
    bonusDefensivo: defensivoActivo
      ? {
          margen: entero(form, "bonusDefensivoMargen"),
          puntos: entero(form, "bonusDefensivoPuntos"),
        }
      : null,
  };
}

function condicionDelForm(form: FormData): unknown {
  const crudo = texto(form, "condicion");
  if (!crudo) return { conector: "Y", items: [] };
  try {
    return JSON.parse(crudo) as unknown;
  } catch {
    return null;
  }
}

function filaParaGuardar(torneo: {
  nombre: string;
  deporteId: string;
  anio: number;
  condicion: unknown;
  puntuacion: PuntuacionTorneo;
  desempate: string[];
}) {
  const ofensivo = torneo.puntuacion.bonusOfensivo;
  const defensivo = torneo.puntuacion.bonusDefensivo;
  return {
    nombre: torneo.nombre,
    deporte_id: torneo.deporteId,
    anio: torneo.anio,
    condicion: torneo.condicion as Json,
    puntos_ganado: torneo.puntuacion.ganado,
    puntos_empate: torneo.puntuacion.empate,
    puntos_perdido: torneo.puntuacion.perdido,
    bonus_ofensivo_tipo: ofensivo?.tipo ?? null,
    bonus_ofensivo_n: ofensivo?.n ?? null,
    bonus_ofensivo_puntos: ofensivo?.puntos ?? null,
    bonus_defensivo_margen: defensivo?.margen ?? null,
    bonus_defensivo_puntos: defensivo?.puntos ?? null,
    desempate: torneo.desempate,
  };
}

async function slugDelClub(clubId: string): Promise<string | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  return data?.slug ?? null;
}

function revalidarClub(slug: string | null, torneoId?: string) {
  if (!slug) return;
  revalidatePath(`/c/${slug}/torneos`);
  if (torneoId) revalidatePath(`/c/${slug}/torneos/${torneoId}`);
}

function revalidarExterno(torneoId?: string) {
  revalidatePath("/super-admin/torneos");
  if (torneoId) revalidatePath(`/super-admin/torneos/${torneoId}`);
}

async function guardarLogo(params: {
  clubId: string | null;
  torneoId: string;
  archivo: File;
  rutaAnterior: string | null;
}): Promise<ResultadoSimple> {
  const errorArchivo = validarArchivoLogoTorneo(params.archivo.type, params.archivo.size);
  if (errorArchivo) return { ok: false, error: errorArchivo };
  const supabase = await supabaseServidor();
  const ruta = rutaLogoTorneo(params.clubId, params.torneoId, params.archivo.type);
  const { error } = await supabase.storage.from(BUCKET_LOGOS_TORNEO).upload(ruta, params.archivo, {
    contentType: params.archivo.type,
    upsert: true,
  });
  if (error) return { ok: false, error: "No se pudo subir el logo. Probá de nuevo." };
  if (params.rutaAnterior && params.rutaAnterior !== ruta) {
    await supabase.storage.from(BUCKET_LOGOS_TORNEO).remove([params.rutaAnterior]);
  }
  const { error: errorFila } = await supabase
    .from("torneo")
    .update({ logo_ruta: ruta })
    .eq("id", params.torneoId);
  if (errorFila) return { ok: false, error: MENSAJE_GUARDAR };
  return { ok: true };
}

async function quitarLogo(torneoId: string, ruta: string | null): Promise<ResultadoSimple> {
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("torneo").update({ logo_ruta: null }).eq("id", torneoId);
  if (error) return { ok: false, error: MENSAJE_GUARDAR };
  if (ruta) await supabase.storage.from(BUCKET_LOGOS_TORNEO).remove([ruta]);
  return { ok: true };
}

async function exigirClub(clubId: string): Promise<string | null> {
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

export async function crearTorneoDelClub(
  clubId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const permiso = await exigirClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const sesion = await cargarSesion();
  const anioEnCurso = new Date().getFullYear();
  const deportes = await deportesParaTorneoDelClub(clubId);
  const validado = validarTorneo(
    {
      nombre: texto(formData, "nombre"),
      deporteId: texto(formData, "deporteId"),
      anio: entero(formData, "anio"),
      condicion: condicionDelForm(formData),
      puntuacion: puntuacionDelForm(formData),
      desempate: formData.getAll("desempate").filter((v): v is string => typeof v === "string"),
    },
    { anioEnCurso, deportes },
  );
  if (!validado.ok) return validado;

  const logo = archivoLogo(formData);
  if (logo) {
    const errorLogo = validarArchivoLogoTorneo(logo.type, logo.size);
    if (errorLogo) return { ok: false, error: errorLogo };
  }

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .insert({
      club_id: clubId,
      creado_por_usuario_id: sesion?.usuarioId ?? null,
      ...filaParaGuardar(validado.torneo),
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: MENSAJE_GUARDAR };

  if (logo) {
    const subido = await guardarLogo({
      clubId,
      torneoId: data.id,
      archivo: logo,
      rutaAnterior: null,
    });
    if (!subido.ok) return subido;
  }

  revalidarClub(await slugDelClub(clubId), data.id);
  return { ok: true, id: data.id };
}

export async function editarTorneoDelClub(
  clubId: string,
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const anioEnCurso = new Date().getFullYear();
  const actual = await torneoDelClub(clubId, torneoId, anioEnCurso);
  if (!actual) return { ok: false, error: "No se encontró el torneo." };
  const deportes = await deportesParaTorneoDelClub(clubId, actual.deporteId);
  const validado = validarTorneo(
    {
      nombre: texto(formData, "nombre"),
      deporteId: texto(formData, "deporteId"),
      anio: entero(formData, "anio"),
      condicion: condicionDelForm(formData),
      puntuacion: puntuacionDelForm(formData),
      desempate: formData.getAll("desempate").filter((v): v is string => typeof v === "string"),
    },
    {
      anioEnCurso,
      deportes,
      actual: {
        deporteId: actual.deporteId,
        anio: actual.anio,
        divisionesAnioAnotadas: actual.deporteYAnioFijos ? 1 : 0,
      },
    },
  );
  if (!validado.ok) return validado;

  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("torneo")
    .update(filaParaGuardar(validado.torneo))
    .eq("id", torneoId)
    .eq("club_id", clubId);
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };

  const logo = archivoLogo(formData);
  if (logo) {
    const subido = await guardarLogo({
      clubId,
      torneoId,
      archivo: logo,
      rutaAnterior: actual.logoRuta,
    });
    if (!subido.ok) return subido;
  } else if (texto(formData, "quitarLogo") === "si") {
    const quitado = await quitarLogo(torneoId, actual.logoRuta);
    if (!quitado.ok) return quitado;
  }

  revalidarClub(await slugDelClub(clubId), torneoId);
  return { ok: true };
}

export async function borrarTorneoDelClub(
  clubId: string,
  torneoId: string,
): Promise<ResultadoSimple> {
  const permiso = await exigirClub(clubId);
  if (permiso) return { ok: false, error: permiso };
  const anioEnCurso = new Date().getFullYear();
  const actual = await torneoDelClub(clubId, torneoId, anioEnCurso);
  if (!actual) return { ok: false, error: "No se encontró el torneo." };
  if (!actual.puedeBorrar) {
    return {
      ok: false,
      error: actual.soloLectura
        ? "Un torneo de un año anterior se ve y no se edita."
        : "El torneo se borra solo si no hay resultado confirmado ni propuesta pendiente.",
    };
  }
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("torneo").delete().eq("id", torneoId).eq("club_id", clubId);
  if (error) return { ok: false, error: error.message || MENSAJE_BORRAR };
  if (actual.logoRuta) {
    await supabase.storage.from(BUCKET_LOGOS_TORNEO).remove([actual.logoRuta]);
  }
  revalidarClub(await slugDelClub(clubId));
  return { ok: true };
}

export async function crearTorneoExterno(formData: FormData): Promise<ResultadoConId> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const sesion = await cargarSesion();
  const anioEnCurso = new Date().getFullYear();
  const deportes = await deportesParaTorneoExterno();
  const validado = validarTorneo(
    {
      nombre: texto(formData, "nombre"),
      deporteId: texto(formData, "deporteId"),
      anio: entero(formData, "anio"),
      condicion: condicionDelForm(formData),
      puntuacion: puntuacionDelForm(formData),
      desempate: formData.getAll("desempate").filter((v): v is string => typeof v === "string"),
    },
    { anioEnCurso, deportes },
  );
  if (!validado.ok) return validado;

  const logo = archivoLogo(formData);
  if (logo) {
    const errorLogo = validarArchivoLogoTorneo(logo.type, logo.size);
    if (errorLogo) return { ok: false, error: errorLogo };
  }

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .insert({
      club_id: null,
      creado_por_usuario_id: sesion?.usuarioId ?? null,
      ...filaParaGuardar(validado.torneo),
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: MENSAJE_GUARDAR };

  if (logo) {
    const subido = await guardarLogo({
      clubId: null,
      torneoId: data.id,
      archivo: logo,
      rutaAnterior: null,
    });
    if (!subido.ok) return subido;
  }

  revalidarExterno(data.id);
  return { ok: true, id: data.id };
}

export async function editarTorneoExterno(
  torneoId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const anioEnCurso = new Date().getFullYear();
  const actual = await torneoExterno(torneoId, anioEnCurso);
  if (!actual) return { ok: false, error: "No se encontró el torneo." };
  const deportes = await deportesParaTorneoExterno();
  const validado = validarTorneo(
    {
      nombre: texto(formData, "nombre"),
      deporteId: texto(formData, "deporteId"),
      anio: entero(formData, "anio"),
      condicion: condicionDelForm(formData),
      puntuacion: puntuacionDelForm(formData),
      desempate: formData.getAll("desempate").filter((v): v is string => typeof v === "string"),
    },
    {
      anioEnCurso,
      deportes,
      actual: {
        deporteId: actual.deporteId,
        anio: actual.anio,
        divisionesAnioAnotadas: actual.deporteYAnioFijos ? 1 : 0,
      },
    },
  );
  if (!validado.ok) return validado;

  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("torneo")
    .update(filaParaGuardar(validado.torneo))
    .eq("id", torneoId)
    .is("club_id", null);
  if (error) return { ok: false, error: error.message || MENSAJE_GUARDAR };

  const logo = archivoLogo(formData);
  if (logo) {
    const subido = await guardarLogo({
      clubId: null,
      torneoId,
      archivo: logo,
      rutaAnterior: actual.logoRuta,
    });
    if (!subido.ok) return subido;
  } else if (texto(formData, "quitarLogo") === "si") {
    const quitado = await quitarLogo(torneoId, actual.logoRuta);
    if (!quitado.ok) return quitado;
  }

  revalidarExterno(torneoId);
  return { ok: true };
}

export async function borrarTorneoExterno(torneoId: string): Promise<ResultadoSimple> {
  const permiso = await exigirSuperAdmin();
  if (permiso) return { ok: false, error: permiso };
  const anioEnCurso = new Date().getFullYear();
  const actual = await torneoExterno(torneoId, anioEnCurso);
  if (!actual) return { ok: false, error: "No se encontró el torneo." };
  if (!actual.puedeBorrar) {
    return {
      ok: false,
      error: actual.soloLectura
        ? "Un torneo de un año anterior se ve y no se edita."
        : "El torneo se borra solo si no hay resultado confirmado ni propuesta pendiente.",
    };
  }
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("torneo").delete().eq("id", torneoId).is("club_id", null);
  if (error) return { ok: false, error: error.message || MENSAJE_BORRAR };
  if (actual.logoRuta) {
    await supabase.storage.from(BUCKET_LOGOS_TORNEO).remove([actual.logoRuta]);
  }
  revalidarExterno();
  return { ok: true };
}
