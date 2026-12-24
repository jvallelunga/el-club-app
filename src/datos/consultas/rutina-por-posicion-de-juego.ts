import "server-only";

import type { ContenidoEnLista } from "@/dominio/contenidos";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import { PERMISO_GESTIONAR_PLAN, PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermiso, tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { posicionesOrdenadas } from "@/dominio/posiciones-de-juego";
import type { Resultado } from "@/dominio/resultado";
import type {
  DivisionParaArmarRutinaPorPosicion,
  JugadorParaArmarRutinaPorPosicion,
  PosicionParaArmarRutina,
  RutinaPorPosicionEnLista,
  RutinaPorPosicionVista,
} from "@/dominio/rutina-por-posicion-de-juego";
import { almacenContenidos } from "../almacen-contenidos";
import { almacenRutinaPorPosicionDeJuego } from "../almacen-rutina-por-posicion-de-juego";
import { contenidosDelClub } from "../contenidos";
import {
  rutinaPorPosicionDelClub,
  rutinasPorPosicionDelClub,
  type RutinaPorPosicionPersistida,
} from "../rutina-por-posicion-de-juego";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "./exigir-permiso";

async function nombresDePosiciones(ids: readonly string[]): Promise<Record<string, string>> {
  const resultado: Record<string, string> = {};
  if (ids.length === 0) return resultado;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("posicion_de_juego")
    .select("id, nombre")
    .in("id", [...new Set(ids)]);
  if (error) throw error;
  for (const fila of data ?? []) resultado[fila.id] = fila.nombre;
  return resultado;
}

async function nombresDeDivisiones(
  clubId: string,
  ids: readonly string[],
): Promise<Record<string, string>> {
  const resultado: Record<string, string> = {};
  if (ids.length === 0) return resultado;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, division ( nombre )")
    .eq("club_id", clubId)
    .in("id", [...new Set(ids)]);
  if (error) throw error;
  for (const fila of data ?? []) {
    const division = fila.division as { nombre: string } | { nombre: string }[] | null;
    const nombre = Array.isArray(division) ? division[0]?.nombre : division?.nombre;
    resultado[fila.id] = nombre ?? "División";
  }
  return resultado;
}

async function nombresDeJugadores(
  clubId: string,
  jugadores: readonly { personaId: string; divisionAnioId: string }[],
): Promise<Record<string, { nombre: string; divisionNombre: string }>> {
  const resultado: Record<string, { nombre: string; divisionNombre: string }> = {};
  if (jugadores.length === 0) return resultado;
  const supabase = await supabaseServidor();
  const personaIds = [...new Set(jugadores.map((j) => j.personaId))];
  const anioIds = [...new Set(jugadores.map((j) => j.divisionAnioId))];
  const [{ data: personas, error: errorPersonas }, divisiones] = await Promise.all([
    supabase
      .from("persona")
      .select("id, nombre, apellido")
      .eq("club_id", clubId)
      .in("id", personaIds),
    nombresDeDivisiones(clubId, anioIds),
  ]);
  if (errorPersonas) throw errorPersonas;
  const personaPorId = new Map(
    (personas ?? []).map((p) => [p.id, `${p.nombre} ${p.apellido}`.trim()]),
  );
  for (const jugador of jugadores) {
    resultado[`${jugador.personaId}:${jugador.divisionAnioId}`] = {
      nombre: personaPorId.get(jugador.personaId) ?? "Jugador",
      divisionNombre: divisiones[jugador.divisionAnioId] ?? "División",
    };
  }
  return resultado;
}

function nombresUnicos(ids: readonly string[], mapa: Record<string, string>): string[] {
  const vistos = new Set<string>();
  const nombres: string[] = [];
  for (const id of ids) {
    const nombre = mapa[id];
    if (!nombre || vistos.has(nombre)) continue;
    vistos.add(nombre);
    nombres.push(nombre);
  }
  return nombres;
}

export async function rutinasPorPosicionDelClubParaUsuario(
  clubId: string,
): Promise<Resultado<{ rutinas: RutinaPorPosicionEnLista[] }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) {
    return { ok: false, error: error ?? "No se pudieron cargar las rutinas." };
  }
  try {
    const rutinas = await rutinasPorPosicionDelClub(
      { clubId, efectivos },
      almacenRutinaPorPosicionDeJuego(await supabaseServidor()),
    );
    const posiciones = await nombresDePosiciones(rutinas.flatMap((r) => r.posicionesIds));
    const divisiones = await nombresDeDivisiones(
      clubId,
      rutinas.flatMap((r) => r.divisionAnioIds),
    );
    return {
      ok: true,
      rutinas: rutinas.map((r) => ({
        id: r.id,
        objetivos: r.cuerpo.objetivos,
        posiciones: nombresUnicos(r.posicionesIds, posiciones),
        divisiones: nombresUnicos(r.divisionAnioIds, divisiones),
      })),
    };
  } catch {
    return { ok: false, error: "No se pudieron cargar las rutinas. Probá de nuevo." };
  }
}

export async function rutinaPorPosicionParaUsuario(
  clubId: string,
  rutinaId: string,
): Promise<Resultado<{ rutina: RutinaPorPosicionVista }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) return { ok: false, error: error ?? "No se pudo cargar la rutina." };
  try {
    const almacen = almacenRutinaPorPosicionDeJuego(await supabaseServidor());
    const rutina = await rutinaPorPosicionDelClub({ clubId, rutinaId, efectivos }, almacen);
    if (!rutina) return { ok: false, error: "Esa rutina ya no está." };
    return { ok: true, rutina: await aVista(clubId, rutina) };
  } catch {
    return { ok: false, error: "No se pudo cargar la rutina. Probá de nuevo." };
  }
}

