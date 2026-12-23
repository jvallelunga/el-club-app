/**
 * Lista de Personas (#166): vínculos deportivos vigentes del año en curso,
 * búsqueda y filtros. Sin concepto de socio.
 */

export const ROL_JUGADOR = "Jugador";

export type PlantelDelAnio = {
  personaId: string;
  divisionAnioId: string;
  anio: number;
  deporteId: string;
  deporte: string;
  divisionId: string;
  division: string;
};

import { coincideBusqueda } from "./busqueda";
import type { EstadoOperativo } from "./lesiones";
import type { AlcanceRol } from "./roles";

export type AsignacionDelAnio = {
  id: string;
  personaId: string;
  nombreRol: string;
  alcance: AlcanceRol;
  divisionAnioId: string | null;
  anio: number | null;
  deporteId: string | null;
  deporte: string | null;
  divisionId: string | null;
  division: string | null;
  alta: string;
  baja: string | null;
};

export type VinculoLista = {
  id: string;
  tipo: "jugador" | "staff" | "rol_club";
  etiqueta: string;
  rol: string;
  deporteId: string | null;
  deporte: string | null;
  divisionId: string | null;
  division: string | null;
};

export function vinculosDelAnioEnCurso(params: {
  personaId: string;
  anio: number;
  hoy: string;
  planteles: readonly PlantelDelAnio[];
  asignaciones: readonly AsignacionDelAnio[];
}): VinculoLista[] {
  const vinculos: VinculoLista[] = [];

  for (const plantel of params.planteles) {
    if (plantel.personaId !== params.personaId) continue;
    if (plantel.anio !== params.anio) continue;
    vinculos.push({
      id: `${plantel.divisionAnioId}-jugador`,
      tipo: "jugador",
      etiqueta: `Jugador · ${plantel.deporte} ${plantel.division} ${plantel.anio}`,
      rol: ROL_JUGADOR,
      deporteId: plantel.deporteId,
      deporte: plantel.deporte,
      divisionId: plantel.divisionId,
      division: plantel.division,
    });
  }

  for (const asignacion of params.asignaciones) {
    if (asignacion.personaId !== params.personaId) continue;
    if (asignacion.alcance !== "division_anio") continue;
    if (asignacion.anio !== params.anio) continue;
    if (!asignacionVigente(asignacion, params.hoy)) continue;
    if (!asignacion.deporte || !asignacion.division || asignacion.anio === null) continue;
    vinculos.push({
      id: asignacion.id,
      tipo: "staff",
      etiqueta: `${asignacion.nombreRol} · ${asignacion.deporte} ${asignacion.division} ${asignacion.anio}`,
      rol: asignacion.nombreRol,
      deporteId: asignacion.deporteId,
      deporte: asignacion.deporte,
      divisionId: asignacion.divisionId,
      division: asignacion.division,
    });
  }

  for (const asignacion of params.asignaciones) {
    if (asignacion.personaId !== params.personaId) continue;
    if (asignacion.alcance !== "club") continue;
    if (!asignacionVigente(asignacion, params.hoy)) continue;
    if (!periodoCubreAnio(asignacion, params.anio)) continue;
    vinculos.push({
      id: asignacion.id,
      tipo: "rol_club",
      etiqueta: `${asignacion.nombreRol} ${params.anio}`,
      rol: asignacion.nombreRol,
      deporteId: null,
      deporte: null,
      divisionId: null,
      division: null,
    });
  }

  return vinculos;
}

function periodoCubreAnio(
  asignacion: Pick<AsignacionDelAnio, "alta" | "baja">,
  anio: number,
): boolean {
  const inicioAnio = `${anio}-01-01`;
  const finAnio = `${anio}-12-31`;
  if (asignacion.alta > finAnio) return false;
  if (asignacion.baja !== null && asignacion.baja < inicioAnio) return false;
  return true;
}

export function etiquetasDeFila(
  vinculos: readonly VinculoLista[],
  anio: number,
): string[] {
  if (vinculos.length === 0) return [`Sin vínculo en ${anio}`];
  return vinculos.map((v) => v.etiqueta);
}

export type PersonaEnLista = {
  id: string;
  nombre: string;
  apellido: string;
  /** Sin documento cuando quien mira no puede ver los datos personales. */
  documento?: string;
  vinculos: readonly VinculoLista[];
  /** El más restrictivo entre sus lesiones activas hoy. Falta si no hay o no se puede ver. */
  lesion?: EstadoOperativo;
};

export const FILTROS_LESION = ["activas", "reposo_total", "diferenciado"] as const;
export type FiltroLesion = (typeof FILTROS_LESION)[number];

export type FiltroVinculo = "todas" | "con" | "sin";

