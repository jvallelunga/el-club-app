import "server-only";

import type { JugadoresPorDeporte } from "@/dominio/deportes";
import {
  cantidadJugadoresPorDeporte,
  vinculosDelPlantelEnElAnio,
  type ParticipacionEnPlantel,
} from "@/dominio/jugadores";
import { supabaseServidor } from "../supabase-servidor";
import { sexoGuardado } from "./socios";

type FilaDivisionAnio = {
  id: string;
  deporte_id: string;
  anio: number;
  division_id: string;
};

/**
 * Planteles del club. Con deporte y año, solo esa división-año. La unión la
 * arma el dominio: un socio en dos divisiones es un jugador de ese deporte.
 */
export async function participacionesEnPlantelDelClub(
  clubId: string,
  filtro?: { deporteId?: string; anio?: number },
): Promise<ParticipacionEnPlantel[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase
    .from("division_anio")
    .select("id, deporte_id, anio, division_id")
    .eq("club_id", clubId);
  if (filtro?.deporteId) consulta = consulta.eq("deporte_id", filtro.deporteId);
  if (filtro?.anio !== undefined) consulta = consulta.eq("anio", filtro.anio);

  const { data: anios, error: errorAnios } = await consulta;
  if (errorAnios) throw errorAnios;
  return participacionesDe(anios ?? [], clubId);
}

async function participacionesDe(
  anios: FilaDivisionAnio[],
  clubId: string,
): Promise<ParticipacionEnPlantel[]> {
  if (anios.length === 0) return [];

  const supabase = await supabaseServidor();
  const anioIds = anios.map((fila) => fila.id);
  const divisionIds = [...new Set(anios.map((fila) => fila.division_id))];

  const { data: plantel, error: errorPlantel } = await supabase
    .from("plantel_jugador")
    .select("division_anio_id, persona_id")
    .eq("club_id", clubId)
    .in("division_anio_id", anioIds);
  if (errorPlantel) throw errorPlantel;
  if (!plantel?.length) return [];

  const personaIds = [...new Set(plantel.map((fila) => fila.persona_id))];
  const [{ data: divisiones, error: errorDivisiones }, { data: socios, error: errorSocios }] =
    await Promise.all([
      supabase.from("division").select("id, nombre").in("id", divisionIds),
      supabase
        .from("persona")
        .select("id, nombre, apellido, nacimiento, sexo")
        .in("id", personaIds),
    ]);
  if (errorDivisiones) throw errorDivisiones;
  if (errorSocios) throw errorSocios;

  const anioPorId = new Map(anios.map((fila) => [fila.id, fila]));
  const divisionPorId = new Map((divisiones ?? []).map((fila) => [fila.id, fila.nombre]));
  const socioPorId = new Map((socios ?? []).map((fila) => [fila.id, fila]));

  const participaciones: ParticipacionEnPlantel[] = [];
  for (const fila of plantel) {
    const anio = anioPorId.get(fila.division_anio_id);
    const socio = socioPorId.get(fila.persona_id);
    const division = anio ? divisionPorId.get(anio.division_id) : undefined;
    if (!anio || !socio || !division) continue;
    participaciones.push({
      personaId: socio.id,
      nombre: socio.nombre,
      apellido: socio.apellido,
      nacimiento: socio.nacimiento,
      sexo: sexoGuardado(socio.sexo),
      deporteId: anio.deporte_id,
      anio: anio.anio,
      division,
    });
  }
  return participaciones;
}

/**
 * Cuántos jugadores hay en cada deporte (todos los clubes), para el «Uso» del
 * catálogo. Solo el plantel del año calendario en curso: un año anterior no
 * cuenta. Un socio en varios planteles del mismo deporte cuenta una vez.
 * Solo tiene sentido para el Super Admin: a un Admin la RLS le muestra los de
 * su club.
 */
export async function jugadoresPorDeporte(): Promise<JugadoresPorDeporte> {
  const supabase = await supabaseServidor();
  const [{ data: anios, error: errorAnios }, { data: plantel, error: errorPlantel }] =
    await Promise.all([
      supabase.from("division_anio").select("id, deporte_id, anio"),
      supabase.from("plantel_jugador").select("division_anio_id, persona_id"),
    ]);
  if (errorAnios) throw errorAnios;
  if (errorPlantel) throw errorPlantel;

  return cantidadJugadoresPorDeporte(
    vinculosDelPlantelEnElAnio(
      (anios ?? []).map((fila) => ({
        id: fila.id,
        deporteId: fila.deporte_id,
        anio: fila.anio,
      })),
      (plantel ?? []).map((fila) => ({
        divisionAnioId: fila.division_anio_id,
        personaId: fila.persona_id,
      })),
      new Date().getFullYear(),
    ),
  );
}
