import "server-only";

import { CONDICION_VACIA, validarCondicion } from "@/dominio/condicion";
import { ordenarDivisiones, type Division } from "@/dominio/divisiones";
import { supabaseServidor } from "../supabase-servidor";

const SELECT_DIVISION =
  "id, club_id, deporte_id, actividad_id, nombre, orden, condicion, archivado_en";

function divisionDeFila(fila: {
  id: string;
  club_id: string;
  deporte_id: string;
  actividad_id: string;
  nombre: string;
  orden: number;
  condicion: unknown;
  archivado_en: string | null;
}): Division {
  const condicion = validarCondicion(fila.condicion);
  return {
    id: fila.id,
    clubId: fila.club_id,
    deporteId: fila.deporte_id,
    actividadId: fila.actividad_id,
    nombre: fila.nombre,
    orden: fila.orden,
    condicion: condicion.ok ? condicion.condicion : CONDICION_VACIA,
    archivada: fila.archivado_en !== null,
  };
}

/** Divisiones de un deporte del club, en orden de visualización. */
export async function divisionesDelDeporte(
  clubId: string,
  deporteId: string,
): Promise<Division[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select(SELECT_DIVISION)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (error) throw error;
  return ordenarDivisiones((data ?? []).map(divisionDeFila));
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
