import "server-only";

import type { AlcanceRol } from "@/dominio/roles";
import type { AsignacionDelAnio, PlantelDelAnio } from "@/dominio/lista-personas";
import { supabaseServidor } from "../supabase-servidor";

export type HechosVinculosDelAnio = {
  planteles: PlantelDelAnio[];
  asignaciones: AsignacionDelAnio[];
};

type FilaDivisionAnio = {
  id: string;
  anio: number;
  division_id: string;
  deporte_id: string;
};

/** Planteles y asignaciones del club para armar los vínculos de la lista. */
export async function hechosVinculosDelAnio(
  clubId: string,
  anio: number,
): Promise<HechosVinculosDelAnio> {
  const supabase = await supabaseServidor();
  const [{ data: anios, error: errorAnios }, { data: asignaciones, error: errorAsignaciones }] =
    await Promise.all([
      supabase
        .from("division_anio")
        .select("id, anio, division_id, deporte_id")
        .eq("club_id", clubId),
      supabase
        .from("asignacion_rol")
        .select("id, persona_id, rol_id, division_anio_id, alta, baja")
        .eq("club_id", clubId),
    ]);
  if (errorAnios) throw errorAnios;
  if (errorAsignaciones) throw errorAsignaciones;

  const filasAnio = (anios ?? []) as FilaDivisionAnio[];
  const anioPorId = new Map(filasAnio.map((fila) => [fila.id, fila]));
  const idsAnioEnCurso = filasAnio.filter((fila) => fila.anio === anio).map((fila) => fila.id);

  const { data: plantel, error: errorPlantel } =
    idsAnioEnCurso.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("plantel_jugador")
          .select("division_anio_id, persona_id")
          .eq("club_id", clubId)
          .in("division_anio_id", idsAnioEnCurso);
  if (errorPlantel) throw errorPlantel;

  const divisionIds = [...new Set(filasAnio.map((fila) => fila.division_id))];
  const deporteIds = [...new Set(filasAnio.map((fila) => fila.deporte_id))];
  const rolIds = [...new Set((asignaciones ?? []).map((fila) => fila.rol_id))];

  const [{ data: divisiones }, { data: deportes }, { data: roles }] = await Promise.all([
    divisionIds.length > 0
      ? supabase.from("division").select("id, nombre").in("id", divisionIds)
      : Promise.resolve({ data: [] as { id: string; nombre: string }[] }),
    deporteIds.length > 0
      ? supabase.from("deporte").select("id, nombre").in("id", deporteIds)
      : Promise.resolve({ data: [] as { id: string; nombre: string }[] }),
    rolIds.length > 0
      ? supabase.from("rol").select("id, nombre, alcance").in("id", rolIds)
      : Promise.resolve({ data: [] as { id: string; nombre: string; alcance: string }[] }),
  ]);

  const divisionPorId = new Map((divisiones ?? []).map((fila) => [fila.id, fila.nombre]));
  const deportePorId = new Map((deportes ?? []).map((fila) => [fila.id, fila.nombre]));
  const rolPorId = new Map(
    (roles ?? []).map((fila) => [
      fila.id,
      { nombre: fila.nombre, alcance: fila.alcance as AlcanceRol },
    ]),
  );

  const planteles: PlantelDelAnio[] = [];
  for (const fila of plantel ?? []) {
    const divisionAnio = anioPorId.get(fila.division_anio_id);
    if (!divisionAnio) continue;
    planteles.push({
      personaId: fila.persona_id,
      divisionAnioId: divisionAnio.id,
      anio: divisionAnio.anio,
      deporteId: divisionAnio.deporte_id,
      deporte: deportePorId.get(divisionAnio.deporte_id) ?? "Deporte",
      divisionId: divisionAnio.division_id,
      division: divisionPorId.get(divisionAnio.division_id) ?? "División",
    });
  }

  const hechosAsignaciones: AsignacionDelAnio[] = [];
  for (const fila of asignaciones ?? []) {
    const rol = rolPorId.get(fila.rol_id);
    const divisionAnio = fila.division_anio_id
      ? anioPorId.get(fila.division_anio_id)
      : undefined;
    hechosAsignaciones.push({
      id: fila.id,
      personaId: fila.persona_id,
      nombreRol: rol?.nombre ?? "Rol",
      alcance: rol?.alcance ?? (fila.division_anio_id ? "division_anio" : "club"),
      divisionAnioId: fila.division_anio_id,
      anio: divisionAnio?.anio ?? null,
      deporteId: divisionAnio?.deporte_id ?? null,
      deporte: divisionAnio
        ? (deportePorId.get(divisionAnio.deporte_id) ?? "Deporte")
        : null,
      divisionId: divisionAnio?.division_id ?? null,
      division: divisionAnio
        ? (divisionPorId.get(divisionAnio.division_id) ?? "División")
        : null,
      alta: fila.alta,
      baja: fila.baja,
    });
  }

  return { planteles, asignaciones: hechosAsignaciones };
}
