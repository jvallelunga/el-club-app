import "server-only";

import type { FormatoDeporte } from "@/dominio/deportes";
import { supabaseServidor } from "../supabase-servidor";

function formatoDeFila(fila: {
  id: string;
  deporte_id: string;
  nombre: string;
  tipo_cancha: string | null;
  orden: number;
}): FormatoDeporte {
  return {
    id: fila.id,
    deporteId: fila.deporte_id,
    nombre: fila.nombre,
    tipoCancha: fila.tipo_cancha,
    orden: fila.orden,
  };
}

/** Formatos de cada deporte, ordenados. */
export async function formatosPorDeporte(): Promise<Record<string, FormatoDeporte[]>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("formato_deporte")
    .select("id, deporte_id, nombre, tipo_cancha, orden")
    .order("orden", { ascending: true });
  if (error) throw error;

  const mapa: Record<string, FormatoDeporte[]> = {};
  for (const fila of data ?? []) {
    const lista = mapa[fila.deporte_id] ?? [];
    lista.push(formatoDeFila(fila));
    mapa[fila.deporte_id] = lista;
  }
  return mapa;
}

export async function formatosDelDeporte(deporteId: string): Promise<FormatoDeporte[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("formato_deporte")
    .select("id, deporte_id, nombre, tipo_cancha, orden")
    .eq("deporte_id", deporteId)
    .order("orden", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(formatoDeFila);
}
