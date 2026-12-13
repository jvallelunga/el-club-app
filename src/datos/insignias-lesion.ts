/**
 * Badge operativo de lesión por Persona y fecha (#148). Reutiliza el estado
 * operativo de #146 (`estadoOperativoDePersonas`); el detalle solo se pide al
 * almacén si el usuario tiene `lesiones.ver`, así el diagnóstico no llega al cliente.
 */

import { armarInsignias, type InsigniaLesion, type LesionParaDetalle } from "@/dominio/insignias-lesion";
import { estadoOperativoDePersonas, type AlmacenLesiones } from "./lesiones";

export type AlmacenInsignias = Pick<AlmacenLesiones, "estadoOperativo"> & {
  /** Lesiones (también las que hoy tienen el alta) que empezaron hasta `fecha`, con su evolución (el filtro fino es del dominio). */
  lesionesActivasHasta(
    clubId: string,
    personaIds: readonly string[],
    fecha: string,
  ): Promise<LesionParaDetalle[]>;
};

export async function insigniasDeLesion(
  input: {
    clubId: string;
    personaIds: readonly string[];
    fecha: string;
    puedeVerDetalle: boolean;
  },
  almacen: AlmacenInsignias,
): Promise<Record<string, InsigniaLesion>> {
  if (input.personaIds.length === 0) return {};
  const estados = await estadoOperativoDePersonas(
    { clubId: input.clubId, personaIds: input.personaIds, fecha: input.fecha },
    almacen,
  );
  const conBadge = Object.keys(estados).filter((id) => estados[id] !== null);
  if (conBadge.length === 0) return {};
  const lesiones = input.puedeVerDetalle
    ? await almacen.lesionesActivasHasta(input.clubId, conBadge, input.fecha)
    : null;
  return armarInsignias(estados, lesiones, input.fecha);
}
