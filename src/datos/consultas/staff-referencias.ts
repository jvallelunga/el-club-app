import "server-only";

import type { PersonaReferencia } from "@/dominio/staff";
import { supabaseServidor } from "../supabase-servidor";

/** Fichas propias del club (para resolver documento y listar referencias). */
export async function fichasStaffDelClub(
  clubId: string,
): Promise<PersonaReferencia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("staff_persona")
    .select("id, nombre, apellido, documento")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
  }));
}

/** Referencias de socios del club (id + documento + nombre) para asignar staff. */
export async function sociosParaStaff(
  clubId: string,
): Promise<PersonaReferencia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("socio")
    .select("id, nombre, apellido, documento")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
  }));
}
