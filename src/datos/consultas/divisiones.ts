import "server-only";

import { CONDICION_VACIA, validarCondicion } from "@/dominio/condicion";
import { ordenarDivisiones, type Division } from "@/dominio/divisiones";
import { supabaseServidor } from "../supabase-servidor";

/** Divisiones de un deporte del club, en orden de visualización. */
export async function divisionesDelDeporte(
  clubId: string,
  deporteId: string,
): Promise<Division[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select("id, club_id, deporte_id, nombre, orden, condicion, archivado_en")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (error) throw error;

  const divisiones: Division[] = (data ?? []).map((fila) => {
    const condicion = validarCondicion(fila.condicion);
    return {
      id: fila.id,
      clubId: fila.club_id,
      deporteId: fila.deporte_id,
      nombre: fila.nombre,
      orden: fila.orden,
      condicion: condicion.ok ? condicion.condicion : CONDICION_VACIA,
      archivada: fila.archivado_en !== null,
    };
  });
  return ordenarDivisiones(divisiones);
}

/** Cantidad de divisiones por deporte_id en el club. Sin entrada, 0. */
export async function cantidadDivisionesPorDeporte(
  clubId: string,
): Promise<Record<string, number>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select("deporte_id")
    .eq("club_id", clubId);
  if (error) throw error;
  const cantidades: Record<string, number> = {};
  for (const fila of data ?? []) {
    cantidades[fila.deporte_id] = (cantidades[fila.deporte_id] ?? 0) + 1;
  }
  return cantidades;
}
