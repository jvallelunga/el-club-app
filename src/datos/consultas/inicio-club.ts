import "server-only";

import {
  ahoraDelClub,
  cantidadJugadoresUnicos,
  divisionesAnioParaJugadores,
  puedeVerLesionadosDelInicio,
  puedeVerSesionesDelInicio,
  proximasSesionesDeLaSemana,
  type PlantelParaInicio,
  type ResumenInicioClub,
  type SesionParaInicio,
} from "@/dominio/inicio-club";
import { tienePermiso, type PermisosEfectivos } from "@/dominio/permisos-efectivos";
import { almacenSesiones } from "../almacen-sesiones";
import { lesionadosActivosDelClub } from "../lesionados-activos";
import { almacenLesionados } from "../almacen-lesionados";
import { supabaseServidor } from "../supabase-servidor";

function lugarDe(sesion: {
  instalacionNombre: string | null;
  lugarExterno: string | null;
}): string {
  return sesion.instalacionNombre ?? sesion.lugarExterno ?? "Sin lugar";
}

async function plantelDelClub(clubId: string): Promise<PlantelParaInicio[]> {
  const supabase = await supabaseServidor();
  const [anios, plantel] = await Promise.all([
    supabase.from("division_anio").select("id, anio").eq("club_id", clubId),
    supabase.from("plantel_jugador").select("persona_id, division_anio_id").eq("club_id", clubId),
  ]);
  if (anios.error) throw anios.error;
  if (plantel.error) throw plantel.error;
  const anioPorId = new Map((anios.data ?? []).map((fila) => [fila.id, fila.anio]));
  const filas: PlantelParaInicio[] = [];
  for (const fila of plantel.data ?? []) {
    const anio = anioPorId.get(fila.division_anio_id);
    if (anio === undefined) continue;
    filas.push({
      personaId: fila.persona_id,
      divisionAnioId: fila.division_anio_id,
      anio,
    });
  }
  return filas;
}

async function sesionesDelClub(
  clubId: string,
  efectivos: PermisosEfectivos,
): Promise<SesionParaInicio[]> {
  const supabase = await supabaseServidor();
  const [sesiones, anios] = await Promise.all([
    almacenSesiones(supabase).listarDelClub(clubId),
    supabase.from("division_anio").select("id, deporte_id").eq("club_id", clubId),
  ]);
  if (anios.error) throw anios.error;
  const deportePorAnio = new Map((anios.data ?? []).map((fila) => [fila.id, fila.deporte_id]));
  return sesiones.flatMap((sesion) => {
    if (!tienePermiso(efectivos, "entrenamientos.ver", sesion.divisionAnioId)) return [];
    const deporteId = deportePorAnio.get(sesion.divisionAnioId);
    if (!deporteId) return [];
    return [
      {
        id: sesion.id,
        divisionAnioId: sesion.divisionAnioId,
        divisionId: sesion.divisionId,
        deporteId,
        divisionNombre: sesion.divisionNombre,
        fecha: sesion.fecha,
        horaInicio: sesion.horaInicio,
        horaFin: sesion.horaFin,
        lugar: lugarDe(sesion),
        suspendida: sesion.suspendida,
      },
    ];
  });
}

/** Conteos y próximas sesiones que este usuario puede ver en el inicio. */
export async function resumenInicioClub(input: {
  clubId: string;
  efectivos: PermisosEfectivos;
}): Promise<ResumenInicioClub> {
  const ahora = ahoraDelClub();
  const anio = Number(ahora.fecha.slice(0, 4));
  const visibles = divisionesAnioParaJugadores(input.efectivos);
  const verJugadores = visibles === null || visibles.size > 0;
  const verLesionados = puedeVerLesionadosDelInicio(input.efectivos);
  const verSesiones = puedeVerSesionesDelInicio(input.efectivos);

  const [plantel, lesionados, sesiones] = await Promise.all([
    verJugadores ? plantelDelClub(input.clubId) : Promise.resolve([]),
    verLesionados
      ? lesionadosActivosDelClub(
          { clubId: input.clubId, efectivos: input.efectivos, hoy: ahora.fecha },
          almacenLesionados(await supabaseServidor()),
        )
      : Promise.resolve([]),
    verSesiones ? sesionesDelClub(input.clubId, input.efectivos) : Promise.resolve([]),
  ]);

  const proximas = verSesiones ? proximasSesionesDeLaSemana(sesiones, ahora) : [];

  return {
    jugadores: verJugadores ? cantidadJugadoresUnicos(plantel, anio, visibles) : null,
    lesionados: verLesionados ? lesionados.length : null,
    sesionesDeLaSemana: verSesiones ? proximas.length : null,
    proximas,
  };
}
