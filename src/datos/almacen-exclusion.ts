import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExclusionActiva } from "@/dominio/exclusion";
import type { AlmacenExclusion } from "./exclusion";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

const YA_EXISTE = "23505";
const YA_EXCLUIDO = "ya-excluido";

/** Borde con Supabase para la exclusión del plantel. No toca el alta común. */
export function almacenExclusion(supabase: Cliente): AlmacenExclusion {
  async function activas(divisionAnioId: string): Promise<ExclusionActiva[]> {
    const { data, error } = await supabase
      .from("exclusion_jugador")
      .select("socio_id, motivo")
      .eq("division_anio_id", divisionAnioId)
      .is("reincorporado_en", null);
    if (error) throw error;
    return (data ?? []).map((fila) => ({ socioId: fila.socio_id, motivo: fila.motivo }));
  }

  return {
    activas,
    async arrastre(divisionId, anio) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("id")
        .eq("division_id", divisionId)
        .eq("anio", anio - 1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return [];
      const delAnioAnterior = await activas(data.id);
      return delAnioAnterior.map((fila) => fila.socioId);
    },
    async registrar(divisionAnioId, clubId, socioId, motivo) {
      const { error } = await supabase.from("exclusion_jugador").insert({
        division_anio_id: divisionAnioId,
        club_id: clubId,
        socio_id: socioId,
        motivo,
      });
      if (error?.code === YA_EXISTE) throw new Error(YA_EXCLUIDO);
      if (error) throw error;
    },
    async reincorporar(divisionAnioId, socioId) {
      const { data, error } = await supabase
        .from("exclusion_jugador")
        .update({ reincorporado_en: new Date().toISOString() })
        .eq("division_anio_id", divisionAnioId)
        .eq("socio_id", socioId)
        .is("reincorporado_en", null)
        .select("socio_id");
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    async anular(divisionAnioId, socioId) {
      const { error } = await supabase
        .from("exclusion_jugador")
        .delete()
        .eq("division_anio_id", divisionAnioId)
        .eq("socio_id", socioId)
        .is("reincorporado_en", null);
      if (error) throw error;
    },
  };
}
