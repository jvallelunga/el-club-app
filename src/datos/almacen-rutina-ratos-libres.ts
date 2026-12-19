import type { SupabaseClient } from "@supabase/supabase-js";
import { esIntensidadPlan, type IntensidadPlan } from "@/dominio/plan-del-dia";
import type {
  AlmacenRutinaRatosLibres,
  JugadorEnPlantelDelAnio,
  RutinaRatosLibresPersistida,
} from "./rutina-ratos-libres";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

function intensidadGuardada(valor: string): IntensidadPlan {
  return esIntensidadPlan(valor) ? valor : "MEDIA";
}

export function almacenRutinaRatosLibres(supabase: Cliente): AlmacenRutinaRatosLibres {
  async function armarRutinas(
    clubId: string,
    rutinas: { id: string }[],
  ): Promise<RutinaRatosLibresPersistida[]> {
    if (rutinas.length === 0) return [];
    const ids = rutinas.map((r) => r.id);
    const [objetivos, filas, jugadores] = await Promise.all([
      supabase
        .from("rutina_ratos_libres_objetivo")
        .select("rutina_id, orden, texto")
        .eq("club_id", clubId)
        .in("rutina_id", ids)
        .order("orden"),
      supabase
        .from("rutina_ratos_libres_fila")
        .select(
          "rutina_id, orden, bloque, minutos, intensidad, objetivo, actividad, puntos, contenido_id",
        )
        .eq("club_id", clubId)
        .in("rutina_id", ids)
        .order("orden"),
      supabase
        .from("rutina_ratos_libres_jugador")
        .select("rutina_id, persona_id, division_anio_id")
        .eq("club_id", clubId)
        .in("rutina_id", ids),
    ]);
    if (objetivos.error) throw objetivos.error;
    if (filas.error) throw filas.error;
    if (jugadores.error) throw jugadores.error;

    return rutinas.map((rutina) => ({
      id: rutina.id,
      clubId,
      cuerpo: {
        objetivos: (objetivos.data ?? [])
          .filter((o) => o.rutina_id === rutina.id)
          .sort((a, b) => a.orden - b.orden)
          .map((o) => o.texto),
        filas: (filas.data ?? [])
          .filter((f) => f.rutina_id === rutina.id)
          .sort((a, b) => a.orden - b.orden)
          .map((f) => ({
            bloque: f.bloque,
            minutos: f.minutos,
            intensidad: intensidadGuardada(f.intensidad),
            objetivo: f.objetivo,
            actividad: f.actividad,
            puntos: f.puntos,
            contenidoId: f.contenido_id,
          })),
      },
      jugadores: (jugadores.data ?? [])
        .filter((j) => j.rutina_id === rutina.id)
        .map((j) => ({
          personaId: j.persona_id,
          divisionAnioId: j.division_anio_id,
        })),
    }));
  }

  return {
    async jugadorEnPlantelDelAnio(clubId, personaId, divisionAnioId, anio) {
      const { data: anioFila, error: errorAnio } = await supabase
        .from("division_anio")
        .select("id, club_id, anio, division ( nombre, archivado_en )")
        .eq("club_id", clubId)
        .eq("id", divisionAnioId)
        .eq("anio", anio)
        .maybeSingle();
      if (errorAnio) throw errorAnio;
      if (!anioFila) return null;
      const divisionMeta = anioFila.division as
        | { nombre: string; archivado_en: string | null }
        | { nombre: string; archivado_en: string | null }[]
        | null;
      const divisionFila = Array.isArray(divisionMeta) ? divisionMeta[0] : divisionMeta;
      if (divisionFila?.archivado_en) return null;

      const { data: plantel, error: errorPlantel } = await supabase
        .from("plantel_jugador")
        .select("persona_id")
        .eq("club_id", clubId)
        .eq("division_anio_id", divisionAnioId)
        .eq("persona_id", personaId)
        .maybeSingle();
      if (errorPlantel) throw errorPlantel;
      if (!plantel) return null;

      const { data: exclusiones, error: errorExclusion } = await supabase.rpc(
        "exclusiones_activas_de_divisiones",
        { p_club_id: clubId, p_division_anio_ids: [divisionAnioId] },
      );
      if (errorExclusion) throw errorExclusion;
      if ((exclusiones ?? []).some((fila) => fila.persona_id === personaId)) return null;

      const { data: persona, error: errorPersona } = await supabase
        .from("persona")
        .select("id, nombre, apellido")
        .eq("club_id", clubId)
        .eq("id", personaId)
        .maybeSingle();
      if (errorPersona) throw errorPersona;
      if (!persona) return null;

      return {
        personaId,
        divisionAnioId,
        clubId,
        anio: anioFila.anio,
        nombre: `${persona.nombre} ${persona.apellido}`.trim(),
        divisionNombre: divisionFila?.nombre ?? "División",
      } satisfies JugadorEnPlantelDelAnio;
    },

    async contenidoEsDelClub(clubId, contenidoId) {
      const { data, error } = await supabase
        .from("contenido")
        .select("id")
        .eq("club_id", clubId)
        .eq("id", contenidoId)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },

    async crear(rutina) {
      const id = crypto.randomUUID();
      const { error: errorRutina } = await supabase.from("rutina_ratos_libres").insert({
        id,
        club_id: rutina.clubId,
        tipo: "grupo",
      });
      if (errorRutina) throw errorRutina;

      try {
        const { error: errorObj } = await supabase.from("rutina_ratos_libres_objetivo").insert(
          rutina.cuerpo.objetivos.map((texto, i) => ({
            rutina_id: id,
            club_id: rutina.clubId,
            orden: i + 1,
            texto,
          })),
        );
        if (errorObj) throw errorObj;

        const { error: errorFilas } = await supabase.from("rutina_ratos_libres_fila").insert(
          rutina.cuerpo.filas.map((fila, i) => ({
            rutina_id: id,
            club_id: rutina.clubId,
            orden: i + 1,
            bloque: fila.bloque,
            minutos: fila.minutos,
            intensidad: fila.intensidad,
            objetivo: fila.objetivo,
            actividad: fila.actividad,
            puntos: fila.puntos,
            contenido_id: fila.contenidoId,
          })),
        );
        if (errorFilas) throw errorFilas;

        const { error: errorJugadores } = await supabase.from("rutina_ratos_libres_jugador").insert(
          rutina.jugadores.map((j) => ({
            rutina_id: id,
            persona_id: j.personaId,
            club_id: rutina.clubId,
            division_anio_id: j.divisionAnioId,
          })),
        );
        if (errorJugadores) throw errorJugadores;
        return id;
      } catch (error) {
        await supabase
          .from("rutina_ratos_libres")
          .delete()
          .eq("id", id)
          .eq("club_id", rutina.clubId);
        throw error;
      }
    },

    async listar(clubId) {
      const { data, error } = await supabase
        .from("rutina_ratos_libres")
        .select("id")
        .eq("club_id", clubId)
        .eq("tipo", "grupo")
        .order("creado_en", { ascending: false });
      if (error) throw error;
      return armarRutinas(clubId, data ?? []);
    },

    async porId(clubId, id) {
      const { data, error } = await supabase
        .from("rutina_ratos_libres")
        .select("id")
        .eq("club_id", clubId)
        .eq("id", id)
        .eq("tipo", "grupo")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const rutinas = await armarRutinas(clubId, [data]);
      return rutinas[0] ?? null;
    },
  };
}
