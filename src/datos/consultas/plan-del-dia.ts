import "server-only";

import type { ContenidoEnLista } from "@/dominio/contenidos";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import {
  PERMISO_VER_PLAN,
  type DivisionParaArmarPlan,
  type PlanDelDiaEnLista,
  type PlanDelDiaVista,
  type SesionParaArmarPlan,
} from "@/dominio/plan-del-dia";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import type { Resultado } from "@/dominio/resultado";
import { almacenContenidos } from "../almacen-contenidos";
import { almacenPlanDelDia } from "../almacen-plan-del-dia";
import { contenidosDelClub } from "../contenidos";
import { planDeLaSesion, planesDelClub, type PlanDelDiaPersistido } from "../plan-del-dia";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "./exigir-permiso";

async function nombresDeDivisionesAnio(
  clubId: string,
  ids: readonly string[],
): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, division ( nombre )")
    .eq("club_id", clubId)
    .in("id", [...ids]);
  if (error) throw error;
  const nombres: Record<string, string> = {};
  for (const fila of data ?? []) {
    const division = fila.division as { nombre: string } | { nombre: string }[] | null;
    nombres[fila.id] = (Array.isArray(division) ? division[0]?.nombre : division?.nombre) ?? "División";
  }
  return nombres;
}

function aLista(
  plan: PlanDelDiaPersistido,
  nombres: Record<string, string>,
): PlanDelDiaEnLista {
  return {
    id: plan.id,
    fecha: plan.fecha,
    objetivos: plan.cuerpo.objetivos,
    divisiones: plan.vinculos.map((v) => ({
      divisionAnioId: v.divisionAnioId,
      nombre: nombres[v.divisionAnioId] ?? "División",
    })),
  };
}

export async function planesDelClubParaUsuario(
  clubId: string,
): Promise<Resultado<{ planes: PlanDelDiaEnLista[] }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) return { ok: false, error: error ?? "No se pudieron cargar los planes." };
  try {
    const planes = await planesDelClub(
      { clubId, efectivos },
      almacenPlanDelDia(await supabaseServidor()),
    );
    const nombres = await nombresDeDivisionesAnio(
      clubId,
      [...new Set(planes.flatMap((p) => p.vinculos.map((v) => v.divisionAnioId)))],
    );
    return { ok: true, planes: planes.map((p) => aLista(p, nombres)) };
  } catch {
    return { ok: false, error: "No se pudieron cargar los planes. Probá de nuevo." };
  }
}

export async function planDelDiaParaUsuario(
  clubId: string,
  planId: string,
): Promise<Resultado<{ plan: PlanDelDiaVista }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) return { ok: false, error: error ?? "No se pudo cargar el plan." };
  try {
    const almacen = almacenPlanDelDia(await supabaseServidor());
    const plan = await almacen.porId(clubId, planId);
    if (!plan) return { ok: false, error: "Ese plan ya no está." };
    const visibles = await planesDelClub({ clubId, efectivos }, almacen);
    if (!visibles.some((p) => p.id === plan.id)) {
      return { ok: false, error: "No tenés permiso para esta acción." };
    }
    const supabase = await supabaseServidor();
    const sesionIds = plan.vinculos.map((v) => v.sesionId);
    const { data: sesiones, error: errorSes } = await supabase
      .from("sesion_entrenamiento")
      .select("id, hora_inicio, hora_fin")
      .eq("club_id", clubId)
      .in("id", sesionIds);
    if (errorSes) throw errorSes;
    const horario = new Map(
      (sesiones ?? []).map((s) => [
        s.id,
        {
          horaInicio: String(s.hora_inicio).slice(0, 5),
          horaFin: String(s.hora_fin).slice(0, 5),
        },
      ]),
    );
    const nombres = await nombresDeDivisionesAnio(
      clubId,
      plan.vinculos.map((v) => v.divisionAnioId),
    );
    return {
      ok: true,
      plan: {
        id: plan.id,
        fecha: plan.fecha,
        cuerpo: plan.cuerpo,
        vinculos: plan.vinculos.map((v) => ({
          ...v,
          divisionNombre: nombres[v.divisionAnioId] ?? "División",
          horaInicio: horario.get(v.sesionId)?.horaInicio ?? "",
          horaFin: horario.get(v.sesionId)?.horaFin ?? "",
        })),
      },
    };
  } catch {
    return { ok: false, error: "No se pudo cargar el plan. Probá de nuevo." };
  }
}

