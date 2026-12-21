import "server-only";

import { CONDICION_VACIA, validarCondicion } from "@/dominio/condicion";
import type { Actividad } from "@/dominio/actividades";
import { supabaseServidor } from "../supabase-servidor";

function actividadDeFila(fila: {
  id: string;
  club_id: string;
  deporte_id: string;
  nombre: string;
  condicion: unknown;
  formato_id: string | null;
  archivado_en: string | null;
}): Actividad {
  const condicion = validarCondicion(fila.condicion);
  return {
    id: fila.id,
    clubId: fila.club_id,
    deporteId: fila.deporte_id,
    nombre: fila.nombre,
    condicion: condicion.ok ? condicion.condicion : CONDICION_VACIA,
    formatoId: fila.formato_id,
    archivada: fila.archivado_en !== null,
  };
}

const SELECT_ACTIVIDAD =
  "id, club_id, deporte_id, nombre, condicion, formato_id, archivado_en";

/** Actividades de un deporte del club, por nombre. */
export async function actividadesDelDeporte(
  clubId: string,
  deporteId: string,
): Promise<Actividad[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .select(SELECT_ACTIVIDAD)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .order("nombre", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(actividadDeFila);
}

export async function actividadPorId(
  clubId: string,
  actividadId: string,
): Promise<Actividad | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .select(SELECT_ACTIVIDAD)
    .eq("id", actividadId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (error) throw error;
  return data ? actividadDeFila(data) : null;
}

/** Cantidad de actividades por deporte_id en el club. Sin entrada, 0. */
export async function cantidadActividadesPorDeporte(
  clubId: string,
): Promise<Record<string, number>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .select("deporte_id")
    .eq("club_id", clubId)
    .is("archivado_en", null);
  if (error) throw error;
  const cantidades: Record<string, number> = {};
  for (const fila of data ?? []) {
    cantidades[fila.deporte_id] = (cantidades[fila.deporte_id] ?? 0) + 1;
  }
  return cantidades;
}