export type FiltroListaPersonas = {
  busqueda?: string;
  deporteId?: string | null;
  divisionId?: string | null;
  rol?: string | null;
  vinculo?: FiltroVinculo;
  lesion?: FiltroLesion | null;
};

function cumpleLesion(persona: PersonaEnLista, lesion: FiltroLesion): boolean {
  return lesion === "activas" ? persona.lesion !== undefined : persona.lesion === lesion;
}

export function filtrarListaPersonas<T extends PersonaEnLista>(
  personas: readonly T[],
  filtro: FiltroListaPersonas,
): T[] {
  const consulta = filtro.busqueda ?? "";
  return personas.filter((persona) => {
    if (!coincideBusqueda(consulta, [persona.apellido, persona.nombre, persona.documento])) {
      return false;
    }
    if (filtro.vinculo === "con" && persona.vinculos.length === 0) return false;
    if (filtro.vinculo === "sin" && persona.vinculos.length > 0) return false;
    if (filtro.deporteId && !persona.vinculos.some((v) => v.deporteId === filtro.deporteId)) {
      return false;
    }
    if (
      filtro.divisionId &&
      !persona.vinculos.some((v) => v.divisionId === filtro.divisionId)
    ) {
      return false;
    }
    if (filtro.rol && !persona.vinculos.some((v) => v.rol === filtro.rol)) {
      return false;
    }
    if (filtro.lesion && !cumpleLesion(persona, filtro.lesion)) return false;
    return true;
  });
}

export function conteosFiltroLesion(
  personas: readonly PersonaEnLista[],
  filtro: FiltroListaPersonas,
): Record<FiltroLesion | "todas", number> {
  const base = filtrarListaPersonas(personas, { ...filtro, lesion: null });
  const cantidad = (lesion: FiltroLesion) => base.filter((p) => cumpleLesion(p, lesion)).length;
  return {
    todas: base.length,
    activas: cantidad("activas"),
    reposo_total: cantidad("reposo_total"),
    diferenciado: cantidad("diferenciado"),
  };
}

export function conteosFiltroLista(
  personas: readonly PersonaEnLista[],
  filtro: FiltroListaPersonas,
): { todas: number; conVinculo: number; sinVinculo: number } {
  const base = filtrarListaPersonas(personas, { ...filtro, vinculo: "todas" });
  const conVinculo = base.filter((p) => p.vinculos.length > 0).length;
  return {
    todas: base.length,
    conVinculo,
    sinVinculo: base.length - conVinculo,
  };
}

export function opcionesFiltroLista(
  personas: readonly PersonaEnLista[],
  filtro: FiltroListaPersonas,
): {
  deportes: { id: string; nombre: string; cantidad: number }[];
  divisiones: {
    id: string;
    nombre: string;
    deporteId: string;
    cantidad: number;
  }[];
  roles: { nombre: string; cantidad: number }[];
} {
  const deportes = new Map<string, string>();
  const divisiones = new Map<string, { nombre: string; deporteId: string }>();
  const roles = new Set<string>();

  for (const persona of personas) {
    for (const vinculo of persona.vinculos) {
      if (vinculo.deporteId && vinculo.deporte) {
        deportes.set(vinculo.deporteId, vinculo.deporte);
      }
      if (vinculo.divisionId && vinculo.division && vinculo.deporteId && vinculo.deporte) {
        divisiones.set(vinculo.divisionId, {
          nombre: `${vinculo.deporte} ${vinculo.division}`,
          deporteId: vinculo.deporteId,
        });
      }
      roles.add(vinculo.rol);
    }
  }

  return {
    deportes: [...deportes.entries()]
      .map(([id, nombre]) => ({
        id,
        nombre,
        cantidad: filtrarListaPersonas(personas, {
          ...filtro,
          deporteId: id,
          divisionId: null,
        }).length,
      }))
      .filter((opcion) => opcion.cantidad > 0 || opcion.id === filtro.deporteId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    divisiones: [...divisiones.entries()]
      .map(([id, dato]) => ({
        id,
        nombre: dato.nombre,
        deporteId: dato.deporteId,
        cantidad: filtrarListaPersonas(personas, { ...filtro, divisionId: id }).length,
      }))
      .filter((opcion) => opcion.cantidad > 0 || opcion.id === filtro.divisionId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    roles: [...roles]
      .map((nombre) => ({
        nombre,
        cantidad: filtrarListaPersonas(personas, { ...filtro, rol: nombre }).length,
      }))
      .filter((opcion) => opcion.cantidad > 0 || opcion.nombre === filtro.rol)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  };
}

function asignacionVigente(
  asignacion: Pick<AsignacionDelAnio, "alta" | "baja">,
  hoy: string,
): boolean {
  if (asignacion.alta > hoy) return false;
  if (asignacion.baja === null) return true;
  return asignacion.baja >= hoy;
}
