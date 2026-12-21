"use server";

import { revalidatePath } from "next/cache";
import { resolucionAlRetirar } from "@/dominio/archivado";
import {
  MENSAJE_SOLO_SUPER_ADMIN_HABILITA_DEPORTES,
  puedeHabilitarDeportesDelClub,
} from "@/dominio/deportes";
import type { ResultadoSimple } from "@/dominio/resultado";
import { cargarSesion } from "../consultas/sesion";
import { conteosDeDeporte } from "../consultas/historial";
import { supabaseServidor } from "../supabase-servidor";

/** Violación de unicidad de Postgres: el club ya tenía el deporte. */
const YA_ESTABA = "23505";
/** Lo rechaza la RLS: el deporte está borrado del catálogo (o no existe). */
const RECHAZADO_POR_RLS = "42501";

async function errorSiNoEsSuperAdmin(): Promise<string | null> {
  const sesion = await cargarSesion();
  if (!puedeHabilitarDeportesDelClub(sesion?.esSuperAdmin === true)) {
    return MENSAJE_SOLO_SUPER_ADMIN_HABILITA_DEPORTES;
  }
  return null;
}

async function revalidar(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes`);
    revalidatePath(`/super-admin/clubes/${data.slug}`);
  }
  revalidatePath("/super-admin/deportes");
  revalidatePath("/super-admin/clubes");
}

export async function sumarDeporteAlClub(
  clubId: string,
  deporteId: string,
): Promise<ResultadoSimple> {
  const error = await errorSiNoEsSuperAdmin();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const { error: errorBase } = await supabase
    .from("club_deporte")
    .insert({ club_id: clubId, deporte_id: deporteId });
  if (errorBase && errorBase.code !== YA_ESTABA) {
    if (errorBase.code === RECHAZADO_POR_RLS) {
      return { ok: false, error: "Ese deporte ya no está en el catálogo." };
    }
    return { ok: false, error: "No se pudo habilitar el deporte. Probá de nuevo." };
  }

  await revalidar(clubId);
  return { ok: true };
}

/**
 * Quita el deporte del club. Si ya tuvo plantel, lo archiva y conserva el
 * historial. Si nunca tuvo jugadores ni staff, borra la fila y sus actividades.
 */
export async function quitarDeporteDelClub(
  clubId: string,
  deporteId: string,
): Promise<ResultadoSimple> {
  const error = await errorSiNoEsSuperAdmin();
  if (error) return { ok: false, error };

  const supabase = await supabaseServidor();
  const actual = await supabase
    .from("club_deporte")
    .select("archivado_en")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (actual.error) {
    return { ok: false, error: "No se pudo quitar el deporte. Probá de nuevo." };
  }
  if (!actual.data) return { ok: false, error: "Ese deporte ya no estaba en el club." };
  if (actual.data.archivado_en) {
    return { ok: false, error: "Ese deporte ya está archivado." };
  }

  if (resolucionAlRetirar(await conteosDeDeporte(clubId, deporteId)) === "archivar") {
    const { data, error: errorBase } = await supabase
      .from("club_deporte")
      .update({ archivado_en: new Date().toISOString() })
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .is("archivado_en", null)
      .select("deporte_id");
    if (errorBase) return { ok: false, error: "No se pudo archivar el deporte. Probá de nuevo." };
    if (!data?.length) return { ok: false, error: "Ese deporte ya no estaba en el club." };
    await revalidar(clubId);
    return { ok: true };
  }

  const { data, error: errorBase } = await supabase
    .from("club_deporte")
    .delete()
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .select("deporte_id");
  if (errorBase) {
    return { ok: false, error: "No se pudo quitar el deporte. Probá de nuevo." };
  }
  if (!data?.length) {
    return { ok: false, error: "Ese deporte ya no estaba en el club." };
  }

  await revalidar(clubId);
  return { ok: true };
}
