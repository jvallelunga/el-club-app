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
import {
  ambitosConGestionDelActor,
  jerarquiaAsignacionDelClub,
} from "../consultas/asignacion-roles";
import {
  errorSiNoPuedeAsignarEnNivel,
  fechaHoyIso,
  type AmbitoAsignacion,
} from "@/dominio/asignacion-roles";
import { puedeAdministrarClub, type SesionApp } from "@/dominio/permisos";
import type { AlcanceRol } from "@/dominio/roles";
import { emailValido, normalizarEmail } from "@/dominio/email";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";

async function errorSiActorFueraDeNivel(
  sesion: SesionApp,
  clubId: string,
  objetivo: AmbitoAsignacion,
): Promise<string | null> {
  const [ambitosConGestion, jerarquia] = await Promise.all([
    ambitosConGestionDelActor(clubId, sesion.usuarioId),
    jerarquiaAsignacionDelClub(clubId),
  ]);
  return errorSiNoPuedeAsignarEnNivel({
    administraElClub: puedeAdministrarClub(sesion, clubId),
    ambitosConGestion,
    objetivo,
    jerarquia,
  });
}

async function revalidar(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/personas`);
    revalidatePath(`/c/${data.slug}/socios`);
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
  const rolId = String(formData.get("rolId") ?? "");
  const { data: rol } = await supabase
    .from("rol")
    .select("alcance")
    .eq("id", rolId)
    .maybeSingle();
  const objetivo: AmbitoAsignacion = {
    alcance: (rol?.alcance as AlcanceRol) ?? "club",
    deporteId: String(formData.get("deporteId") ?? "") || null,
    actividadId: String(formData.get("actividadId") ?? "") || null,
    divisionAnioId: String(formData.get("divisionAnioId") ?? "") || null,
  };
  const fuera = await errorSiActorFueraDeNivel(sesion, clubId, objetivo);
  if (fuera) return { ok: false, error: fuera };

  const resultado = await asignarRolPersona(
    {
      clubId,
      personaId,
      rolId,
      divisionAnioId: objetivo.divisionAnioId,
      deporteId: objetivo.deporteId,
      actividadId: objetivo.actividadId,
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
  const { data: asignacion } = await supabase
    .from("asignacion_rol")
    .select("rol_id, deporte_id, actividad_id, division_anio_id, rol:rol_id (alcance)")
    .eq("id", asignacionId)
    .eq("club_id", clubId)
    .maybeSingle();
  const rolAsignado = asignacion?.rol;
  const alcance =
    rolAsignado && !Array.isArray(rolAsignado)
      ? (rolAsignado.alcance as AlcanceRol)
      : "club";
  const fuera = await errorSiActorFueraDeNivel(sesion, clubId, {
    alcance,
    deporteId: asignacion?.deporte_id ?? null,
    actividadId: asignacion?.actividad_id ?? null,
    divisionAnioId: asignacion?.division_anio_id ?? null,
  });
  if (fuera) return { ok: false, error: fuera };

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
