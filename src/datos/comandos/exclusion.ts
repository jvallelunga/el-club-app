"use server";

import { revalidatePath } from "next/cache";
import { errorSiNoPuedeAdministrarDivisiones } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenExclusion } from "../almacen-exclusion";
import { cargarSesion } from "../consultas/sesion";
import { excluirJugador, reincorporarJugador } from "../exclusion";
import { supabaseServidor } from "../supabase-servidor";

type Contexto =
  | { ok: false; error: string }
  | { ok: true; divisionAnioId: string; anioEnCurso: number };

async function contextoParaExcluir(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<Contexto> {
  const permiso = errorSiNoPuedeAdministrarDivisiones(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const [division, deporte, clubDeporte, divisionAnio] = await Promise.all([
    supabase
      .from("division")
      .select("id")
      .eq("id", divisionId)
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase.from("deporte").select("id").eq("id", deporteId).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("deporte_id")
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
    supabase
      .from("division_anio")
      .select("id")
      .eq("division_id", divisionId)
      .eq("club_id", clubId)
      .eq("anio", anio)
      .maybeSingle(),
  ]);
  if (division.error || deporte.error || clubDeporte.error || divisionAnio.error) {
    return { ok: false, error: "No se pudo actualizar la exclusión. Probá de nuevo." };
  }
  if (!division.data) return { ok: false, error: "Esa división ya no está en el deporte." };
  if (!deporte.data || !clubDeporte.data) {
    return { ok: false, error: "Ese deporte no está en el club." };
  }
  if (!divisionAnio.data) {
    return { ok: false, error: "Abrí el año de nuevo antes de cambiar la exclusión." };
  }

  return {
    ok: true,
    divisionAnioId: divisionAnio.data.id,
    anioEnCurso: new Date().getFullYear(),
  };
}

async function revalidarDivision(clubId: string, deporteId: string, divisionId: string) {
  const supabase = await supabaseServidor();
  const { data: club } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (!club?.slug) return;
  revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones`);
  revalidatePath(`/c/${club.slug}/deportes/${deporteId}/divisiones/${divisionId}`);
}

/** Excluye a quien está en el plantel. Pide motivo y lo saca de los candidatos. */
export async function excluirDelPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  socioId: string,
  motivo: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaExcluir(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await excluirJugador(
      {
        divisionAnioId: contexto.divisionAnioId,
        clubId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        socioId,
        motivo,
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    if (resultado.ok) await revalidarDivision(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo excluir. Probá de nuevo." };
  }
}

/** Lo vuelve al plantel y deja de estar excluido. Si no cumple, queda en conflicto. */
export async function reincorporarAlPlantelDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  socioId: string,
): Promise<ResultadoSimple> {
  const contexto = await contextoParaExcluir(clubId, deporteId, divisionId, anio);
  if (!contexto.ok) return contexto;

  try {
    const supabase = await supabaseServidor();
    const resultado = await reincorporarJugador(
      {
        divisionAnioId: contexto.divisionAnioId,
        divisionId,
        clubId,
        anio,
        anioEnCurso: contexto.anioEnCurso,
        socioId,
      },
      almacenDivisionAnio(supabase),
      almacenExclusion(supabase),
    );
    if (resultado.ok) await revalidarDivision(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo reincorporar. Probá de nuevo." };
  }
}
