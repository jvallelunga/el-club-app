import "server-only";

import type { ClubesPorDeporte, DeporteElegido } from "@/dominio/deportes";
import { supabaseServidor } from "../supabase-servidor";

/**
 * Los deportes que el Super Admin habilitó en el club, borrados del catálogo
 * incluidos.
 */
export async function deportesElegidosPorElClub(clubId: string): Promise<DeporteElegido[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("deporte_id, archivado_en")
    .eq("club_id", clubId);
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    deporteId: fila.deporte_id,
    archivado: fila.archivado_en !== null,
  }));
}

/**
 * Cuántos clubes eligieron cada deporte, para el «Uso» del catálogo. Solo
 * tiene sentido para el Super Admin: a un Admin la RLS le muestra su club.
 */
export async function clubesPorDeporte(): Promise<ClubesPorDeporte> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.from("club_deporte").select("deporte_id");
  if (error) throw error;
  const cantidades: ClubesPorDeporte = {};
  for (const fila of data ?? []) {
    cantidades[fila.deporte_id] = (cantidades[fila.deporte_id] ?? 0) + 1;
  }
  return cantidades;
}
