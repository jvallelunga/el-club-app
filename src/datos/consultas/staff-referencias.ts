import "server-only";

import type { PersonaReferencia } from "@/dominio/staff";
import { supabaseServidor } from "../supabase-servidor";

/** Personas del club (id + documento + nombre) para asignar staff. */
export async function personasParaStaff(
  clubId: string,
): Promise<PersonaReferencia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("persona")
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

/** @deprecated usar personasParaStaff */
export const sociosParaStaff = personasParaStaff;

/** @deprecated ya no hay fichas separadas; devolver vacío o personas. */
export async function fichasStaffDelClub(
  clubId: string,
): Promise<PersonaReferencia[]> {
  return personasParaStaff(clubId);
}
