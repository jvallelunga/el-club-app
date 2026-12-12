import "server-only";

import {
  eventosQueArchivan,
  exclusionCuentaComoHistorial,
  type ConteosDePlantel,
} from "@/dominio/archivado";
import {
  historialEnFicha,
  type EventoHistorial,
  type FichaHistorial,
} from "@/dominio/historial-socio";
import { eventosDelClub } from "../almacen-historial-socio";
import { supabaseServidor } from "../supabase-servidor";

function agrupar(eventos: readonly EventoHistorial[]): Record<string, FichaHistorial> {
  const porSocio = new Map<string, EventoHistorial[]>();
  for (const evento of eventos) {
    const lista = porSocio.get(evento.socioId) ?? [];
    lista.push(evento);
    porSocio.set(evento.socioId, lista);
  }
  const fichas: Record<string, FichaHistorial> = {};
  for (const [socioId, lista] of porSocio) {
    fichas[socioId] = historialEnFicha(lista);
  }
  return fichas;
}

/** Historial de cada socio del club, para la ficha. */
export async function historialesDelClub(
  clubId: string,
): Promise<Record<string, FichaHistorial>> {
  const eventos = await eventosDelClub(await supabaseServidor(), clubId);
  return agrupar(eventos);
}

async function idsDeAnios(
  clubId: string,
  filtro: { divisionId?: string; deporteId?: string },
): Promise<string[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase.from("division_anio").select("id").eq("club_id", clubId);
  if (filtro.divisionId) consulta = consulta.eq("division_id", filtro.divisionId);
  if (filtro.deporteId) consulta = consulta.eq("deporte_id", filtro.deporteId);
  const { data, error } = await consulta;
  if (error) throw error;
  return (data ?? []).map((fila) => fila.id);
}

async function contarEn(
  tabla: "plantel_jugador" | "staff_division_anio" | "historial_socio",
  ids: readonly string[],
): Promise<number> {
  if (ids.length === 0) return 0;
  const supabase = await supabaseServidor();
  const { count, error } = await supabase
    .from(tabla)
    .select("*", { count: "exact", head: true })
    .in("division_anio_id", ids);
  if (error) throw error;
  return count ?? 0;
}

async function exclusionesDe(
  ids: readonly string[],
): Promise<{ reincorporadoEn: string | null }[]> {
  if (ids.length === 0) return [];
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("exclusion_jugador")
    .select("reincorporado_en")
    .in("division_anio_id", ids);
  if (error) throw error;
  return (data ?? []).map((fila) => ({ reincorporadoEn: fila.reincorporado_en }));
}

async function conteosDe(ids: readonly string[]): Promise<ConteosDePlantel> {
  const [jugadores, staff, eventos, exclusiones] = await Promise.all([
    contarEn("plantel_jugador", ids),
    contarEn("staff_division_anio", ids),
    contarEn("historial_socio", ids),
    exclusionesDe(ids),
  ]);
  return { jugadores, staff, eventos: eventosQueArchivan(eventos, exclusiones) };
}

export async function conteosDeDivision(
  clubId: string,
  divisionId: string,
): Promise<ConteosDePlantel> {
  return conteosDe(await idsDeAnios(clubId, { divisionId }));
}

export async function conteosDeDeporte(
  clubId: string,
  deporteId: string,
): Promise<ConteosDePlantel> {
  return conteosDe(await idsDeAnios(clubId, { deporteId }));
}

/**
 * Divisiones y deportes que ya tuvieron jugadores, staff o historial.
 * Una exclusión reincorporada no cuenta: no alcanza para archivar.
 */
export async function plantelPorClub(clubId: string): Promise<{
  divisionIds: string[];
  deporteIds: string[];
}> {
  const supabase = await supabaseServidor();
  const [anios, jugadores, staff, eventos, exclusiones] = await Promise.all([
    supabase.from("division_anio").select("id, division_id, deporte_id").eq("club_id", clubId),
    supabase.from("plantel_jugador").select("division_anio_id").eq("club_id", clubId),
    supabase.from("staff_division_anio").select("division_anio_id").eq("club_id", clubId),
    supabase.from("historial_socio").select("division_anio_id").eq("club_id", clubId),
    supabase
      .from("exclusion_jugador")
      .select("division_anio_id, reincorporado_en")
      .eq("club_id", clubId),
  ]);
  if (anios.error) throw anios.error;
  if (jugadores.error) throw jugadores.error;
  if (staff.error) throw staff.error;
  if (eventos.error) throw eventos.error;
  if (exclusiones.error) throw exclusiones.error;

  const porId = new Map(
    (anios.data ?? []).map((fila) => [fila.id, fila] as const),
  );
  const divisionIds = new Set<string>();
  const deporteIds = new Set<string>();
  const marcas = [
    ...(jugadores.data ?? []),
    ...(staff.data ?? []),
    ...(eventos.data ?? []),
    ...(exclusiones.data ?? []).filter((fila) =>
      exclusionCuentaComoHistorial(fila.reincorporado_en),
    ),
  ];
  for (const fila of marcas) {
    const anio = porId.get(fila.division_anio_id);
    if (!anio) continue;
    divisionIds.add(anio.division_id);
    deporteIds.add(anio.deporte_id);
  }
  return { divisionIds: [...divisionIds], deporteIds: [...deporteIds] };
}
