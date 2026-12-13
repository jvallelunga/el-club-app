import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  EstadoLesion,
  EstadoOperativo,
  Lateralidad,
  Lesion,
  OrigenLesion,
  Severidad,
  ZonaCuerpo,
} from "@/dominio/lesiones";
import type { AlmacenInsignias } from "./insignias-lesion";
import type { AlmacenLesiones, EntradaPersistida } from "./lesiones";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;
type FilaLesion = Database["public"]["Tables"]["lesion"]["Row"];

function aLesion(fila: FilaLesion): Lesion {
  return {
    id: fila.id,
    clubId: fila.club_id,
    personaId: fila.persona_id,
    fechaInicio: fila.fecha_inicio,
    estado: fila.estado as EstadoLesion,
    zonaCuerpo: fila.zona_cuerpo as ZonaCuerpo,
    descripcion: fila.descripcion,
    lateralidad: fila.lateralidad as Lateralidad | null,
    origen: fila.origen as OrigenLesion | null,
    severidad: fila.severidad as Severidad | null,
    fechaEstimadaAlta: fila.fecha_estimada_alta,
    fechaAltaReal: fila.fecha_alta_real,
    notas: fila.notas,
  };
}

/**
 * Adaptador Supabase de las lesiones (#146). Las escrituras no piden `returning`:
 * quien solo gestiona (sin `lesiones.ver`) no puede leer lo que escribe.
 */
export function almacenLesiones(supabase: Cliente): AlmacenLesiones {
  return {
    async personaExiste(clubId, personaId) {
      const { data, error } = await supabase
        .from("persona")
        .select("id")
        .eq("id", personaId)
        .eq("club_id", clubId)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },

    async divisionesAnioDeLaPersona(clubId, personaId) {
      const { data, error } = await supabase
        .from("plantel_jugador")
        .select("division_anio_id")
        .eq("club_id", clubId)
        .eq("persona_id", personaId);
      if (error) throw error;
      return (data ?? []).map((fila) => fila.division_anio_id);
    },

    async crearLesion(lesion, entradaInicial, autorId) {
      const id = crypto.randomUUID();
      const { error } = await supabase.from("lesion").insert({
        id,
        club_id: lesion.clubId,
        persona_id: lesion.personaId,
        fecha_inicio: lesion.fechaInicio,
        estado: lesion.estado,
        zona_cuerpo: lesion.zonaCuerpo,
        descripcion: lesion.descripcion,
        lateralidad: lesion.lateralidad,
        origen: lesion.origen,
        severidad: lesion.severidad,
        fecha_estimada_alta: lesion.fechaEstimadaAlta,
        fecha_alta_real: lesion.fechaAltaReal,
        notas: lesion.notas,
      });
      if (error) throw error;
      const { error: errorEntrada } = await supabase.from("lesion_evolucion").insert({
        club_id: lesion.clubId,
        lesion_id: id,
        persona_id: lesion.personaId,
        fecha_hora: entradaInicial.fechaHora,
        autor_id: autorId,
        estado_anterior: entradaInicial.estadoAnterior,
        estado_nuevo: entradaInicial.estadoNuevo,
        nota: entradaInicial.nota,
      });
      if (errorEntrada) throw errorEntrada;
      return id;
    },

    async buscarLesion(clubId, lesionId) {
      const { data, error } = await supabase
        .from("lesion")
        .select("*")
        .eq("id", lesionId)
        .eq("club_id", clubId)
        .maybeSingle();
      if (error) throw error;
      return data ? aLesion(data) : null;
    },

    async guardarEvolucion(lesion, entrada, autorId) {
      if (entrada.estadoNuevo !== null) {
        const { error } = await supabase
          .from("lesion")
          .update({ estado: lesion.estado, fecha_alta_real: lesion.fechaAltaReal })
          .eq("id", lesion.id)
          .eq("club_id", lesion.clubId);
        if (error) throw error;
      }
      const { error } = await supabase.from("lesion_evolucion").insert({
        club_id: lesion.clubId,
        lesion_id: lesion.id,
        persona_id: lesion.personaId,
        fecha_hora: entrada.fechaHora,
        autor_id: autorId,
        estado_anterior: entrada.estadoAnterior,
        estado_nuevo: entrada.estadoNuevo,
        nota: entrada.nota,
      });
      if (error) throw error;
    },

    async lesionesDePersona(clubId, personaId) {
      const { data, error } = await supabase
        .from("lesion")
        .select("*")
        .eq("club_id", clubId)
        .eq("persona_id", personaId);
      if (error) throw error;
      return (data ?? []).map(aLesion);
    },

    async evolucionDeLesion(lesionId) {
      const { data, error } = await supabase
        .from("lesion_evolucion")
        .select("lesion_id, autor_id, fecha_hora, estado_anterior, estado_nuevo, nota, autor:usuario(nombre)")
        .eq("lesion_id", lesionId)
        .order("fecha_hora", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((fila): EntradaPersistida => {
        const autor = Array.isArray(fila.autor) ? fila.autor[0] : fila.autor;
        return {
          lesionId: fila.lesion_id,
          autorId: fila.autor_id ?? "",
          autorNombre: autor?.nombre ?? null,
          fechaHora: fila.fecha_hora,
          estadoAnterior: fila.estado_anterior as EstadoLesion | null,
          estadoNuevo: fila.estado_nuevo as EstadoLesion | null,
          nota: fila.nota,
        };
      });
    },

    async estadoOperativo(clubId, personaIds, fecha) {
      const resultado: Record<string, EstadoOperativo | null> = {};
      for (const id of personaIds) resultado[id] = null;
      if (personaIds.length === 0) return resultado;
      const { data, error } = await supabase.rpc("estado_operativo_personas", {
        p_club_id: clubId,
        p_persona_ids: [...personaIds],
        p_fecha: fecha,
      });
      if (error) throw error;
      for (const fila of data ?? []) {
        resultado[fila.persona_id] = fila.estado as EstadoOperativo;
      }
      return resultado;
    },
  };
}

/** Adaptador Supabase del badge operativo (#148): estado por RPC + detalle (RLS: solo `lesiones.ver`). */
export function almacenInsignias(supabase: Cliente): AlmacenInsignias {
  return {
    estadoOperativo: almacenLesiones(supabase).estadoOperativo,
    async lesionesActivasHasta(clubId, personaIds, fecha) {
      if (personaIds.length === 0) return [];
      const { data, error } = await supabase
        .from("lesion")
        .select(
          "persona_id, estado, zona_cuerpo, descripcion, fecha_inicio, fecha_estimada_alta, fecha_alta_real, lesion_evolucion(fecha_hora, estado_nuevo)",
        )
        .eq("club_id", clubId)
        .in("persona_id", [...personaIds])
        .lte("fecha_inicio", fecha);
      if (error) throw error;
      return (data ?? []).map((f) => ({
        personaId: f.persona_id,
        estado: f.estado as EstadoLesion,
        zonaCuerpo: f.zona_cuerpo as ZonaCuerpo,
        descripcion: f.descripcion,
        fechaInicio: f.fecha_inicio,
        fechaEstimadaAlta: f.fecha_estimada_alta,
        fechaAltaReal: f.fecha_alta_real,
        evolucion: (f.lesion_evolucion ?? []).map((e) => ({
          fechaHora: e.fecha_hora,
          estadoNuevo: e.estado_nuevo as EstadoLesion | null,
        })),
      }));
    },
  };
}
