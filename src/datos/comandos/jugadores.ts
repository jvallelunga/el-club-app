"use server";

import { revalidatePath } from "next/cache";
import {
  condicionEfectiva,
  CONDICION_VACIA,
  validarCondicion,
  type Condicion,
  type Sexo,
} from "@/dominio/condicion";
import { errorAlAnotar, personaDelSocio } from "@/dominio/jugadores";
import { errorSiNoPuedeAdministrarJugadores } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

/** Violación de unicidad: el socio ya estaba anotado. */
const YA_ESTABA = "23505";
/** Lo rechaza la RLS: deporte borrado, sin permiso, etc. */
const RECHAZADO_POR_RLS = "42501";

async function revalidar(clubId: string, deporteId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes`);
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/jugadores`);
  }
}

function sexoGuardado(valor: string): Sexo {
  if (valor === "M" || valor === "F") return valor;
  throw new Error("Sexo de socio desconocido.");
}

async function deporteParaAnotar(
  deporteId: string,
): Promise<{ condicion: Condicion; borrado: boolean } | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("deporte")
    .select("condicion, borrado_en")
    .eq("id", deporteId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const validacion = validarCondicion(data.condicion);
  return {
    condicion: validacion.ok ? validacion.condicion : CONDICION_VACIA,
    borrado: data.borrado_en !== null,
  };
}

async function condicionDelClub(clubId: string, deporteId: string): Promise<Condicion | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("condicion")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const validacion = validarCondicion(data.condicion);
  return validacion.ok ? validacion.condicion : CONDICION_VACIA;
}

/**
 * Anota un socio como jugador del deporte. Tiene que cumplir la condición
 * efectiva (deporte Y club) y no estar ya anotado.
 */
export async function anotarJugador(
  clubId: string,
  deporteId: string,
  socioId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarJugadores(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const [{ data: socio, error: errorSocio }, deporte, condicionClub] = await Promise.all([
    supabase
      .from("socio")
      .select("id, nacimiento, sexo")
      .eq("id", socioId)
      .eq("club_id", clubId)
      .maybeSingle(),
    deporteParaAnotar(deporteId),
    condicionDelClub(clubId, deporteId),
  ]);
  if (errorSocio) return { ok: false, error: "No se pudo leer el socio. Probá de nuevo." };
  if (!socio) return { ok: false, error: "Ese socio no está en el club." };
  if (!deporte) return { ok: false, error: "Ese deporte no está en el catálogo." };
  if (!condicionClub) return { ok: false, error: "Ese deporte no está en el club." };

  const { data: yaAnotado, error: errorYa } = await supabase
    .from("jugador")
    .select("socio_id")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .eq("socio_id", socioId)
    .maybeSingle();
  if (errorYa) return { ok: false, error: "No se pudo verificar el listado. Probá de nuevo." };

  const rechazo = errorAlAnotar({
    efectiva: condicionEfectiva(deporte.condicion, condicionClub),
    persona: personaDelSocio({
      sexo: sexoGuardado(socio.sexo),
      nacimiento: socio.nacimiento,
    }),
    anioActual: new Date().getFullYear(),
    yaAnotado: yaAnotado !== null,
    deporteBorrado: deporte.borrado,
  });
  if (rechazo) return { ok: false, error: rechazo };

  const { error } = await supabase.from("jugador").insert({
    club_id: clubId,
    deporte_id: deporteId,
    socio_id: socioId,
  });
  if (error) {
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ese socio ya está anotado en este deporte." };
    }
    if (error.code === RECHAZADO_POR_RLS) {
      return { ok: false, error: "No se puede anotar en ese deporte." };
    }
    return { ok: false, error: "No se pudo anotar al jugador. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/** Saca al socio del deporte. Sigue siendo socio; deja de ser jugador solo si no le queda otro. */
export async function sacarJugador(
  clubId: string,
  deporteId: string,
  socioId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarJugadores(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("jugador")
    .delete()
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .eq("socio_id", socioId)
    .select("socio_id");
  if (error) return { ok: false, error: "No se pudo sacar al jugador. Probá de nuevo." };
  if (!data?.length) return { ok: false, error: "Ese socio ya no estaba anotado en este deporte." };

  await revalidar(clubId, deporteId);
  return { ok: true };
}
