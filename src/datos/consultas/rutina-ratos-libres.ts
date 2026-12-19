import "server-only";

import type { ContenidoEnLista } from "@/dominio/contenidos";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import { PERMISO_GESTIONAR_PLAN, PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermiso, tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import type { Resultado } from "@/dominio/resultado";
import type {
  JugadorParaArmarRutina,
  RutinaRatosLibresEnLista,
  RutinaRatosLibresVista,
} from "@/dominio/rutina-ratos-libres";
import { almacenContenidos } from "../almacen-contenidos";
import { almacenRutinaRatosLibres } from "../almacen-rutina-ratos-libres";
import { contenidosDelClub } from "../contenidos";
import {
  rutinaDelClub,
  rutinasDelClub,
  type RutinaRatosLibresPersistida,
} from "../rutina-ratos-libres";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "./exigir-permiso";

async function nombresDeJugadores(
  clubId: string,
  jugadores: readonly { personaId: string; divisionAnioId: string }[],
): Promise<Record<string, { nombre: string; divisionNombre: string }>> {
  const resultado: Record<string, { nombre: string; divisionNombre: string }> = {};
  if (jugadores.length === 0) return resultado;
  const supabase = await supabaseServidor();
  const personaIds = [...new Set(jugadores.map((j) => j.personaId))];
  const anioIds = [...new Set(jugadores.map((j) => j.divisionAnioId))];
  const [{ data: personas, error: errorPersonas }, { data: anios, error: errorAnios }] =
    await Promise.all([
      supabase
        .from("persona")
        .select("id, nombre, apellido")
        .eq("club_id", clubId)
        .in("id", personaIds),
      supabase
        .from("division_anio")
        .select("id, division ( nombre )")
        .eq("club_id", clubId)
        .in("id", anioIds),
    ]);
  if (errorPersonas) throw errorPersonas;
  if (errorAnios) throw errorAnios;
  const personaPorId = new Map(
    (personas ?? []).map((p) => [p.id, `${p.nombre} ${p.apellido}`.trim()]),
  );
  const divisionPorAnio = new Map(
    (anios ?? []).map((fila) => {
      const division = fila.division as { nombre: string } | { nombre: string }[] | null;
      const nombre = Array.isArray(division) ? division[0]?.nombre : division?.nombre;
      return [fila.id, nombre ?? "División"] as const;
    }),
  );
  for (const jugador of jugadores) {
    resultado[`${jugador.personaId}:${jugador.divisionAnioId}`] = {
      nombre: personaPorId.get(jugador.personaId) ?? "Jugador",
      divisionNombre: divisionPorAnio.get(jugador.divisionAnioId) ?? "División",
    };
  }
  return resultado;
}

function aJugadoresVista(
  rutina: RutinaRatosLibresPersistida,
  nombres: Record<string, { nombre: string; divisionNombre: string }>,
) {
  return rutina.jugadores.map((j) => {
    const datos = nombres[`${j.personaId}:${j.divisionAnioId}`];
    return {
      personaId: j.personaId,
      nombre: datos?.nombre ?? "Jugador",
      divisionNombre: datos?.divisionNombre ?? "División",
    };
  });
}

export async function rutinasDelClubParaUsuario(
  clubId: string,
): Promise<Resultado<{ rutinas: RutinaRatosLibresEnLista[] }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) {
    return { ok: false, error: error ?? "No se pudieron cargar las rutinas." };
  }
  try {
    const rutinas = await rutinasDelClub(
      { clubId, efectivos },
      almacenRutinaRatosLibres(await supabaseServidor()),
    );
    const nombres = await nombresDeJugadores(
      clubId,
      rutinas.flatMap((r) => r.jugadores),
    );
    return {
      ok: true,
      rutinas: rutinas.map((r) => ({
        id: r.id,
        objetivos: r.cuerpo.objetivos,
        jugadores: aJugadoresVista(r, nombres),
      })),
    };
  } catch {
    return { ok: false, error: "No se pudieron cargar las rutinas. Probá de nuevo." };
  }
}

export async function rutinaParaUsuario(
  clubId: string,
  rutinaId: string,
): Promise<Resultado<{ rutina: RutinaRatosLibresVista }>> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) return { ok: false, error: error ?? "No se pudo cargar la rutina." };
  try {
    const almacen = almacenRutinaRatosLibres(await supabaseServidor());
    const rutina = await rutinaDelClub({ clubId, rutinaId, efectivos }, almacen);
    if (!rutina) return { ok: false, error: "Esa rutina ya no está." };
    const nombres = await nombresDeJugadores(clubId, rutina.jugadores);
    return {
      ok: true,
      rutina: {
        id: rutina.id,
        cuerpo: rutina.cuerpo,
        jugadores: aJugadoresVista(rutina, nombres),
      },
    };
  } catch {
    return { ok: false, error: "No se pudo cargar la rutina. Probá de nuevo." };
  }
}

