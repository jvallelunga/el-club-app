import type { SupabaseClient } from "@supabase/supabase-js";
import { periodoEfectivoDeDivisionAnio } from "@/dominio/division-anio";
import { DIAS_DE_SEMANA, type DiaSemana } from "@/dominio/esquema-semanal";
import type {
  AlmacenEsquemaSemanal,
  AnioDeDivision,
  EsquemaGuardado,
  InstalacionDelClub,
} from "./esquema-semanal";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

type FilaAnio = {
  id: string;
  division_id: string;
  club_id: string;
  deporte_id: string;
  anio: number;
  inicio_actividades: string | null;
  fin_actividades: string | null;
};

const SELECT_ANIO = "id, division_id, club_id, deporte_id, anio, inicio_actividades, fin_actividades";

type FilaEsquema = {
  id: string;
  club_id: string;
  division_anio_id: string;
  hora_inicio: string;
  hora_fin: string;
  instalacion_id: string | null;
  nota: string | null;
  lugar_externo: string | null;
  lugar_externo_maps_url: string | null;
  division_anio: {
    anio: number;
    inicio_actividades: string | null;
    fin_actividades: string | null;
    division_id: string;
    division: { nombre: string } | { nombre: string }[] | null;
  } | null;
  esquema_semanal_dia: { dia: number }[] | null;
  instalacion: {
    nombre: string;
    sede_id: string;
    sede: { nombre: string } | { nombre: string }[] | null;
  } | null;
};

