import type { SupabaseClient } from "@supabase/supabase-js";
import { sesionTieneAsistencia } from "@/dominio/asistencia";
import type { OrigenSesion } from "@/dominio/sesion-entrenamiento";
import { almacenEsquemaSemanal } from "./almacen-esquema-semanal";
import type {
  AlmacenSesiones,
  CamposDeSesion,
  NuevaSesion,
  SesionPersistida,
} from "./sesiones";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

type FilaSesion = {
  id: string;
  club_id: string;
  division_anio_id: string;
  esquema_id: string | null;
  fecha_esquema: string | null;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  instalacion_id: string | null;
  nota: string | null;
  lugar_externo: string | null;
  lugar_externo_maps_url: string | null;
  origen: string;
  suspendida: boolean;
  motivo_suspension: string | null;
  modificada: boolean;
  division_anio: {
    anio: number;
    division_id: string;
    division: { nombre: string } | { nombre: string }[] | null;
  } | null;
  instalacion: {
    nombre: string;
    sede_id: string;
    sede: { nombre: string } | { nombre: string }[] | null;
  } | null;
};

function uno<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

function horaCorta(valor: string): string {
  return valor.slice(0, 5);
}

function origenDe(valor: string): OrigenSesion | null {
  if (valor === "esquema" || valor === "extra") return valor;
  return null;
}

/** True si hay al menos una marca. El plan no borra ni pisa esa sesión. */
function sesionDeFila(fila: FilaSesion, cantidadDeMarcas: number): SesionPersistida | null {
  const anio = fila.division_anio;
  const division = uno(anio?.division ?? null);
  const origen = origenDe(fila.origen);
  if (!anio || !division || !origen) return null;
  const instalacion = fila.instalacion;
  const sede = uno(instalacion?.sede ?? null);
  return {
    id: fila.id,
    clubId: fila.club_id,
    divisionAnioId: fila.division_anio_id,
    divisionId: anio.division_id,
    divisionNombre: division.nombre,
    anio: anio.anio,
    esquemaId: fila.esquema_id,
    origen,
    fechaEsquema: fila.fecha_esquema,
    fecha: fila.fecha,
    horaInicio: horaCorta(fila.hora_inicio),
    horaFin: horaCorta(fila.hora_fin),
    instalacionId: fila.instalacion_id,
    nota: fila.nota,
    lugarExterno: fila.lugar_externo,
    lugarExternoMapsUrl: fila.lugar_externo_maps_url,
    sedeId: instalacion?.sede_id ?? null,
    sedeNombre: sede?.nombre ?? null,
    instalacionNombre: instalacion?.nombre ?? null,
    suspendida: fila.suspendida,
    motivoSuspension: fila.motivo_suspension,
    modificada: fila.modificada,
    tieneAsistencia: sesionTieneAsistencia(cantidadDeMarcas),
  };
}

function cantidadesPorSesion(filas: { sesion_id: string }[]): Map<string, number> {
  const cantidades = new Map<string, number>();
  for (const fila of filas) {
    cantidades.set(fila.sesion_id, (cantidades.get(fila.sesion_id) ?? 0) + 1);
  }
  return cantidades;
}

const SELECT_SESION = `
  id,
  club_id,
  division_anio_id,
  esquema_id,
  fecha_esquema,
  fecha,
  hora_inicio,
  hora_fin,
  instalacion_id,
  nota,
  lugar_externo,
  lugar_externo_maps_url,
  origen,
  suspendida,
  motivo_suspension,
  modificada,
  division_anio!sesion_entrenamiento_anio_club_fkey (
    anio,
    division_id,
    division!division_anio_division_fkey ( nombre )
  ),
  instalacion (
    nombre,
    sede_id,
    sede ( nombre )
  )
`;

function columnas(datos: CamposDeSesion) {
  return {
    fecha: datos.fecha,
    hora_inicio: datos.horaInicio,
    hora_fin: datos.horaFin,
    instalacion_id: datos.instalacionId,
    nota: datos.nota,
    lugar_externo: datos.lugarExterno,
    lugar_externo_maps_url: datos.lugarExternoMapsUrl,
  };
}

