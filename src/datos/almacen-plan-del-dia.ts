import type { SupabaseClient } from "@supabase/supabase-js";
import { esIntensidadPlan, type IntensidadPlan } from "@/dominio/plan-del-dia";
import type {
  AlmacenPlanDelDia,
  DivisionAnioDelPlan,
  PlanDelDiaPersistido,
  SesionDelPlan,
} from "./plan-del-dia";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

function intensidadGuardada(valor: string): IntensidadPlan {
  return esIntensidadPlan(valor) ? valor : "MEDIA";
}

export function almacenPlanDelDia(supabase: Cliente): AlmacenPlanDelDia {
  async function armarPlanes(
    clubId: string,
    planes: { id: string; fecha: string }[],
  ): Promise<PlanDelDiaPersistido[]> {
    if (planes.length === 0) return [];
    const ids = planes.map((p) => p.id);
    const [objetivos, filas, vinculos] = await Promise.all([
      supabase
        .from("plan_del_dia_objetivo")
        .select("plan_id, orden, texto")
        .eq("club_id", clubId)
        .in("plan_id", ids)
        .order("orden"),
      supabase
        .from("plan_del_dia_fila")
        .select(
          "plan_id, orden, bloque, minutos, intensidad, objetivo, actividad, puntos, contenido_id",
        )
        .eq("club_id", clubId)
        .in("plan_id", ids)
        .order("orden"),
      supabase
        .from("plan_del_dia_sesion")
        .select("plan_id, sesion_id, division_anio_id")
        .eq("club_id", clubId)
        .in("plan_id", ids),
    ]);
    if (objetivos.error) throw objetivos.error;
    if (filas.error) throw filas.error;
    if (vinculos.error) throw vinculos.error;

    return planes.map((plan) => ({
      id: plan.id,
      clubId,
      fecha: plan.fecha,
      cuerpo: {
        objetivos: (objetivos.data ?? [])
          .filter((o) => o.plan_id === plan.id)
          .sort((a, b) => a.orden - b.orden)
          .map((o) => o.texto),
        filas: (filas.data ?? [])
          .filter((f) => f.plan_id === plan.id)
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
      vinculos: (vinculos.data ?? [])
        .filter((v) => v.plan_id === plan.id)
        .map((v) => ({ divisionAnioId: v.division_anio_id, sesionId: v.sesion_id })),
    }));
  }

  return {
    async divisionAnioDelAnio(clubId, divisionId, anio) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("id, club_id, division_id, anio, division ( nombre )")
        .eq("club_id", clubId)
        .eq("division_id", divisionId)
        .eq("anio", anio)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const division = data.division as { nombre: string } | { nombre: string }[] | null;
      const nombre = Array.isArray(division) ? division[0]?.nombre : division?.nombre;
      return {
        divisionId: data.division_id,
        divisionAnioId: data.id,
        clubId: data.club_id,
        anio: data.anio,
        nombre: nombre ?? "División",
      } satisfies DivisionAnioDelPlan;
    },

    async sesionesDeDivisionAnioEnFecha(clubId, divisionAnioId, fecha) {
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .select("id, club_id, division_anio_id, fecha, hora_inicio, hora_fin")
        .eq("club_id", clubId)
        .eq("division_anio_id", divisionAnioId)
        .eq("fecha", fecha);
      if (error) throw error;
      return (data ?? []).map(
        (fila): SesionDelPlan => ({
          id: fila.id,
          clubId: fila.club_id,
          divisionAnioId: fila.division_anio_id,
          fecha: fila.fecha,
          horaInicio: String(fila.hora_inicio).slice(0, 5),
          horaFin: String(fila.hora_fin).slice(0, 5),
        }),
      );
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

    async sesionYaTienePlan(clubId, sesionId) {
      const { data, error } = await supabase
        .from("plan_del_dia_sesion")
        .select("sesion_id")
        .eq("club_id", clubId)
        .eq("sesion_id", sesionId)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },

    async crear(plan) {
      const id = crypto.randomUUID();
      const { error: errorPlan } = await supabase.from("plan_del_dia").insert({
        id,
        club_id: plan.clubId,
        fecha: plan.fecha,
      });
      if (errorPlan) throw errorPlan;

      try {
        const { error: errorObj } = await supabase.from("plan_del_dia_objetivo").insert(
          plan.cuerpo.objetivos.map((texto, i) => ({
            plan_id: id,
            club_id: plan.clubId,
            orden: i + 1,
            texto,
          })),
        );
        if (errorObj) throw errorObj;

        const { error: errorFilas } = await supabase.from("plan_del_dia_fila").insert(
          plan.cuerpo.filas.map((fila, i) => ({
            plan_id: id,
            club_id: plan.clubId,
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

        const { error: errorVinculos } = await supabase.from("plan_del_dia_sesion").insert(
          plan.vinculos.map((v) => ({
            plan_id: id,
            sesion_id: v.sesionId,
            club_id: plan.clubId,
            division_anio_id: v.divisionAnioId,
          })),
        );
        if (errorVinculos) throw errorVinculos;
        return id;
      } catch (error) {
        await supabase.from("plan_del_dia").delete().eq("id", id).eq("club_id", plan.clubId);
        throw error;
      }
    },

    async listar(clubId) {
      const { data, error } = await supabase
        .from("plan_del_dia")
        .select("id, fecha")
        .eq("club_id", clubId)
        .order("fecha", { ascending: false });
      if (error) throw error;
      return armarPlanes(clubId, data ?? []);
    },

    async porSesion(clubId, sesionId) {
      const { data, error } = await supabase
        .from("plan_del_dia_sesion")
        .select("plan_id")
        .eq("club_id", clubId)
        .eq("sesion_id", sesionId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return this.porId(clubId, data.plan_id);
    },

    async porId(clubId, id) {
      const { data, error } = await supabase
        .from("plan_del_dia")
        .select("id, fecha")
        .eq("club_id", clubId)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const planes = await armarPlanes(clubId, [data]);
      return planes[0] ?? null;
    },
  };
}
