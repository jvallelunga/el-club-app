import type { SupabaseClient } from "@supabase/supabase-js";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA } from "@/dominio/archivado";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

/**
 * Null si se puede armar el año. Si el deporte del club o la división están
 * archivados, no: los años pasados se consultan y el año en curso no se edita.
 */
export async function mensajeSiArchivado(
  supabase: Cliente,
  input: { clubId: string; deporteId: string; divisionId?: string },
): Promise<string | null> {
  const deporte = await supabase
    .from("club_deporte")
    .select("archivado_en")
    .eq("club_id", input.clubId)
    .eq("deporte_id", input.deporteId)
    .maybeSingle();
  if (deporte.error) return "No se pudo comprobar el archivo. Probá de nuevo.";
  if (deporte.data?.archivado_en) return MENSAJE_ARCHIVADO_SOLO_LECTURA;
  if (!input.divisionId) return null;

  const division = await supabase
    .from("division")
    .select("archivado_en")
    .eq("id", input.divisionId)
    .eq("club_id", input.clubId)
    .eq("deporte_id", input.deporteId)
    .maybeSingle();
  if (division.error) return "No se pudo comprobar el archivo. Probá de nuevo.";
  if (division.data?.archivado_en) return MENSAJE_ARCHIVADO_SOLO_LECTURA;
  return null;
}