function filaInsert(datos: NuevaSesion) {
  return {
    club_id: datos.clubId,
    division_anio_id: datos.divisionAnioId,
    esquema_id: datos.esquemaId,
    fecha_esquema: datos.fechaEsquema,
    origen: datos.origen,
    suspendida: datos.suspendida,
    motivo_suspension: datos.motivoSuspension,
    modificada: datos.modificada,
    ...columnas(datos),
  };
}

/** Borde con Supabase para las sesiones de entrenamiento. */
export function almacenSesiones(supabase: Cliente): AlmacenSesiones {
  const esquemas = almacenEsquemaSemanal(supabase);
  return {
    buscarAnio: (divisionId, anio) => esquemas.buscarAnio(divisionId, anio),
    nombreDivision: (divisionId) => esquemas.nombreDivision(divisionId),
    datosDeInstalacion: (clubId, instalacionId) => esquemas.datosDeInstalacion(clubId, instalacionId),
    async listarDelClub(clubId) {
      const [sesiones, marcas] = await Promise.all([
        supabase.from("sesion_entrenamiento").select(SELECT_SESION).eq("club_id", clubId),
        supabase.from("asistencia_entrenamiento").select("sesion_id").eq("club_id", clubId),
      ]);
      if (sesiones.error) throw sesiones.error;
      if (marcas.error) throw marcas.error;
      const cantidades = cantidadesPorSesion(marcas.data ?? []);
      return ((sesiones.data ?? []) as unknown as FilaSesion[]).flatMap((fila) => {
        const sesion = sesionDeFila(fila, cantidades.get(fila.id) ?? 0);
        return sesion ? [sesion] : [];
      });
    },
    async insertar(filas) {
      if (filas.length === 0) return [];
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .insert(filas.map(filaInsert))
        .select("id");
      if (error) throw error;
      const ids = data ?? [];
      if (ids.length !== filas.length) {
        throw new Error("No se pudieron guardar todas las sesiones.");
      }
      return filas.map((fila, indice) => ({
        ...fila,
        id: ids[indice]?.id ?? "",
        tieneAsistencia: false,
      }));
    },
    async actualizarGenerada(id, datos) {
      if (await tieneMarcas(supabase, [id])) return false;
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .update(columnas(datos))
        .eq("id", id)
        .eq("modificada", false)
        .eq("suspendida", false)
        .select("id");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async borrar(ids) {
      if (ids.length === 0) return;
      const protegidas = await idsConMarcas(supabase, ids);
      const borrables = ids.filter((id) => !protegidas.has(id));
      if (borrables.length === 0) return;
      const { error } = await supabase
        .from("sesion_entrenamiento")
        .delete()
        .in("id", [...borrables]);
      if (error) throw error;
    },
    async reprogramar(id, divisionAnioId, datos) {
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .update({ ...columnas(datos), modificada: true })
        .eq("id", id)
        .eq("division_anio_id", divisionAnioId)
        .select("id");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async fijarSuspension(id, divisionAnioId, suspendida, motivo) {
      const { data, error } = await supabase
        .from("sesion_entrenamiento")
        .update({ suspendida, motivo_suspension: motivo })
        .eq("id", id)
        .eq("division_anio_id", divisionAnioId)
        .select("id");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
  };
}

async function idsConMarcas(supabase: Cliente, ids: readonly string[]): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("asistencia_entrenamiento")
    .select("sesion_id")
    .in("sesion_id", [...ids]);
  if (error) throw error;
  return new Set((data ?? []).map((fila) => fila.sesion_id));
}

async function tieneMarcas(supabase: Cliente, ids: readonly string[]): Promise<boolean> {
  const conMarcas = await idsConMarcas(supabase, ids);
  return sesionTieneAsistencia(conMarcas.size);
}