export async function datosParaArmarPlan(
  clubId: string,
): Promise<
  Resultado<{
    divisiones: DivisionParaArmarPlan[];
    sesiones: SesionParaArmarPlan[];
    contenidos: ContenidoEnLista[];
  }>
> {
    const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: "entrenamientos.gestionar_plan",
    enAlgunAlcance: true,
  });
  if (error || !efectivos) {
    return { ok: false, error: error ?? "No se pudieron cargar las divisiones." };
  }
  try {
    const supabase = await supabaseServidor();
    const { data: divisiones, error: errorDiv } = await supabase
      .from("division")
      .select("id, nombre, deporte_id, archivado_en")
      .eq("club_id", clubId)
      .is("archivado_en", null)
      .order("orden");
    if (errorDiv) throw errorDiv;

    const deporteIds = [...new Set((divisiones ?? []).map((d) => d.deporte_id))];
    const { data: deportes, error: errorDep } =
      deporteIds.length === 0
        ? { data: [], error: null }
        : await supabase.from("deporte").select("id, nombre").in("id", deporteIds);
    if (errorDep) throw errorDep;
    const nombreDeporte = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));

    const { data: anios, error: errorAnios } = await supabase
      .from("division_anio")
      .select("id, division_id")
      .eq("club_id", clubId);
    if (errorAnios) throw errorAnios;
    const divisionPorAnio = new Map((anios ?? []).map((a) => [a.id, a.division_id]));

    const { data: sesiones, error: errorSes } = await supabase
      .from("sesion_entrenamiento")
      .select("id, division_anio_id, fecha, hora_inicio, hora_fin")
      .eq("club_id", clubId);
    if (errorSes) throw errorSes;

    const contenidos = tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_CONTENIDOS)
      ? await contenidosDelClub(clubId, almacenContenidos(supabase))
      : [];

    return {
      ok: true,
      divisiones: (divisiones ?? []).map((d) => ({
        id: d.id,
        nombre: d.nombre,
        deporteNombre: nombreDeporte.get(d.deporte_id) ?? "Deporte",
      })),
      sesiones: (sesiones ?? []).flatMap((s) => {
        const divisionId = divisionPorAnio.get(s.division_anio_id);
        if (!divisionId) return [];
        return [
          {
            id: s.id,
            divisionId,
            fecha: s.fecha,
            horaInicio: String(s.hora_inicio).slice(0, 5),
            horaFin: String(s.hora_fin).slice(0, 5),
          },
        ];
      }),
      contenidos,
    };
  } catch {
    return { ok: false, error: "No se pudieron cargar los datos del plan. Probá de nuevo." };
  }
}

export async function planesPorSesionDeLaDivision(input: {
  clubId: string;
  sesionIds: readonly string[];
}): Promise<Record<string, { id: string; fecha: string }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId: input.clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos || input.sesionIds.length === 0) return {};
  const almacen = almacenPlanDelDia(await supabaseServidor());
  const mapa: Record<string, { id: string; fecha: string }> = {};
  for (const sesionId of input.sesionIds) {
    const plan = await planDeLaSesion(
      { clubId: input.clubId, sesionId, efectivos },
      almacen,
    );
    if (plan) mapa[sesionId] = { id: plan.id, fecha: plan.fecha };
  }
  return mapa;
}
