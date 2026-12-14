import type { SupabaseClient } from "@supabase/supabase-js";
import { CONDICION_VACIA, condicionEfectiva, validarCondicion, type Condicion } from "@/dominio/condicion";
import { textoLugar, type LugarVisible } from "@/dominio/esquema-semanal";
import {
  motivoNoPuedeAnotar,
  nombreCompleto,
  personaDelSocio,
} from "@/dominio/jugadores";
import {
  esParticipacion,
  esPresencia,
  type JugadorParaPase,
  type MarcaAsistencia,
  type Participacion,
  type Presencia,
} from "@/dominio/asistencia";
import type { MarcaParaResumen, SesionParaResumen } from "@/dominio/resumen-asistencia";
import { sexoGuardado } from "./consultas/socios";
import type { AlmacenAsistencia, SesionDePase } from "./asistencia";
import type { Database, Json } from "./tipos";

type Cliente = SupabaseClient<Database>;

function condicionGuardada(valor: Json): Condicion {
  const validacion = validarCondicion(valor);
  return validacion.ok ? validacion.condicion : CONDICION_VACIA;
}

function uno<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

function horaCorta(valor: string): string {
  return valor.slice(0, 5);
}

type FilaSesion = {
  id: string;
  club_id: string;
  division_anio_id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  nota: string | null;
  lugar_externo: string | null;
  lugar_externo_maps_url: string | null;
  suspendida: boolean;
  motivo_suspension: string | null;
  division_anio: {
    anio: number;
    division_id: string;
    division: { nombre: string } | { nombre: string }[] | null;
  } | null;
  instalacion: {
    nombre: string;
    sede: { nombre: string } | { nombre: string }[] | null;
  } | null;
};

const SELECT_SESION = `
  id,
  club_id,
  division_anio_id,
  fecha,
  hora_inicio,
  hora_fin,
  nota,
  lugar_externo,
  lugar_externo_maps_url,
  suspendida,
  motivo_suspension,
  division_anio!sesion_entrenamiento_anio_club_fkey (
    anio,
    division_id,
    division!division_anio_division_fkey ( nombre )
  ),
  instalacion (
    nombre,
    sede ( nombre )
  )
`;

function lugarDe(fila: FilaSesion): LugarVisible {
  if (fila.lugar_externo) {
    return { tipo: "externo", nombre: fila.lugar_externo, mapsUrl: fila.lugar_externo_maps_url };
  }
  const sede = uno(fila.instalacion?.sede ?? null);
  return {
    tipo: "instalacion",
    sedeNombre: sede?.nombre ?? "Sede",
    instalacionNombre: fila.instalacion?.nombre ?? "Instalación",
    nota: fila.nota,
  };
}

function sesionDeFila(fila: FilaSesion): SesionDePase | null {
  const anio = fila.division_anio;
  const division = uno(anio?.division ?? null);
  if (!anio || !division) return null;
  return {
    id: fila.id,
    clubId: fila.club_id,
    divisionId: anio.division_id,
    divisionAnioId: fila.division_anio_id,
    divisionNombre: division.nombre,
    anio: anio.anio,
    fecha: fila.fecha,
    horaInicio: horaCorta(fila.hora_inicio),
    horaFin: horaCorta(fila.hora_fin),
    lugarTexto: textoLugar(lugarDe(fila)),
    suspendida: fila.suspendida,
    motivoSuspension: fila.motivo_suspension,
  };
}

type FilaSocio = {
  id: string;
  nombre: string;
  apellido: string;
  nacimiento: string;
  sexo: string;
};

type FilaMarca = {
  persona_id: string;
  presencia: string;
  participacion: string | null;
  justificada: boolean | null;
  nota: string | null;
};

function marcaDe(fila: FilaMarca): MarcaAsistencia | null {
  if (!esPresencia(fila.presencia)) return null;
  if (fila.presencia === "presente") {
    if (fila.participacion === null || !esParticipacion(fila.participacion)) return null;
    if (fila.justificada === true) return null;
    return {
      personaId: fila.persona_id,
      presencia: "presente",
      participacion: fila.participacion,
      justificada: fila.justificada,
      nota: fila.nota,
    };
  }
  if (fila.participacion !== null) return null;
  if (fila.justificada !== true && fila.justificada !== false) return null;
  return {
    personaId: fila.persona_id,
    presencia: "ausente",
    participacion: null,
    justificada: fila.justificada,
    nota: fila.nota,
  };
}

