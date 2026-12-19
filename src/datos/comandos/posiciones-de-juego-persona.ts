"use server";

import { revalidatePath } from "next/cache";
import {
  errorAlQuitarPosicionDeLaPersona,
  errorAlSumarPosicionDeLaPersona,
  PERMISO_GESTIONAR_POSICIONES_DE_JUEGO,
  puedeEditarListaDePosiciones,
} from "@/dominio/posiciones-de-juego-de-la-persona";
import { tienePermiso, type PermisosEfectivos } from "@/dominio/permisos-efectivos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { errorSiFaltaPermiso } from "../consultas/exigir-permiso";
import {
  deportesDondeJugoLaPersona,
  listasDePosicionesDelClub,
  plantelesActualesDelDeporte,
} from "../consultas/posiciones-de-juego-persona";
import { supabaseServidor } from "../supabase-servidor";

async function revalidarClub(clubId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) revalidatePath(`/c/${data.slug}`, "layout");
}

async function deporteEditable(clubId: string, deporteId: string): Promise<boolean> {
  const supabase = await supabaseServidor();
  const [{ data: deporte }, { data: clubDeporte }] = await Promise.all([
    supabase.from("deporte").select("borrado_en").eq("id", deporteId).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("archivado_en")
      .eq("club_id", clubId)
      .eq("deporte_id", deporteId)
      .maybeSingle(),
  ]);
  return Boolean(deporte && deporte.borrado_en === null && clubDeporte && clubDeporte.archivado_en === null);
}

function permisoSobrePersona(params: {
  efectivos: PermisosEfectivos;
  planteles: { personaId: string; divisionAnioId: string }[];
  personaId: string;
}): { permisoClub: boolean; permisoEnDivisionDondeJuega: boolean; enPlantelDelAnioEnCurso: boolean } {
  const deLaPersona = params.planteles.filter((fila) => fila.personaId === params.personaId);
  return {
    permisoClub: tienePermiso(params.efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO),
    permisoEnDivisionDondeJuega: deLaPersona.some((fila) =>
      tienePermiso(
        params.efectivos,
        PERMISO_GESTIONAR_POSICIONES_DE_JUEGO,
        fila.divisionAnioId,
      ),
    ),
    enPlantelDelAnioEnCurso: deLaPersona.length > 0,
  };
}

async function contexto(clubId: string, personaId: string, deporteId: string) {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_GESTIONAR_POSICIONES_DE_JUEGO,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) return { error: error ?? "No tenés permiso para hacer eso.", efectivos: null };

  const anio = new Date().getFullYear();
  const [deportes, editable, planteles, listas] = await Promise.all([
    deportesDondeJugoLaPersona(clubId, personaId),
    deporteEditable(clubId, deporteId),
    plantelesActualesDelDeporte({ clubId, deporteId, anio }),
    listasDePosicionesDelClub(clubId, deporteId),
  ]);
  const alcance = permisoSobrePersona({ efectivos, planteles, personaId });
  if (
    !puedeEditarListaDePosiciones({
      deporteEditable: editable,
      ...alcance,
    })
  ) {
    return { error: "No tenés permiso para editar las posiciones de juego de esta persona.", efectivos };
  }
  return {
    error: null,
    efectivos,
    estuvoEnPlantel: deportes.includes(deporteId),
    deporteEditable: editable,
    lista: listas.find((lista) => lista.personaId === personaId)?.posiciones ?? [],
  };
}

export async function sumarPosicionDeLaPersona(
  clubId: string,
  deporteId: string,
  personaId: string,
  posicionId: string,
): Promise<ResultadoSimple> {
  const ctx = await contexto(clubId, personaId, deporteId);
  if (ctx.error) return { ok: false, error: ctx.error };

  const supabase = await supabaseServidor();
  const { data: posicion, error: errorPos } = await supabase
    .from("posicion_de_juego")
    .select("id, deporte_id, ofrecida")
    .eq("id", posicionId)
    .maybeSingle();
  if (errorPos || !posicion) {
    return { ok: false, error: "Esa posición de juego ya no está." };
  }

  const bloqueo = errorAlSumarPosicionDeLaPersona({
    estuvoEnPlantel: ctx.estuvoEnPlantel === true,
    deporteEditable: ctx.deporteEditable === true,
    ofrecida: posicion.ofrecida,
    yaLaTiene: (ctx.lista ?? []).some((item) => item.id === posicionId),
    mismoDeporte: posicion.deporte_id === deporteId,
  });
  if (bloqueo) return { ok: false, error: bloqueo };

  const { error } = await supabase.from("posicion_de_juego_persona").insert({
    club_id: clubId,
    persona_id: personaId,
    deporte_id: deporteId,
    posicion_id: posicionId,
  });
  if (error) return { ok: false, error: "No se pudo sumar la posición de juego. Probá de nuevo." };

  await revalidarClub(clubId);
  return { ok: true };
}

export async function sumarPosicionDeLaPersonaEnFicha(
  clubId: string,
  personaId: string,
  deporteId: string,
  posicionId: string,
): Promise<ResultadoSimple> {
  return sumarPosicionDeLaPersona(clubId, deporteId, personaId, posicionId);
}

export async function quitarPosicionDeLaPersonaEnFicha(
  clubId: string,
  personaId: string,
  deporteId: string,
  posicionId: string,
): Promise<ResultadoSimple> {
  return quitarPosicionDeLaPersona(clubId, deporteId, personaId, posicionId);
}

export async function quitarPosicionDeLaPersona(
  clubId: string,
  deporteId: string,
  personaId: string,
  posicionId: string,
): Promise<ResultadoSimple> {
  const ctx = await contexto(clubId, personaId, deporteId);
  if (ctx.error) return { ok: false, error: ctx.error };

  const bloqueo = errorAlQuitarPosicionDeLaPersona({
    estuvoEnPlantel: ctx.estuvoEnPlantel === true,
    deporteEditable: ctx.deporteEditable === true,
    laTiene: (ctx.lista ?? []).some((item) => item.id === posicionId),
  });
  if (bloqueo) return { ok: false, error: bloqueo };

  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("posicion_de_juego_persona")
    .delete()
    .eq("club_id", clubId)
    .eq("persona_id", personaId)
    .eq("posicion_id", posicionId);
  if (error) return { ok: false, error: "No se pudo quitar la posición de juego. Probá de nuevo." };

  await revalidarClub(clubId);
  return { ok: true };
}