function anioDeFila(fila: FilaAnio): AnioDeDivision {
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

function uno<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

function horaCorta(valor: string): string {
  return valor.slice(0, 5);
}

function diasDe(filas: { dia: number }[] | null): DiaSemana[] {
  const validos = DIAS_DE_SEMANA.map((item) => item.dia);
  return (filas ?? [])
    .map((fila) => fila.dia)
    .filter((dia): dia is DiaSemana => validos.some((item) => item === dia))
    .sort((a, b) => a - b);
}

function esquemaDeFila(fila: FilaEsquema): EsquemaGuardado | null {
  const anio = fila.division_anio;
  const division = uno(anio?.division ?? null);
  if (!anio || !division) return null;
  const instalacion = fila.instalacion;
  const sede = uno(instalacion?.sede ?? null);
  const periodo = periodoEfectivoDeDivisionAnio({
    anio: anio.anio,
    inicio: anio.inicio_actividades,
    fin: anio.fin_actividades,
  });
  return {
    id: fila.id,
    divisionAnioId: fila.division_anio_id,
    clubId: fila.club_id,
    divisionId: anio.division_id,
    divisionNombre: division.nombre,
    anio: anio.anio,
    periodo: { inicio: periodo.inicio, fin: periodo.fin },
    dias: diasDe(fila.esquema_semanal_dia),
    horaInicio: horaCorta(fila.hora_inicio),
    horaFin: horaCorta(fila.hora_fin),
    instalacionId: fila.instalacion_id,
    nota: fila.nota,
    lugarExterno: fila.lugar_externo,
    lugarExternoMapsUrl: fila.lugar_externo_maps_url,
    sedeId: instalacion?.sede_id ?? null,
    sedeNombre: sede?.nombre ?? null,
    instalacionNombre: instalacion?.nombre ?? null,
  };
}

const SELECT_ESQUEMA = `
  id,
  club_id,
  division_anio_id,
  hora_inicio,
  hora_fin,
  instalacion_id,
  nota,
  lugar_externo,
  lugar_externo_maps_url,
  division_anio!esquema_semanal_anio_club_fkey (
    anio,
    inicio_actividades,
    fin_actividades,
    division_id,
    division!division_anio_division_fkey ( nombre )
  ),
  esquema_semanal_dia ( dia ),
  instalacion (
    nombre,
    sede_id,
    sede ( nombre )
  )
`;

/** Borde con Supabase para los esquemas semanales de una división-año. */
export function almacenEsquemaSemanal(supabase: Cliente): AlmacenEsquemaSemanal {
  return {
    async buscarAnio(divisionId, anio) {
      const { data, error } = await supabase
        .from("division_anio")
        .select(SELECT_ANIO)
        .eq("division_id", divisionId)
        .eq("anio", anio)
        .maybeSingle();
      if (error) throw error;
      return data ? anioDeFila(data) : null;
    },
    async nombreDivision(divisionId) {
      const { data, error } = await supabase
        .from("division")
        .select("nombre")
        .eq("id", divisionId)
        .maybeSingle();
      if (error) throw error;
      return data?.nombre ?? null;
    },
    async listarDelClub(clubId) {
      const { data, error } = await supabase
        .from("esquema_semanal")
        .select(SELECT_ESQUEMA)
        .eq("club_id", clubId);
      if (error) throw error;
      return ((data ?? []) as unknown as FilaEsquema[]).flatMap((fila) => {
        const esquema = esquemaDeFila(fila);
        return esquema ? [esquema] : [];
      });
    },
    async datosDeInstalacion(clubId, instalacionId) {
      const { data, error } = await supabase
        .from("instalacion")
        .select("nombre, sede_id, sede!instalacion_sede_id_fkey ( id, nombre, club_id )")
        .eq("id", instalacionId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const sede = uno(
        data.sede as { id: string; nombre: string; club_id: string } | { id: string; nombre: string; club_id: string }[] | null,
      );
      if (!sede || sede.club_id !== clubId) return null;
      const encontrada: InstalacionDelClub = {
        sedeId: sede.id,
        sedeNombre: sede.nombre,
        instalacionNombre: data.nombre,
      };
      return encontrada;
    },
    async insertar(datos) {
      const { data, error } = await supabase
        .from("esquema_semanal")
        .insert({
          club_id: datos.clubId,
          division_anio_id: datos.divisionAnioId,
          hora_inicio: datos.horaInicio,
          hora_fin: datos.horaFin,
          instalacion_id: datos.instalacionId,
          nota: datos.nota,
          lugar_externo: datos.lugarExterno,
          lugar_externo_maps_url: datos.lugarExternoMapsUrl,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (datos.dias.length > 0) {
        const { error: errorDias } = await supabase.from("esquema_semanal_dia").insert(
          datos.dias.map((dia) => ({
            esquema_id: data.id,
            club_id: datos.clubId,
            dia,
          })),
        );
        if (errorDias) {
          await supabase.from("esquema_semanal").delete().eq("id", data.id);
          throw errorDias;
        }
      }
      return { ...datos, id: data.id };
    },
    async actualizar(esquemaId, divisionAnioId, datos) {
      const { data, error } = await supabase
        .from("esquema_semanal")
        .update({
          hora_inicio: datos.horaInicio,
          hora_fin: datos.horaFin,
          instalacion_id: datos.instalacionId,
          nota: datos.nota,
          lugar_externo: datos.lugarExterno,
          lugar_externo_maps_url: datos.lugarExternoMapsUrl,
        })
        .eq("id", esquemaId)
        .eq("division_anio_id", divisionAnioId)
        .select("id, club_id")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;

      const { data: actuales, error: errorLeer } = await supabase
        .from("esquema_semanal_dia")
        .select("dia")
        .eq("esquema_id", esquemaId);
      if (errorLeer) throw errorLeer;
      const ya = new Set((actuales ?? []).map((fila) => fila.dia));
      const quedan = new Set<number>(datos.dias);
      const agregar = datos.dias.filter((dia) => !ya.has(dia));
      const sacar = [...ya].filter((dia) => !quedan.has(dia));
      if (agregar.length > 0) {
        const { error: errorIns } = await supabase.from("esquema_semanal_dia").insert(
          agregar.map((dia) => ({
            esquema_id: esquemaId,
            club_id: data.club_id,
            dia,
          })),
        );
        if (errorIns) throw errorIns;
      }
      if (sacar.length > 0) {
        const { error: errorDel } = await supabase
          .from("esquema_semanal_dia")
          .delete()
          .eq("esquema_id", esquemaId)
          .in("dia", sacar);
        if (errorDel) throw errorDel;
      }

      const { data: fila, error: errorFila } = await supabase
        .from("esquema_semanal")
        .select(SELECT_ESQUEMA)
        .eq("id", esquemaId)
        .maybeSingle();
      if (errorFila) throw errorFila;
      if (!fila) return null;
      return esquemaDeFila(fila as unknown as FilaEsquema);
    },
    async borrar(esquemaId, divisionAnioId) {
      const { data, error } = await supabase
        .from("esquema_semanal")
        .delete()
        .eq("id", esquemaId)
        .eq("division_anio_id", divisionAnioId)
        .select("id");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async fijarPeriodo(divisionAnioId, inicio, fin) {
      const { data, error } = await supabase
        .from("division_anio")
        .update({ inicio_actividades: inicio, fin_actividades: fin })
        .eq("id", divisionAnioId)
        .select("id");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
  };
}
