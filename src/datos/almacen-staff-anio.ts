import type { SupabaseClient } from "@supabase/supabase-js";
import { esClavePuestoStaff, type ClavePuestoStaff } from "@/dominio/staff";
import type {
  AlmacenStaffAnio,
  AnioDeDivision,
  AsignacionGuardada,
} from "./staff-anio";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

type FilaAnio = {
  id: string;
  division_id: string;
  club_id: string;
  deporte_id: string;
  anio: number;
};

function anioDeFila(fila: FilaAnio): AnioDeDivision {
  return {
    id: fila.id,
    divisionId: fila.division_id,
    clubId: fila.club_id,
    deporteId: fila.deporte_id,
    anio: fila.anio,
  };
}

/** Borde con Supabase para el staff de una división-año. */
export function almacenStaffAnio(supabase: Cliente): AlmacenStaffAnio {
  return {
    async buscarAnio(divisionId, anio) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("id, division_id, club_id, deporte_id, anio")
        .eq("division_id", divisionId)
        .eq("anio", anio)
        .maybeSingle();
      if (error) throw error;
      return data ? anioDeFila(data) : null;
    },
    async listar(divisionAnioId) {
      const { data, error } = await supabase
        .from("staff_division_anio")
        .select("id, division_anio_id, club_id, puesto, socio_id, staff_persona_id")
        .eq("division_anio_id", divisionAnioId);
      if (error) throw error;
      return (data ?? []).flatMap((fila): AsignacionGuardada[] => {
        if (!esClavePuestoStaff(fila.puesto)) return [];
        return [
          {
            id: fila.id,
            divisionAnioId: fila.division_anio_id,
            clubId: fila.club_id,
            puesto: fila.puesto,
            socioId: fila.socio_id,
            staffPersonaId: fila.staff_persona_id,
          },
        ];
      });
    },
    async insertar(datos) {
      const puesto: ClavePuestoStaff = datos.puesto;
      const { data, error } = await supabase
        .from("staff_division_anio")
        .insert({
          club_id: datos.clubId,
          division_anio_id: datos.divisionAnioId,
          puesto,
          socio_id: datos.socioId,
          staff_persona_id: datos.staffPersonaId,
        })
        .select("id, division_anio_id, club_id, puesto, socio_id, staff_persona_id")
        .single();
      if (error || !data || !esClavePuestoStaff(data.puesto)) {
        throw error ?? new Error("No se pudo asignar el staff.");
      }
      return {
        id: data.id,
        divisionAnioId: data.division_anio_id,
        clubId: data.club_id,
        puesto: data.puesto,
        socioId: data.socio_id,
        staffPersonaId: data.staff_persona_id,
      };
    },
    async borrar(asignacionId, divisionAnioId) {
      const { data, error } = await supabase
        .from("staff_division_anio")
        .delete()
        .eq("id", asignacionId)
        .eq("division_anio_id", divisionAnioId)
        .select("id");
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
  };
}