export async function datosParaArmarRutina(clubId: string): Promise<
  Resultado<{
    jugadores: JugadorParaArmarRutina[];
    contenidos: ContenidoEnLista[];
  }>
> {
  const { error, efectivos } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_GESTIONAR_PLAN,
    enAlgunAlcance: true,
  });
  if (error || !efectivos) {
    return { ok: false, error: error ?? "No se pudieron cargar los jugadores." };
  }
  try {
    const supabase = await supabaseServidor();
    const anio = new Date().getFullYear();
    const { data: anios, error: errorAnios } = await supabase
      .from("division_anio")
      .select("id, division_id, anio, division ( nombre, archivado_en )")
      .eq("club_id", clubId)
      .eq("anio", anio);
    if (errorAnios) throw errorAnios;

    const visibles = (anios ?? []).filter((fila) => {
      const division = fila.division as
        | { nombre: string; archivado_en: string | null }
        | { nombre: string; archivado_en: string | null }[]
        | null;
      const meta = Array.isArray(division) ? division[0] : division;
      return (
        !meta?.archivado_en && tienePermiso(efectivos, PERMISO_GESTIONAR_PLAN, fila.id)
      );
    });
    if (visibles.length === 0) {
      return { ok: true, jugadores: [], contenidos: [] };
    }

    const { data: plantel, error: errorPlantel } = await supabase
      .from("plantel_jugador")
      .select("division_anio_id, persona_id")
      .eq("club_id", clubId)
      .in(
        "division_anio_id",
        visibles.map((fila) => fila.id),
      );
    if (errorPlantel) throw errorPlantel;

    const idsVisibles = visibles.map((fila) => fila.id);
    const { data: exclusiones, error: errorExclusion } = await supabase.rpc(
      "exclusiones_activas_de_divisiones",
      { p_club_id: clubId, p_division_anio_ids: idsVisibles },
    );
    if (errorExclusion) throw errorExclusion;

    const excluidosEsteAnio = new Set(
      (exclusiones ?? []).map((fila) => `${fila.persona_id}:${fila.division_anio_id}`),
    );
    // El plantel de este año ya es el plantel actual: traer no copia excluidos
    // ni a quien arrastra, y reincorporar o sumar lo deja en este plantel.
    const plantelActual = (plantel ?? []).filter(
      (fila) => !excluidosEsteAnio.has(`${fila.persona_id}:${fila.division_anio_id}`),
    );

    const personaIds = [...new Set(plantelActual.map((fila) => fila.persona_id))];
    const { data: personas, error: errorPersonas } =
      personaIds.length === 0
        ? { data: [], error: null }
        : await supabase
            .from("persona")
            .select("id, nombre, apellido")
            .eq("club_id", clubId)
            .in("id", personaIds);
    if (errorPersonas) throw errorPersonas;
    const personaPorId = new Map(
      (personas ?? []).map((p) => [p.id, `${p.nombre} ${p.apellido}`.trim()]),
    );
    const divisionPorAnio = new Map(
      visibles.map((fila) => {
        const division = fila.division as
          | { nombre: string; archivado_en: string | null }
          | { nombre: string; archivado_en: string | null }[]
          | null;
        const nombre = Array.isArray(division) ? division[0]?.nombre : division?.nombre;
        return [fila.id, nombre ?? "División"] as const;
      }),
    );

    const jugadores: JugadorParaArmarRutina[] = [];
    for (const fila of plantelActual) {
      const nombre = personaPorId.get(fila.persona_id);
      if (!nombre) continue;
      jugadores.push({
        personaId: fila.persona_id,
        divisionAnioId: fila.division_anio_id,
        nombre,
        divisionNombre: divisionPorAnio.get(fila.division_anio_id) ?? "División",
      });
    }
    jugadores.sort((a, b) =>
      `${a.divisionNombre} ${a.nombre}`.localeCompare(`${b.divisionNombre} ${b.nombre}`, "es"),
    );

    const contenidos = tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_CONTENIDOS)
      ? await contenidosDelClub(clubId, almacenContenidos(supabase))
      : [];

    return { ok: true, jugadores, contenidos };
  } catch {
    return { ok: false, error: "No se pudieron cargar los datos de la rutina. Probá de nuevo." };
  }
}
