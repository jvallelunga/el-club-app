import type { SupabaseClient } from "@supabase/supabase-js";
import type { EstadoLesion, ZonaCuerpo } from "@/dominio/lesiones";
import type { DivisionAnioDeLesionado } from "@/dominio/lesionados";
import type { AlmacenLesionados } from "./lesionados-activos";
import type { Database } from "./tipos";

/** Adaptador Supabase de «Lesionados activos» (#147). Solo lecturas; RLS acota por alcance. */
export function almacenLesionados(supabase: SupabaseClient<Database>): AlmacenLesionados {
  return {
    async lesionesAbiertas(clubId) {
      const { data, error } = await supabase
        .from("lesion")
        .select("id, persona_id, estado, zona_cuerpo, descripcion, fecha_inicio, fecha_estimada_alta, fecha_alta_real")
        .eq("club_id", clubId)
        .neq("estado", "alta");
      if (error) throw error;
      return (data ?? []).map((f) => ({
        lesionId: f.id,
        personaId: f.persona_id,
        estado: f.estado as EstadoLesion,
        zonaCuerpo: f.zona_cuerpo as ZonaCuerpo,
        descripcion: f.descripcion,
        fechaInicio: f.fecha_inicio,
        fechaEstimadaAlta: f.fecha_estimada_alta,
        fechaAltaReal: f.fecha_alta_real,
      }));
    },

    async personas(clubId, ids) {
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("persona")
        .select("id, apellido, nombre")
        .eq("club_id", clubId)
        .in("id", [...ids]);
      if (error) throw error;
      return data ?? [];
    },

    async planteles(clubId, personaIds) {
      const resultado: Record<string, DivisionAnioDeLesionado[]> = {};
      if (personaIds.length === 0) return resultado;
      const { data, error } = await supabase
        .from("plantel_jugador")
        .select(
          "persona_id, division_anio:division_anio_id(id, anio, deporte_id, division:division_id(nombre), deporte:deporte_id(nombre))",
        )
        .eq("club_id", clubId)
        .in("persona_id", [...personaIds]);
      if (error) throw error;
      for (const fila of data ?? []) {
        const da = Array.isArray(fila.division_anio) ? fila.division_anio[0] : fila.division_anio;
        if (!da) continue;
        const division = Array.isArray(da.division) ? da.division[0] : da.division;
        const deporte = Array.isArray(da.deporte) ? da.deporte[0] : da.deporte;
        const lista = resultado[fila.persona_id] ?? [];
        lista.push({
          id: da.id,
          anio: da.anio,
          deporteId: da.deporte_id,
          deporteNombre: deporte?.nombre ?? "",
          divisionNombre: division?.nombre ?? "",
        });
        resultado[fila.persona_id] = lista;
      }
      return resultado;
    },
  };
}
