/**
 * «Lesionados activos» del club (#147): orquesta las lesiones abiertas (#146)
 * con la Persona y su plantel, y acota al alcance del usuario.
 */

import {
  acotarLesionadosAlAlcance,
  agruparLesionadosActivos,
  type DivisionAnioDeLesionado,
  type LesionActivaFila,
  type LesionadoActivo,
  PERMISO_VER_LESIONES,
} from "@/dominio/lesionados";
import { tienePermisoEnAlgunAlcance, type PermisosEfectivos } from "@/dominio/permisos-efectivos";

export type LesionAbierta = Pick<
  LesionActivaFila,
  | "lesionId"
  | "personaId"
  | "estado"
  | "zonaCuerpo"
  | "descripcion"
  | "fechaInicio"
  | "fechaEstimadaAlta"
  | "fechaAltaReal"
>;

export type AlmacenLesionados = {
  /** Lesiones que todavía no tienen el alta (la base ya filtra por alcance con RLS). */
  lesionesAbiertas(clubId: string): Promise<LesionAbierta[]>;
  personas(clubId: string, ids: readonly string[]): Promise<{ id: string; apellido: string; nombre: string }[]>;
  /** Divisiones-año del plantel de cada Persona. */
  planteles(
    clubId: string,
    personaIds: readonly string[],
  ): Promise<Record<string, DivisionAnioDeLesionado[]>>;
};

export async function lesionadosActivosDelClub(
  input: { clubId: string; efectivos: PermisosEfectivos; hoy?: string },
  almacen: AlmacenLesionados,
): Promise<LesionadoActivo[]> {
  if (!tienePermisoEnAlgunAlcance(input.efectivos, PERMISO_VER_LESIONES)) return [];
  const abiertas = await almacen.lesionesAbiertas(input.clubId);
  if (abiertas.length === 0) return [];
  const ids = [...new Set(abiertas.map((l) => l.personaId))];
  const [personas, planteles] = await Promise.all([
    almacen.personas(input.clubId, ids),
    almacen.planteles(input.clubId, ids),
  ]);
  const porId = new Map(personas.map((p) => [p.id, p]));
  const filas: LesionActivaFila[] = [];
  for (const l of abiertas) {
    const persona = porId.get(l.personaId);
    if (!persona) continue;
    filas.push({
      ...l,
      apellido: persona.apellido,
      nombre: persona.nombre,
      divisionesAnio: planteles[l.personaId] ?? [],
    });
  }
  return acotarLesionadosAlAlcance(agruparLesionadosActivos(filas, input.hoy), input.efectivos);
}
