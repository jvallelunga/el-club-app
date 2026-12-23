import type { SupabaseClient } from "@supabase/supabase-js";
import type { EstadoLesion } from "@/dominio/lesiones";
import type { PersonaConLesion } from "@/dominio/lesionados";
import type { AlmacenLesionados } from "./lesionados-activos";
import type { Database } from "./tipos";

/** Adaptador Supabase de los lesionados del club. Solo lecturas; RLS acota por alcance. */
export function almacenLesionados(supabase: SupabaseClient<Database>): AlmacenLesionados {
  return {
    async lesionesAbiertas(clubId) {
      const { data, error } = await supabase
        .from("lesion")
        .select("persona_id, estado, fecha_inicio, fecha_alta_real")
        .eq("club_id", clubId)
        .neq("estado", "alta");
      if (error) throw error;
      return (data ?? []).map((fila) => ({
        personaId: fila.persona_id,
        estado: fila.estado as EstadoLesion,
        fechaInicio: fila.fecha_inicio,
        fechaAltaReal: fila.fecha_alta_real,
      }));
    },

    async divisionesAnio(clubId, personaIds) {
      const { data, error } = await supabase
        .from("plantel_jugador")
        .select("persona_id, division_anio_id")
        .eq("club_id", clubId)
        .in("persona_id", [...personaIds]);
      if (error) throw error;
      const resultado: Record<string, string[]> = {};
      for (const fila of data ?? []) {
        (resultado[fila.persona_id] ??= []).push(fila.division_anio_id);
      }
      return resultado;
    },

    async personasConLesion(clubId) {
      const { data, error } = await supabase.rpc("personas_con_lesion", { p_club_id: clubId });
      if (error) throw error;
      const personas = new Map<string, PersonaConLesion>();
      for (const fila of data ?? []) {
        const persona = personas.get(fila.persona_id) ?? {
          id: fila.persona_id,
          apellido: fila.apellido,
          nombre: fila.nombre,
          planteles: [],
        };
        personas.set(persona.id, persona);
        if (
          fila.division_anio_id === null ||
          fila.anio === null ||
          fila.deporte_id === null ||
          fila.deporte === null ||
          fila.division_id === null ||
          fila.division === null
        ) {
          continue;
        }
        persona.planteles.push({
          personaId: persona.id,
          divisionAnioId: fila.division_anio_id,
          anio: fila.anio,
          deporteId: fila.deporte_id,
          deporte: fila.deporte,
          divisionId: fila.division_id,
          division: fila.division,
        });
      }
      return [...personas.values()];
    },
  };
}
