import "server-only";

import { piezasGuardadas, type ElementoPersonalizado } from "@/dominio/elemento-personalizado";
import { supabaseServidor } from "../supabase-servidor";

/** Los elementos personalizados de un club, por nombre (#240). RLS deja leer a sus Admins. */
export async function elementosPersonalizadosDelClub(clubId: string): Promise<ElementoPersonalizado[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("elemento_personalizado")
    .select("id, nombre, piezas")
    .eq("club_id", clubId)
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map(({ id, nombre, piezas }) => ({ id, nombre, piezas: piezasGuardadas(piezas) }));
}

export async function elementoPersonalizadoPorId(
  clubId: string,
  elementoId: string,
): Promise<ElementoPersonalizado | null> {
  return (await elementosPersonalizadosDelClub(clubId)).find((e) => e.id === elementoId) ?? null;
}
