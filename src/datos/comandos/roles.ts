"use server";

import { revalidatePath } from "next/cache";
import { errorSiNoPuedeAdministrarRolesDelClub } from "@/dominio/permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  errorAlEliminarRol,
  errorAlModificarRolFijo,
  esAlcanceRol,
  rolParaGuardar,
  validarRol,
  type AlcanceRol,
  type RolInput,
} from "@/dominio/roles";
import {
  asignacionesActivasDelRol,
  listarRoles,
} from "../consultas/roles";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

const NOMBRE_REPETIDO = "23505";

function textoForm(formData: FormData, clave: string): string {
  const valor = formData.get(clave);
  return typeof valor === "string" ? valor : "";
}

function permisosDesdeForm(formData: FormData): string[] {
  const valores = formData.getAll("permisos");
  return valores.filter((v): v is string => typeof v === "string" && v.length > 0);
}

function rolDesdeForm(formData: FormData): RolInput {
  const alcanceRaw = textoForm(formData, "alcance");
  return {
    nombre: textoForm(formData, "nombre"),
    descripcion: textoForm(formData, "descripcion"),
    alcance: (esAlcanceRol(alcanceRaw) ? alcanceRaw : "") as AlcanceRol,
    permisos: permisosDesdeForm(formData),
  };
}

function primerMensaje(
  errores: Record<string, string | undefined>,
): string | undefined {
  return Object.values(errores).find((valor): valor is string => Boolean(valor));
}

async function errorDePermiso(clubId: string): Promise<string | null> {
  return errorSiNoPuedeAdministrarRolesDelClub(await cargarSesion(), clubId);
}

async function revalidarRolesDelClub(clubId: string): Promise<void> {
  const supabase = await supabaseServidor();
  const { data: club } = await supabase
    .from("club")
    .select("slug")
    .eq("id", clubId)
    .maybeSingle();
  if (club) revalidatePath(`/c/${club.slug}/club/accesos`);
}

export async function crearRol(
  clubId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const error = await errorDePermiso(clubId);
  if (error) return { ok: false, error };

  const input = rolDesdeForm(formData);
  const existentes = (await listarRoles(clubId)).map((r) => r.nombre);
  const mensaje = primerMensaje(validarRol(input, { nombresExistentes: existentes }));
  if (mensaje) return { ok: false, error: mensaje };

  const supabase = await supabaseServidor();
  const { data, error: errorBase } = await supabase
    .from("rol")
    .insert({ ...rolParaGuardar(input), club_id: clubId })
    .select("id")
    .single();
  if (errorBase || !data) {
    if (errorBase?.code === NOMBRE_REPETIDO) {
      return { ok: false, error: "Ya hay un rol con ese nombre." };
    }
    return { ok: false, error: errorBase?.message ?? "No se pudo crear el rol. Probá de nuevo." };
  }

  await revalidarRolesDelClub(clubId);
  return { ok: true, id: data.id };
}

export async function editarRol(
  clubId: string,
  rolId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso(clubId);
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const { data: actual, error: errorLectura } = await supabase
    .from("rol")
    .select("id, nombre, fijo, club_id")
    .eq("id", rolId)
    .maybeSingle();
  if (errorLectura || !actual || actual.club_id !== clubId) {
    return { ok: false, error: "No se encontró ese rol." };
  }
  const fijo = errorAlModificarRolFijo({ fijo: actual.fijo });
  if (fijo) return { ok: false, error: fijo };

  const input = rolDesdeForm(formData);
  const existentes = (await listarRoles(clubId)).map((r) => r.nombre);
  const mensaje = primerMensaje(
    validarRol(input, {
      nombresExistentes: existentes,
      excluirNombre: actual.nombre,
    }),
  );
  if (mensaje) return { ok: false, error: mensaje };

  const { data, error: errorBase } = await supabase
    .from("rol")
    .update({ ...rolParaGuardar(input), actualizado_en: new Date().toISOString() })
    .eq("id", rolId)
    .eq("club_id", clubId)
    .eq("fijo", false)
    .select("id");
  if (errorBase) {
    if (errorBase.code === NOMBRE_REPETIDO) {
      return { ok: false, error: "Ya hay un rol con ese nombre." };
    }
    return { ok: false, error: errorBase.message || "No se pudo guardar el rol. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "No se pudo guardar el rol. Probá de nuevo." };
  }

  await revalidarRolesDelClub(clubId);
  return { ok: true };
}

export async function eliminarRol(
  clubId: string,
  rolId: string,
): Promise<ResultadoSimple> {
  const error = await errorDePermiso(clubId);
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const { data: actual, error: errorLectura } = await supabase
    .from("rol")
    .select("id, fijo, club_id")
    .eq("id", rolId)
    .maybeSingle();
  if (errorLectura || !actual || actual.club_id !== clubId) {
    return { ok: false, error: "No se encontró ese rol." };
  }

  const asignaciones = await asignacionesActivasDelRol(rolId);
  const bloqueo = errorAlEliminarRol({
    fijo: actual.fijo,
    asignacionesActivas: asignaciones,
  });
  if (bloqueo) return { ok: false, error: bloqueo };

  const { data, error: errorBase } = await supabase
    .from("rol")
    .delete()
    .eq("id", rolId)
    .eq("club_id", clubId)
    .eq("fijo", false)
    .select("id");
  if (errorBase) {
    return { ok: false, error: errorBase.message || "No se pudo eliminar el rol. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "No se pudo eliminar el rol. Probá de nuevo." };
  }

  await revalidarRolesDelClub(clubId);
  return { ok: true };
}
