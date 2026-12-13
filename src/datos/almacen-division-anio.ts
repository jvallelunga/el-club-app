import type { SupabaseClient } from "@supabase/supabase-js";
import type { SocioParaJugar } from "@/dominio/jugadores";
import {
  almacenHistorial,
  etiquetasDeDivisionAnio,
} from "./almacen-historial-socio";
import { sexoGuardado } from "./consultas/socios";
import type { AlmacenDivisionAnio, DivisionAnioGrabada } from "./division-anio";
import { registrarAltaPlantel } from "./historial-socio";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

const YA_EXISTE = "23505";

type FilaDivisionAnio = {
  id: string;
  division_id: string;
  club_id: string;
  deporte_id: string;
  anio: number;
  inicio_actividades: string | null;
  fin_actividades: string | null;
};

const SELECT_ANIO =
  "id, division_id, club_id, deporte_id, anio, inicio_actividades, fin_actividades";

function divisionAnioDeFila(fila: FilaDivisionAnio): DivisionAnioGrabada {
  return {
    id: fila.id,
    divisionId: fila.division_id,
    clubId: fila.club_id,
    deporteId: fila.deporte_id,
    anio: fila.anio,
    inicioActividades: fila.inicio_actividades,
    finActividades: fila.fin_actividades,
  };
}

/** Borde con Supabase para abrir una división-año y leer el plantel. */
export function almacenDivisionAnio(supabase: Cliente): AlmacenDivisionAnio {
  async function buscar(divisionId: string, anio: number): Promise<DivisionAnioGrabada | null> {
    const { data, error } = await supabase
      .from("division_anio")
      .select(SELECT_ANIO)
      .eq("division_id", divisionId)
      .eq("anio", anio)
      .maybeSingle();
    if (error) throw error;
    return data ? divisionAnioDeFila(data) : null;
  }

  return {
    buscar,
    async aniosDeLaDivision(divisionId) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("anio")
        .eq("division_id", divisionId)
        .order("anio");
      if (error) throw error;
      return (data ?? []).map((fila) => fila.anio);
    },
    async crear(datos) {
      const { data, error } = await supabase
        .from("division_anio")
        .insert({
          division_id: datos.divisionId,
          club_id: datos.clubId,
          deporte_id: datos.deporteId,
          anio: datos.anio,
        })
        .select(SELECT_ANIO)
        .single();
      if (error?.code === YA_EXISTE) {
        const existente = await buscar(datos.divisionId, datos.anio);
        if (existente) return existente;
      }
      if (error || !data) throw error ?? new Error("No se pudo crear la división-año.");
      return divisionAnioDeFila(data);
    },
    async sociosDelClub(clubId) {
      const { data, error } = await supabase
        .from("persona")
        .select("id, nombre, apellido, nacimiento, sexo")
        .eq("club_id", clubId)
        .order("apellido")
        .order("nombre");
      if (error) throw error;
      return (data ?? []).map(
        (fila): SocioParaJugar => ({
          id: fila.id,
          nombre: fila.nombre,
          apellido: fila.apellido,
          nacimiento: fila.nacimiento,
          sexo: sexoGuardado(fila.sexo),
        }),
      );
    },
    async personaIdsEnPlantel(divisionAnioId) {
      const { data, error } = await supabase
        .from("plantel_jugador")
        .select("persona_id")
        .eq("division_anio_id", divisionAnioId);
      if (error) throw error;
      return (data ?? []).map((fila) => fila.persona_id);
    },
    async personaIdsExcluidos(divisionAnioId) {
      const { data, error } = await supabase
        .from("exclusion_jugador")
        .select("persona_id")
        .eq("division_anio_id", divisionAnioId)
        .is("reincorporado_en", null);
      if (error) throw error;
      return (data ?? []).map((fila) => fila.persona_id);
    },
    async anotarEnPlantel(divisionAnioId, clubId, personaId) {
      const etiquetas = await etiquetasDeDivisionAnio(supabase, divisionAnioId);
      if (!etiquetas) throw new Error("No se pudo leer la división-año.");
      const { error } = await supabase.from("plantel_jugador").insert({
        division_anio_id: divisionAnioId,
        club_id: clubId,
        persona_id: personaId,
      });
      if (error?.code === YA_EXISTE) throw new Error("ya-estaba");
      if (error) throw error;
      await registrarAltaPlantel(
        almacenHistorial(supabase),
        {
          clubId,
          personaId,
          divisionAnioId,
          deporte: etiquetas.deporte,
          division: etiquetas.division,
          anio: etiquetas.anio,
        },
        () => new Date().toISOString(),
      );
    },
    async quitarDelPlantel(divisionAnioId, personaId) {
      const { data, error } = await supabase
        .from("plantel_jugador")
        .delete()
        .eq("division_anio_id", divisionAnioId)
        .eq("persona_id", personaId)
        .select("persona_id");
      if (error) throw error;
      // La fila sale acá. El rastro del historial lo borra solo el comando de
      // quitar: excluir también llama a esto y tiene que conservar el alta.
      return (data ?? []).length > 0;
    },
  };
}
