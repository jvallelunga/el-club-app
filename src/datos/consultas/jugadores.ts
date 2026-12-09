import "server-only";

import type { Sexo } from "@/dominio/condicion";
import type { JugadoresPorDeporte } from "@/dominio/deportes";
import {
  type SocioParaJugar,
} from "@/dominio/jugadores";
import { supabaseServidor } from "../supabase-servidor";

function sexoGuardado(valor: string): Sexo {
  if (valor === "M" || valor === "F") return valor;
  throw new Error("Sexo de socio desconocido.");
}

/** Ids de socios anotados en un deporte del club. */
export async function sociosAnotadosEnDeporte(
  clubId: string,
  deporteId: string,
): Promise<string[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("jugador")
    .select("socio_id")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (error) throw error;
  return (data ?? []).map((fila) => fila.socio_id);
}

/**
 * Socios anotados en un deporte del club, por apellido y nombre. El dominio
 * arma el listado (edad y conflicto) con la condición efectiva.
 */
export async function jugadoresDelDeporte(
  clubId: string,
  deporteId: string,
): Promise<SocioParaJugar[]> {
  const supabase = await supabaseServidor();
  const { data: vinculos, error: errorVinculos } = await supabase
    .from("jugador")
    .select("socio_id")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (errorVinculos) throw errorVinculos;
  const ids = (vinculos ?? []).map((fila) => fila.socio_id);
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from("socio")
    .select("id, nombre, apellido, nacimiento, sexo")
    .eq("club_id", clubId)
    .in("id", ids)
    .order("apellido")
    .order("nombre");
  if (error) throw error;

  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    nacimiento: fila.nacimiento,
    sexo: sexoGuardado(fila.sexo),
  }));
}

/** Cuántos jugadores tiene cada deporte del club, por deporte_id. */
export async function jugadoresPorDeporteDelClub(
  clubId: string,
): Promise<Record<string, number>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("jugador")
    .select("deporte_id")
    .eq("club_id", clubId);
  if (error) throw error;
  const cantidades: Record<string, number> = {};
  for (const fila of data ?? []) {
    cantidades[fila.deporte_id] = (cantidades[fila.deporte_id] ?? 0) + 1;
  }
  return cantidades;
}

/**
 * Cuántos jugadores hay en cada deporte (todos los clubes), para el «Uso» del
 * catálogo. Solo tiene sentido para el Super Admin: a un Admin la RLS le
 * muestra los de su club.
 */
export async function jugadoresPorDeporte(): Promise<JugadoresPorDeporte> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.from("jugador").select("deporte_id");
  if (error) throw error;
  const cantidades: JugadoresPorDeporte = {};
  for (const fila of data ?? []) {
    cantidades[fila.deporte_id] = (cantidades[fila.deporte_id] ?? 0) + 1;
  }
  return cantidades;
}

/** Socios del club listos para el picker de anotar (sin foto). */
export async function sociosParaJugar(clubId: string): Promise<SocioParaJugar[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("socio")
    .select("id, nombre, apellido, nacimiento, sexo")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    nacimiento: fila.nacimiento,
    sexo: sexoGuardado(fila.sexo),
  }));
}