async function aVista(
  clubId: string,
  rutina: RutinaPorPosicionPersistida,
): Promise<RutinaPorPosicionVista> {
  const posiciones = await nombresDePosiciones([
    ...rutina.posicionesIds,
    ...rutina.jugadores.flatMap((j) => j.posicionesQueCorresponden),
  ]);
  const divisiones = await nombresDeDivisiones(clubId, rutina.divisionAnioIds);
  const jugadores = await nombresDeJugadores(clubId, rutina.jugadores);
  return {
    id: rutina.id,
    cuerpo: rutina.cuerpo,
    posiciones: nombresUnicos(rutina.posicionesIds, posiciones),
    divisiones: nombresUnicos(rutina.divisionAnioIds, divisiones),
    jugadores: rutina.jugadores.map((j) => {
      const datos = jugadores[`${j.personaId}:${j.divisionAnioId}`];
      return {
        personaId: j.personaId,
        nombre: datos?.nombre ?? "Jugador",
        divisionNombre: datos?.divisionNombre ?? "División",
        posicionesQueCorresponden: j.posicionesQueCorresponden.map(
          (id) => posiciones[id] ?? "Posición de juego",
        ),
      };
    }),
  };
}

export async function datosParaArmarRutinaPorPosicion(clubId: string): Promise<
  Resultado<{
    divisiones: DivisionParaArmarRutinaPorPosicion[];
    posiciones: PosicionParaArmarRutina[];
    jugadores: JugadorParaArmarRutinaPorPosicion[];
    contenidos: ContenidoEnLista[];
  }>
> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_GESTIONAR_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) {
    return { ok: false, error: error ?? "No se pudieron cargar las divisiones." };
  }
  try {
    const supabase = await supabaseServidor();
    const anio = new Date().getFullYear();
    const { data: anios, error: errorAnios } = await supabase
      .from("division_anio")
      .select("id, deporte_id, division ( nombre, archivado_en )")
      .eq("club_id", clubId)
      .eq("anio", anio);
    if (errorAnios) throw errorAnios;

    const deporteIdsAnios = [...new Set((anios ?? []).map((fila) => fila.deporte_id))];
    const { data: deportes, error: errorDeportes } =
      deporteIdsAnios.length === 0
        ? { data: [], error: null }
        : await supabase.from("deporte").select("id, nombre").in("id", deporteIdsAnios);
    if (errorDeportes) throw errorDeportes;
    const deporteNombrePorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));

    const visibles = (anios ?? []).flatMap((fila) => {
      const division = fila.division as
        | { nombre: string; archivado_en: string | null }
        | { nombre: string; archivado_en: string | null }[]
        | null;
      const meta = Array.isArray(division) ? division[0] : division;
      if (meta?.archivado_en) return [];
      if (!tienePermiso(efectivos, PERMISO_GESTIONAR_PLAN, fila.id)) return [];
      return [
        {
          divisionAnioId: fila.id,
          nombre: meta?.nombre ?? "División",
          deporteId: fila.deporte_id,
          deporteNombre: deporteNombrePorId.get(fila.deporte_id) ?? "Deporte",
        } satisfies DivisionParaArmarRutinaPorPosicion,
      ];
    });
    visibles.sort((a, b) =>
      `${a.deporteNombre} ${a.nombre}`.localeCompare(`${b.deporteNombre} ${b.nombre}`, "es"),
    );

    const deporteIds = [...new Set(visibles.map((d) => d.deporteId))];
    const { data: posicionesFilas, error: errorPosiciones } =
      deporteIds.length === 0
        ? { data: [], error: null }
        : await supabase
            .from("posicion_de_juego")
            .select("id, nombre, orden, ofrecida, deporte_id")
            .in("deporte_id", deporteIds)
            .eq("ofrecida", true);
    if (errorPosiciones) throw errorPosiciones;
    const posiciones: PosicionParaArmarRutina[] = [];
    for (const deporteId of deporteIds) {
      const delDeporte = posicionesOrdenadas(
        (posicionesFilas ?? [])
          .filter((p) => p.deporte_id === deporteId)
          .map((p) => ({
            id: p.id,
            nombre: p.nombre,
            orden: p.orden,
            ofrecida: p.ofrecida,
          })),
      );
      for (const posicion of delDeporte) {
        posiciones.push({ id: posicion.id, nombre: posicion.nombre, deporteId });
      }
    }

    const almacen = almacenRutinaPorPosicionDeJuego(supabase);
    const jugadores: JugadorParaArmarRutinaPorPosicion[] = [];
    for (const division of visibles) {
      const plantel = await almacen.plantelActualConPosiciones(
        clubId,
        division.divisionAnioId,
        division.deporteId,
        anio,
      );
      for (const jugador of plantel) {
        jugadores.push({
          personaId: jugador.personaId,
          divisionAnioId: jugador.divisionAnioId,
          nombre: jugador.nombre,
          divisionNombre: jugador.divisionNombre,
          posicionesIds: [...jugador.posicionesIds],
        });
      }
    }
    jugadores.sort((a, b) =>
      `${a.divisionNombre} ${a.nombre}`.localeCompare(`${b.divisionNombre} ${b.nombre}`, "es"),
    );

    const contenidos = tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_CONTENIDOS)
      ? await contenidosDelClub(clubId, almacenContenidos(supabase))
      : [];

    return { ok: true, divisiones: visibles, posiciones, jugadores, contenidos };
  } catch {
    return { ok: false, error: "No se pudieron cargar los datos de la rutina. Probá de nuevo." };
  }
}
