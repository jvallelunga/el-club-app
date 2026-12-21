"use server";

import { revalidatePath } from "next/cache";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { SeleccionRolSimulacion } from "@/dominio/simulacion";
import { cargarSesion } from "../consultas/sesion";
import {
  etiquetasDaDelClub,
  jarSimulacionCookie,
  personasConRolesActivosParaSimular,
  rolesParaSimular,
} from "../consultas/simulacion";
import {
  activarSimulacionPersona,
  activarSimulacionRoles,
  salirDeSimulacion,
} from "../simulacion";

function revalidarClub(slug: string) {
  revalidatePath(`/c/${slug}`, "layout");
}

export async function simularPersonaDelClub(input: {
  clubId: string;
  slug: string;
  personaId: string;
}): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  const personas = await personasConRolesActivosParaSimular(input.clubId);
  const persona = personas.find((p) => p.id === input.personaId);
  if (!persona) {
    return { ok: false, error: "No se encontró esa persona con roles activos." };
  }
  const jar = await jarSimulacionCookie();
  const r = await activarSimulacionPersona(
    { sesion, clubId: input.clubId, persona },
    jar,
  );
  if (r.ok) revalidarClub(input.slug);
  return r;
}

export async function simularCombinacionDeRoles(input: {
  clubId: string;
  slug: string;
  selecciones: { rolId: string; divisionAnioIds: string[] }[];
}): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  const [catalogo, etiquetasDa] = await Promise.all([
    rolesParaSimular(input.clubId),
    etiquetasDaDelClub(input.clubId),
  ]);
  const porId = new Map(catalogo.map((r) => [r.id, r]));
  const selecciones: SeleccionRolSimulacion[] = [];
  for (const sel of input.selecciones) {
    const rol = porId.get(sel.rolId);
    if (!rol) {
      return { ok: false, error: "Elegí roles del catálogo." };
    }
    selecciones.push({
      rol,
      divisionAnioIds: sel.divisionAnioIds,
    });
  }
  const jar = await jarSimulacionCookie();
  const r = await activarSimulacionRoles(
    { sesion, clubId: input.clubId, selecciones, etiquetasDa },
    jar,
  );
  if (r.ok) revalidarClub(input.slug);
  return r;
}

export async function salirDeSimulacionDelClub(input: {
  slug: string;
}): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  const jar = await jarSimulacionCookie();
  const r = await salirDeSimulacion({ sesion }, jar);
  if (r.ok) revalidarClub(input.slug);
  return r;
}
