"use server";

import { revalidatePath } from "next/cache";
import { CONDICION_VACIA, validarCondicion, type Condicion } from "@/dominio/condicion";
import { errorSiNoPuedeAdministrarDivisiones } from "@/dominio/permisos";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { cargarSesion } from "../consultas/sesion";
import { abrirDivisionAnio, type ResultadoAbrirDivisionAnio } from "../division-anio";
import { supabaseServidor } from "../supabase-servidor";

function condicionGuardada(valor: unknown): Condicion {
  const validacion = validarCondicion(valor);
  return validacion.ok ? validacion.condicion : CONDICION_VACIA;
}

/**
 * Abre la división-año de ese año calendario. Si no existía, la crea vacía.
 * Los candidatos salen de la condición efectiva evaluada en ese año.
 */
export async function abrirDivisionAnioDelClub(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<ResultadoAbrirDivisionAnio> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const [division, deporte, clubDeporte] = await Promise.all([
    supabase
      .from("division")
      .select("condicion")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase.from("deporte").select("condicion").eq("id", deporteId).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("condicion")
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
  ]);
  if (division.error || deporte.error || clubDeporte.error) {
    return { ok: false, error: "No se pudo abrir el año. Probá de nuevo." };
  }
  if (!division.data) return { ok: false, error: "Esa división ya no está en el deporte." };
  if (!deporte.data || !clubDeporte.data) {
    return { ok: false, error: "Ese deporte no está en el club." };
  }

  try {
    const abierta = await abrirDivisionAnio(
      {
        division: { id: divisionId, clubId, deporteId },
        anio,
        anioEnCurso: new Date().getFullYear(),
        condicionDeporte: condicionGuardada(deporte.data.condicion),
        condicionClub: condicionGuardada(clubDeporte.data.condicion),
        condicionDivision: condicionGuardada(division.data.condicion),
      },
      almacenDivisionAnio(supabase),
    );
    if (!abierta.ok) return abierta;

    const { data: club } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
    if (club?.slug) {
      revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones`);
      revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones/${divisionId}`);
    }
    return abierta;
  } catch {
    return { ok: false, error: "No se pudo abrir el año. Probá de nuevo." };
  }
}
