/** Quién tiene una lesión activa hoy, dentro del alcance de `lesiones.ver` (#243). */

import {
  alcanzaLesionesDe,
  estadosDeLesion,
  PERMISO_VER_LESIONES,
  type EstadosDeLesion,
  type LesionAbierta,
  type PersonaConLesion,
} from "@/dominio/lesionados";
import type { EstadoOperativo } from "@/dominio/lesiones";
import {
  permisoEsClubWide,
  tienePermisoEnAlgunAlcance,
  type PermisosEfectivos,
} from "@/dominio/permisos-efectivos";

export type AlmacenLesionados = {
  /** Lesiones que todavía no tienen el alta (la base ya filtra por alcance con RLS). */
  lesionesAbiertas(clubId: string): Promise<LesionAbierta[]>;
  /** Divisiones-año del plantel de cada Persona. */
  divisionesAnio(clubId: string, personaIds: readonly string[]): Promise<Record<string, string[]>>;
  /** Personas con alguna lesión, activa o con alta, sin documento ni contacto. */
  personasConLesion(clubId: string): Promise<PersonaConLesion[]>;
};

/** `hoy`: la fecha de Argentina. */
export type AlcanceDeLesiones = { clubId: string; efectivos: PermisosEfectivos; hoy: string };

/** Estado de hoy de cada lesionado al alcance: el conteo del Inicio y el filtro de Personas. */
export async function estadosDeLesionDelClub(
  { clubId, efectivos, hoy }: AlcanceDeLesiones,
  almacen: Pick<AlmacenLesionados, "lesionesAbiertas" | "divisionesAnio">,
): Promise<EstadosDeLesion> {
  if (!tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_LESIONES)) return {};
  const estados = estadosDeLesion(await almacen.lesionesAbiertas(clubId), hoy);
  const ids = Object.keys(estados);
  if (ids.length === 0 || permisoEsClubWide(efectivos, PERMISO_VER_LESIONES)) return estados;
  const divisiones = await almacen.divisionesAnio(clubId, ids);
  return Object.fromEntries(
    Object.entries(estados).filter(([id]) => alcanzaLesionesDe(efectivos, divisiones[id] ?? [])),
  );
}

export type PersonaConEstado = PersonaConLesion & { estado: EstadoOperativo | null };

/**
 * Las Personas que ve quien tiene `lesiones.ver` y no la lista completa: las de
 * lesión activa, más la que pide el link de un badge aunque ya tenga el alta.
 */
export async function personasConLesionDelClub(
  entrada: AlcanceDeLesiones & { personaPedidaId: string | null },
  almacen: Pick<AlmacenLesionados, "lesionesAbiertas" | "personasConLesion">,
): Promise<PersonaConEstado[]> {
  const { clubId, efectivos, hoy, personaPedidaId } = entrada;
  if (!tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_LESIONES)) return [];
  const [abiertas, personas] = await Promise.all([
    almacen.lesionesAbiertas(clubId),
    almacen.personasConLesion(clubId),
  ]);
  const estados = estadosDeLesion(abiertas, hoy);
  return personas
    .filter((persona) =>
      alcanzaLesionesDe(
        efectivos,
        persona.planteles.map((plantel) => plantel.divisionAnioId),
      ),
    )
    .map((persona) => ({ ...persona, estado: estados[persona.id] ?? null }))
    .filter((persona) => persona.estado !== null || persona.id === personaPedidaId);
}
