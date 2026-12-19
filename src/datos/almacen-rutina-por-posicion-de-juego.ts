import type { SupabaseClient } from "@supabase/supabase-js";
import { esIntensidadPlan, type IntensidadPlan } from "@/dominio/plan-del-dia";
import type {
  AlmacenRutinaPorPosicionDeJuego,
  DivisionDelAnioParaRutina,
  JugadorDelPlantelConPosiciones,
  RutinaPorPosicionPersistida,
} from "./rutina-por-posicion-de-juego";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

function intensidadGuardada(valor: string): IntensidadPlan {
  return esIntensidadPlan(valor) ? valor : "MEDIA";
}

export function almacenRutinaPorPosicionDeJuego(
  supabase: Cliente,
): AlmacenRutinaPorPosicionDeJuego {
  async function armarRutinas(
    clubId: string,
    rutinas: { id: string }[],
  ): Promise<RutinaPorPosicionPersistida[]> {
    if (rutinas.length === 0) return [];
    const ids = rutinas.map((r) => r.id);
    const [objetivos, filas, divisiones, posiciones, alcanzados, coincidencias] =
      await Promise.all([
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
          .from("rutina_ratos_libres_division")
          .select("rutina_id, division_anio_id")
          .eq("club_id", clubId)
          .in("rutina_id", ids),
        supabase
          .from("rutina_ratos_libres_posicion")
          .select("rutina_id, posicion_id")
          .eq("club_id", clubId)
          .in("rutina_id", ids),
        supabase
          .from("rutina_ratos_libres_alcanzado")
          .select("rutina_id, persona_id, division_anio_id")
          .eq("club_id", clubId)
          .in("rutina_id", ids),
        supabase
          .from("rutina_ratos_libres_jugador_posicion")
          .select("rutina_id, persona_id, posicion_id")
          .eq("club_id", clubId)
          .in("rutina_id", ids),
      ]);
    if (objetivos.error) throw objetivos.error;
    if (filas.error) throw filas.error;
    if (divisiones.error) throw divisiones.error;
    if (posiciones.error) throw posiciones.error;
    if (alcanzados.error) throw alcanzados.error;
    if (coincidencias.error) throw coincidencias.error;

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
      divisionAnioIds: (divisiones.data ?? [])
        .filter((d) => d.rutina_id === rutina.id)
        .map((d) => d.division_anio_id),
      posicionesIds: (posiciones.data ?? [])
        .filter((p) => p.rutina_id === rutina.id)
        .map((p) => p.posicion_id),
      jugadores: (alcanzados.data ?? [])
        .filter((j) => j.rutina_id === rutina.id)
        .map((j) => ({
          personaId: j.persona_id,
          divisionAnioId: j.division_anio_id,
          posicionesQueCorresponden: [
            ...new Set(
              (coincidencias.data ?? [])
                .filter((c) => c.rutina_id === rutina.id && c.persona_id === j.persona_id)
                .map((c) => c.posicion_id),
            ),
          ],
        })),
    }));
  }

  return {
    async divisionDelAnio(clubId, divisionAnioId, anio) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("id, club_id, anio, deporte_id, division ( nombre, archivado_en )")
        .eq("club_id", clubId)
        .eq("id", divisionAnioId)
        .eq("anio", anio)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const divisionMeta = data.division as
        | { nombre: string; archivado_en: string | null }
        | { nombre: string; archivado_en: string | null }[]
        | null;
      const divisionFila = Array.isArray(divisionMeta) ? divisionMeta[0] : divisionMeta;
      return {
        divisionAnioId: data.id,
        clubId: data.club_id,
        anio: data.anio,
        deporteId: data.deporte_id,
        nombre: divisionFila?.nombre ?? "División",
        archivada: Boolean(divisionFila?.archivado_en),
      } satisfies DivisionDelAnioParaRutina;
    },

    async posicionDelDeporte(deporteId, posicionId) {
      const { data, error } = await supabase
        .from("posicion_de_juego")
        .select("id, deporte_id")
        .eq("id", posicionId)
        .eq("deporte_id", deporteId)
        .maybeSingle();
      if (error) throw error;
      return data ? { id: data.id, deporteId: data.deporte_id } : null;
    },

    async plantelActualConPosiciones(clubId, divisionAnioId, deporteId, anio) {
      const division = await this.divisionDelAnio(clubId, divisionAnioId, anio);
      if (!division || division.archivada) return [];

      const { data: plantel, error: errorPlantel } = await supabase
        .from("plantel_jugador")
        .select("persona_id")
        .eq("club_id", clubId)
        .eq("division_anio_id", divisionAnioId);
      if (errorPlantel) throw errorPlantel;

      const { data: exclusiones, error: errorExclusion } = await supabase.rpc(
        "exclusiones_activas_de_divisiones",
        { p_club_id: clubId, p_division_anio_ids: [divisionAnioId] },
      );
      if (errorExclusion) throw errorExclusion;
      const excluidos = new Set((exclusiones ?? []).map((fila) => fila.persona_id));
      const actuales = (plantel ?? []).filter((fila) => !excluidos.has(fila.persona_id));
      const personaIds = actuales.map((fila) => fila.persona_id);
      if (personaIds.length === 0) return [];

      const [{ data: personas, error: errorPersonas }, { data: listas, error: errorListas }] =
        await Promise.all([
          supabase
            .from("persona")
            .select("id, nombre, apellido")
            .eq("club_id", clubId)
            .in("id", personaIds),
          supabase
            .from("posicion_de_juego_persona")
            .select("persona_id, posicion_id")
            .eq("club_id", clubId)
            .eq("deporte_id", deporteId)
            .in("persona_id", personaIds),
        ]);
      if (errorPersonas) throw errorPersonas;
      if (errorListas) throw errorListas;

      const nombrePorId = new Map(
        (personas ?? []).map((p) => [p.id, `${p.nombre} ${p.apellido}`.trim()]),
      );
      const posicionesPorPersona = new Map<string, string[]>();
      for (const fila of listas ?? []) {
        const lista = posicionesPorPersona.get(fila.persona_id) ?? [];
        lista.push(fila.posicion_id);
        posicionesPorPersona.set(fila.persona_id, lista);
      }

      const jugadores: JugadorDelPlantelConPosiciones[] = [];
      for (const fila of actuales) {
        const nombre = nombrePorId.get(fila.persona_id);
        if (!nombre) continue;
        jugadores.push({
          personaId: fila.persona_id,
          divisionAnioId,
          nombre,
          divisionNombre: division.nombre,
          posicionesIds: posicionesPorPersona.get(fila.persona_id) ?? [],
          deporteId,
        });
      }
      return jugadores;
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
        tipo: "posiciones",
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

        const { error: errorDivisiones } = await supabase
          .from("rutina_ratos_libres_division")
          .insert(
            rutina.divisionAnioIds.map((divisionAnioId) => ({
              rutina_id: id,
              club_id: rutina.clubId,
              division_anio_id: divisionAnioId,
            })),
          );
        if (errorDivisiones) throw errorDivisiones;

        const { error: errorPosiciones } = await supabase
          .from("rutina_ratos_libres_posicion")
          .insert(
            rutina.posicionesIds.map((posicionId) => ({
              rutina_id: id,
              club_id: rutina.clubId,
              posicion_id: posicionId,
            })),
          );
        if (errorPosiciones) throw errorPosiciones;

        const { error: errorAlcanzados } = await supabase
          .from("rutina_ratos_libres_alcanzado")
          .insert(
            rutina.jugadores.map((j) => ({
              rutina_id: id,
              persona_id: j.personaId,
              club_id: rutina.clubId,
              division_anio_id: j.divisionAnioId,
            })),
          );
        if (errorAlcanzados) throw errorAlcanzados;

        const coincidenciasVistas = new Set<string>();
        const coincidencias: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          posicion_id: string;
        }[] = [];
        for (const jugador of rutina.jugadores) {
          for (const posicionId of jugador.posicionesQueCorresponden) {
            const clave = `${jugador.personaId}:${posicionId}`;
            if (coincidenciasVistas.has(clave)) continue;
            coincidenciasVistas.add(clave);
            coincidencias.push({
              rutina_id: id,
              persona_id: jugador.personaId,
              club_id: rutina.clubId,
              posicion_id: posicionId,
            });
          }
        }
        if (coincidencias.length > 0) {
          const { error: errorCoincidencias } = await supabase
            .from("rutina_ratos_libres_jugador_posicion")
            .insert(coincidencias);
          if (errorCoincidencias) throw errorCoincidencias;
        }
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
        .eq("tipo", "posiciones")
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
        .eq("tipo", "posiciones")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const rutinas = await armarRutinas(clubId, [data]);
      return rutinas[0] ?? null;
    },
  };
}