function filaDeMarca(
  clubId: string,
  sesionId: string,
  marca: MarcaAsistencia,
): {
  club_id: string;
  sesion_id: string;
  persona_id: string;
  presencia: Presencia;
  participacion: Participacion | null;
  justificada: boolean | null;
  nota: string | null;
} {
  return {
    club_id: clubId,
    sesion_id: sesionId,
    persona_id: marca.personaId,
    presencia: marca.presencia,
    participacion: marca.participacion,
    justificada: marca.justificada,
    nota: marca.nota,
  };
}

/** Borde con Supabase para el pase de asistencia. Solo lee el plantel de jugadores. */
export function almacenAsistencia(supabase: Cliente): AlmacenAsistencia {
  return {
    async buscarSesion(clubId, divisionId, anio, sesionId) {
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .select(SELECT_SESION)
        .eq("id", sesionId)
        .eq("club_id", clubId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const sesion = sesionDeFila(data as unknown as FilaSesion);
      if (!sesion || sesion.divisionId !== divisionId || sesion.anio !== anio) return null;
      return sesion;
    },
    async jugadoresDelPlantel(divisionAnioId) {
      const { data: anio, error: errorAnio } = await supabase
        .from("division_anio")
        .select("anio, division_id, deporte_id, club_id")
        .eq("id", divisionAnioId)
        .maybeSingle();
      if (errorAnio) throw errorAnio;
      if (!anio) return [];

      const [{ data: plantel, error: errorPlantel }, condiciones] = await Promise.all([
        supabase
          .from("plantel_jugador")
          .select("persona_id")
          .eq("division_anio_id", divisionAnioId),
        condicionesDelAnio(supabase, anio),
      ]);
      if (errorPlantel) throw errorPlantel;
      const ids = (plantel ?? []).map((fila) => fila.persona_id);
      if (ids.length === 0) return [];

      const { data: socios, error: errorSocios } = await supabase
        .from("persona")
        .select("id, nombre, apellido, nacimiento, sexo")
        .in("id", ids);
      if (errorSocios) throw errorSocios;

      const porId = new Map((socios ?? []).map((fila) => [fila.id, fila]));
      const jugadores: (JugadorParaPase & { apellido: string; nombrePila: string })[] = [];
      for (const personaId of ids) {
        const socio = porId.get(personaId);
        if (!socio) continue;
        jugadores.push(jugadorDe(socio, anio.anio, condiciones));
      }
      jugadores.sort(
        (a, b) =>
          a.apellido.localeCompare(b.apellido, "es") ||
          a.nombrePila.localeCompare(b.nombrePila, "es") ||
          a.personaId.localeCompare(b.personaId),
      );
      return jugadores.map(({ personaId, nombre, enConflicto }) => ({
        personaId,
        nombre,
        enConflicto,
      }));
    },
    async marcasDeSesion(sesionId) {
      const { data, error } = await supabase
        .from("asistencia_entrenamiento")
        .select("persona_id, presencia, participacion, justificada, nota")
        .eq("sesion_id", sesionId);
      if (error) throw error;
      return (data ?? []).flatMap((fila) => {
        const marca = marcaDe(fila as FilaMarca);
        return marca ? [marca] : [];
      });
    },
    async sesionesDeLaDivisionAnio(divisionAnioId) {
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .select("id, fecha, suspendida")
        .eq("division_anio_id", divisionAnioId);
      if (error) throw error;
      return (data ?? []).map((fila) => ({
        id: fila.id,
        fecha: fila.fecha.slice(0, 10),
        suspendida: fila.suspendida,
      }));
    },
    async marcasDeLaDivisionAnio(divisionAnioId) {
      const { data: sesiones, error: errorSesiones } = await supabase
        .from("sesion_entrenamiento")
        .select("id")
        .eq("division_anio_id", divisionAnioId);
      if (errorSesiones) throw errorSesiones;
      const ids = (sesiones ?? []).map((fila) => fila.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("asistencia_entrenamiento")
        .select("sesion_id, persona_id, presencia, participacion, justificada")
        .in("sesion_id", ids);
      if (error) throw error;
      return (data ?? []).flatMap((fila) => {
        const marca = marcaDe({
          persona_id: fila.persona_id,
          presencia: fila.presencia,
          participacion: fila.participacion,
          justificada: fila.justificada,
          nota: null,
        });
        if (!marca) return [];
        return [
          {
            sesionId: fila.sesion_id,
            personaId: marca.personaId,
            presencia: marca.presencia,
            participacion: marca.participacion,
            justificada: marca.justificada,
          },
        ];
      });
    },
    async reemplazarMarcasDelPlantel(input) {
      if (input.marcas.length > 0) {
        const { error } = await supabase.from("asistencia_entrenamiento").upsert(
          input.marcas.map((marca) => filaDeMarca(input.clubId, input.sesionId, marca)),
          { onConflict: "sesion_id,persona_id" },
        );
        if (error) throw error;
      }
      const quedaron = new Set(input.marcas.map((marca) => marca.personaId));
      const omitidos = input.plantelIds.filter((personaId) => !quedaron.has(personaId));
      if (omitidos.length === 0) return;
      const { error } = await supabase
        .from("asistencia_entrenamiento")
        .delete()
        .eq("sesion_id", input.sesionId)
        .in("persona_id", omitidos);
      if (error) throw error;
    },
  };
}

/** Sesiones y marcas del club, para el resumen en la ficha del socio. */
export async function asistenciaDelClub(
  supabase: Cliente,
  clubId: string,
): Promise<{
  sesiones: (SesionParaResumen & { divisionAnioId: string })[];
  marcas: MarcaParaResumen[];
}> {
  const [sesiones, marcas] = await Promise.all([
    supabase
      .from("sesion_entrenamiento")
      .select("id, division_anio_id, fecha, suspendida")
      .eq("club_id", clubId),
    supabase
      .from("asistencia_entrenamiento")
      .select("sesion_id, persona_id, presencia, participacion, justificada")
      .eq("club_id", clubId),
  ]);
  if (sesiones.error) throw sesiones.error;
  if (marcas.error) throw marcas.error;
  return {
    sesiones: (sesiones.data ?? []).map((fila) => ({
      id: fila.id,
      divisionAnioId: fila.division_anio_id,
      fecha: fila.fecha.slice(0, 10),
      suspendida: fila.suspendida,
    })),
    marcas: (marcas.data ?? []).flatMap((fila) => {
      const marca = marcaDe({
        persona_id: fila.persona_id,
        presencia: fila.presencia,
        participacion: fila.participacion,
        justificada: fila.justificada,
        nota: null,
      });
      if (!marca) return [];
      return [
        {
          sesionId: fila.sesion_id,
          personaId: marca.personaId,
          presencia: marca.presencia,
          participacion: marca.participacion,
          justificada: marca.justificada,
        },
      ];
    }),
  };
}

async function condicionesDelAnio(
  supabase: Cliente,
  anio: { division_id: string; deporte_id: string; club_id: string },
): Promise<Condicion[]> {
  const [division, deporte, club] = await Promise.all([
    supabase.from("division").select("condicion").eq("id", anio.division_id).maybeSingle(),
    supabase.from("deporte").select("condicion").eq("id", anio.deporte_id).maybeSingle(),
    supabase
      .from("club_deporte")
      .select("condicion")
      .eq("club_id", anio.club_id)
      .eq("deporte_id", anio.deporte_id)
      .maybeSingle(),
  ]);
  if (division.error) throw division.error;
  if (deporte.error) throw deporte.error;
  if (club.error) throw club.error;
  return [
    condicionGuardada(deporte.data?.condicion ?? null),
    condicionGuardada(club.data?.condicion ?? null),
    condicionGuardada(division.data?.condicion ?? null),
  ];
}

function jugadorDe(
  socio: FilaSocio,
  anio: number,
  condiciones: Condicion[],
): JugadorParaPase & { apellido: string; nombrePila: string } {
  const ficha = {
    id: socio.id,
    nombre: socio.nombre,
    apellido: socio.apellido,
    sexo: sexoGuardado(socio.sexo),
    nacimiento: socio.nacimiento,
  };
  const motivo = motivoNoPuedeAnotar(
    condicionEfectiva(...condiciones),
    personaDelSocio(ficha),
    anio,
  );
  return {
    personaId: socio.id,
    nombre: nombreCompleto(ficha),
    apellido: socio.apellido,
    nombrePila: socio.nombre,
    enConflicto: motivo !== null,
  };
}
