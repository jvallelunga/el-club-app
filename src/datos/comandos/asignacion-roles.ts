"use server";

import { revalidatePath } from "next/cache";
import { almacenAsignacionRoles } from "../almacen-asignacion-roles";
import {
  asignarRolPersona,
  habilitarAccesoPersona,
  revocarAccesoPersona,
  revocarAsignacionPersona,
} from "../asignacion-roles";
import { enviarMagicLinkIngreso } from "../enviar-link-ingreso";
import { origenDePeticion } from "../origen-peticion";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import { fechaHoyIso } from "@/dominio/asignacion-roles";
import { emailValido, normalizarEmail } from "@/dominio/email";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";

async function revalidar(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/socios`);
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/deportes`, "layout");
  }
}

export async function asignarRol(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoConId> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.asignar_revocar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }
  const supabase = await supabaseServidor();
  const resultado = await asignarRolPersona(
    {
      clubId,
      personaId,
      rolId: String(formData.get("rolId") ?? ""),
      divisionAnioId: String(formData.get("divisionAnioId") ?? "") || null,
      alta: String(formData.get("alta") ?? ""),
      actorUsuarioId: sesion.usuarioId,
    },
    almacenAsignacionRoles(supabase),
  );
  if (resultado.ok) await revalidar(clubId);
  return resultado;
}

export async function revocarAsignacion(
  clubId: string,
  personaId: string,
  asignacionId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.asignar_revocar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }
  const supabase = await supabaseServidor();
  const resultado = await revocarAsignacionPersona(
    {
      clubId,
      personaId,
      asignacionId,
      baja: String(formData.get("baja") ?? fechaHoyIso()),
      actorUsuarioId: sesion.usuarioId,
    },
    almacenAsignacionRoles(supabase),
  );
  if (resultado.ok) await revalidar(clubId);
  return resultado;
}

export async function habilitarAcceso(
  clubId: string,
  personaId: string,
  formData: FormData,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }
  const email = normalizarEmail(String(formData.get("email") ?? ""));
  if (email && !emailValido(email)) {
    return { ok: false, error: "El email no es válido." };
  }
  const supabase = await supabaseServidor();
  if (email) {
    await supabase.from("persona").update({ email }).eq("id", personaId).eq("club_id", clubId);
  }
  const resultado = await habilitarAccesoPersona(
    {
      clubId,
      personaId,
      email,
      actorUsuarioId: sesion.usuarioId,
    },
    almacenAsignacionRoles(supabase),
  );
  if (!resultado.ok) return resultado;

  const slug = (await supabase.from("club").select("slug").eq("id", clubId).maybeSingle()).data
    ?.slug;
  const origen = await origenDePeticion();
  if (resultado.email && origen && slug) {
    await enviarMagicLinkIngreso(resultado.email, {
      origen,
      siguiente: `/c/${slug}`,
    });
  }
  await revalidar(clubId);
  return { ok: true };
}

export async function revocarAcceso(
  clubId: string,
  personaId: string,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }
  const supabase = await supabaseServidor();
  const resultado = await revocarAccesoPersona(
    { clubId, personaId, actorUsuarioId: sesion.usuarioId },
    almacenAsignacionRoles(supabase),
  );
  if (resultado.ok) await revalidar(clubId);
  return resultado;
}
