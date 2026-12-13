import type { SupabaseClient } from "@supabase/supabase-js";
import {
  TIPOS_EVENTO_HISTORIAL,
  type EventoHistorial,
  type EventoNuevo,
  type TipoEventoHistorial,
} from "@/dominio/historial-socio";
import { esClavePuestoStaff, type ClavePuestoStaff } from "@/dominio/staff";
import type { AlmacenHistorial, PuertoPlantel } from "./historial-socio";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

const YA_EXISTE = "23505";

type FilaHistorial = {
  id: string;
  persona_id: string;
  division_anio_id: string;
  tipo: string;
  nombre_deporte: string;
  nombre_division: string;
  anio: number;
  puesto: string | null;
  motivo: string | null;
  ocurrido_en: string;
};

function esTipo(valor: string): valor is TipoEventoHistorial {
  return (TIPOS_EVENTO_HISTORIAL as readonly string[]).includes(valor);
}

function eventoDeFila(fila: FilaHistorial): EventoHistorial | null {
  if (!esTipo(fila.tipo)) return null;
  const puesto: ClavePuestoStaff | null =
    fila.puesto && esClavePuestoStaff(fila.puesto) ? fila.puesto : null;
  if ((fila.tipo === "alta_puesto" || fila.tipo === "baja_puesto") && !puesto) return null;
  return {
    id: fila.id,
    personaId: fila.persona_id,
    divisionAnioId: fila.division_anio_id,
    tipo: fila.tipo,
    deporte: fila.nombre_deporte,
    division: fila.nombre_division,
    anio: fila.anio,
    puesto,
    motivo: fila.motivo,
    ocurridoEn: fila.ocurrido_en,
  };
}

const COLUMNAS =
  "id, persona_id, division_anio_id, tipo, nombre_deporte, nombre_division, anio, puesto, motivo, ocurrido_en";

/** Nombres y año de esa división-año, para fechar el evento con lo que se llama hoy. */
export async function etiquetasDeDivisionAnio(
  supabase: Cliente,
  divisionAnioId: string,
): Promise<{
  clubId: string;
  deporte: string;
  division: string;
  anio: number;
} | null> {
  const { data: anio, error } = await supabase
    .from("division_anio")
    .select("club_id, division_id, deporte_id, anio")
    .eq("id", divisionAnioId)
    .maybeSingle();
  if (error) throw error;
  if (!anio) return null;

  const [division, deporte] = await Promise.all([
    supabase.from("division").select("nombre").eq("id", anio.division_id).maybeSingle(),
    supabase.from("deporte").select("nombre").eq("id", anio.deporte_id).maybeSingle(),
  ]);
  if (division.error) throw division.error;
  if (deporte.error) throw deporte.error;
  if (!division.data || !deporte.data) return null;

  return {
    clubId: anio.club_id,
    deporte: deporte.data.nombre,
    division: division.data.nombre,
    anio: anio.anio,
  };
}

export async function eventosDelClub(
  supabase: Cliente,
  clubId: string,
): Promise<EventoHistorial[]> {
  const { data, error } = await supabase
    .from("historial_persona")
    .select(COLUMNAS)
    .eq("club_id", clubId);
  if (error) throw error;
  return (data ?? []).flatMap((fila) => {
    const evento = eventoDeFila(fila);
    return evento ? [evento] : [];
  });
}

/** Borde con Supabase. La exclusión (#122) usa `puertoPlantel`, que no borra eventos. */
export function almacenHistorial(supabase: Cliente): AlmacenHistorial {
  return {
    async dePersona(personaId) {
      const { data, error } = await supabase
        .from("historial_persona")
        .select(COLUMNAS)
        .eq("persona_id", personaId);
      if (error) throw error;
      return (data ?? []).flatMap((fila) => {
        const evento = eventoDeFila(fila);
        return evento ? [evento] : [];
      });
    },
    async agregar(clubId, evento: EventoNuevo) {
      const { data, error } = await supabase
        .from("historial_persona")
        .insert({
          club_id: clubId,
          persona_id: evento.personaId,
          division_anio_id: evento.divisionAnioId,
          tipo: evento.tipo,
          nombre_deporte: evento.deporte,
          nombre_division: evento.division,
          anio: evento.anio,
          puesto: evento.puesto,
          motivo: evento.motivo,
          ocurrido_en: evento.ocurridoEn,
        })
        .select(COLUMNAS)
        .single();
      if (error?.code === YA_EXISTE) {
        return { ...evento, id: "ya-estaba" };
      }
      if (error || !data) throw error ?? new Error("No se pudo guardar el historial.");
      const guardado = eventoDeFila(data);
      if (!guardado) throw new Error("No se pudo guardar el historial.");
      return guardado;
    },
    async borrarEventosDeJugador(personaId, divisionAnioId) {
      const { error } = await supabase
        .from("historial_persona")
        .delete()
        .eq("persona_id", personaId)
        .eq("division_anio_id", divisionAnioId)
        .in("tipo", ["alta_plantel", "exclusion", "reincorporacion"]);
      if (error) throw error;
    },
  };
}

/**
 * Fila del plantel sin tocar el historial. La usa #122 al excluir (saca la
 * fila) y al reincorporar (la vuelve a anotar, sin otra alta).
 */
export function puertoPlantel(supabase: Cliente): PuertoPlantel {
  return {
    async anotarFila(divisionAnioId, clubId, personaId) {
      const { error } = await supabase.from("plantel_jugador").insert({
        division_anio_id: divisionAnioId,
        club_id: clubId,
        persona_id: personaId,
      });
      if (error && error.code !== YA_EXISTE) throw error;
    },
    async quitarFila(divisionAnioId, personaId) {
      const { error } = await supabase
        .from("plantel_jugador")
        .delete()
        .eq("division_anio_id", divisionAnioId)
        .eq("persona_id", personaId);
      if (error) throw error;
    },
  };
}
