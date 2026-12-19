/**
 * Persistencia del plan del día (#184). Los permisos se reciben ya resueltos:
 * hace falta `ver_plan` / `gestionar_plan` en cada división-año del plan,
 * o a nivel club. No crea sesiones.
 */

import {
  MENSAJE_SIN_PERMISO,
  tienePermiso,
  type PermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import {
  anioDeLaFechaPlan,
  PERMISO_GESTIONAR_PLAN,
  PERMISO_VER_PLAN,
  resolverVinculosDelPlan,
  validarCuerpoPlan,
  validarFechaPlan,
  type CuerpoPlanInput,
  type CuerpoPlanValidado,
  type VinculoPlanSesion,
} from "@/dominio/plan-del-dia";
import type { ResultadoConId } from "@/dominio/resultado";

export type DivisionAnioDelPlan = {
  divisionId: string;
  divisionAnioId: string;
  clubId: string;
  anio: number;
  nombre: string;
};

export type SesionDelPlan = {
  id: string;
  clubId: string;
  divisionAnioId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

export type PlanDelDiaPersistido = {
  id: string;
  clubId: string;
  fecha: string;
  cuerpo: CuerpoPlanValidado;
  vinculos: VinculoPlanSesion[];
};

export type AlmacenPlanDelDia = {
  divisionAnioDelAnio(
    clubId: string,
    divisionId: string,
    anio: number,
  ): Promise<DivisionAnioDelPlan | null>;
  sesionesDeDivisionAnioEnFecha(
    clubId: string,
    divisionAnioId: string,
    fecha: string,
  ): Promise<SesionDelPlan[]>;
  contenidoEsDelClub(clubId: string, contenidoId: string): Promise<boolean>;
  sesionYaTienePlan(clubId: string, sesionId: string): Promise<boolean>;
  crear(plan: Omit<PlanDelDiaPersistido, "id">): Promise<string>;
  listar(clubId: string): Promise<PlanDelDiaPersistido[]>;
  porSesion(clubId: string, sesionId: string): Promise<PlanDelDiaPersistido | null>;
  porId(clubId: string, id: string): Promise<PlanDelDiaPersistido | null>;
};

function faltaPermisoEnCadaDivision(
  efectivos: PermisosEfectivos,
  codigo: string,
  divisionAnioIds: readonly string[],
): boolean {
  return divisionAnioIds.some((id) => !tienePermiso(efectivos, codigo, id));
}

function puedeVerPlan(efectivos: PermisosEfectivos, plan: PlanDelDiaPersistido): boolean {
  const ids = plan.vinculos.map((v) => v.divisionAnioId);
  return ids.length > 0 && !faltaPermisoEnCadaDivision(efectivos, PERMISO_VER_PLAN, ids);
}

export async function guardarPlanDelDia(
  input: {
    clubId: string;
    fecha: string;
    divisionIds: readonly string[];
    sesionesElegidas: Readonly<Record<string, string>>;
    cuerpo: CuerpoPlanInput;
    efectivos: PermisosEfectivos;
  },
  almacen: AlmacenPlanDelDia,
): Promise<ResultadoConId> {
  const fecha = validarFechaPlan(input.fecha);
  if (!fecha.ok) return fecha;
  const cuerpo = validarCuerpoPlan(input.cuerpo);
  if (!cuerpo.ok) return cuerpo;

  const anio = anioDeLaFechaPlan(fecha.fecha);
  const divisionIds = [...new Set(input.divisionIds.map((id) => id.trim()).filter(Boolean))];
  if (divisionIds.length === 0) {
    return { ok: false, error: "El plan necesita al menos una división." };
  }

  const divisionesParaVinculo: {
    divisionAnioId: string;
    sesiones: { id: string; fecha: string }[];
  }[] = [];
  const sesionesElegidasPorAnio: Record<string, string> = {};
  const divisionAnioIds: string[] = [];

  for (const divisionId of divisionIds) {
    const anioDivision = await almacen.divisionAnioDelAnio(input.clubId, divisionId, anio);
    if (!anioDivision) {
      return { ok: false, error: "Cada división del plan necesita una sesión en esa fecha." };
    }
    divisionAnioIds.push(anioDivision.divisionAnioId);
    const sesiones = await almacen.sesionesDeDivisionAnioEnFecha(
      input.clubId,
      anioDivision.divisionAnioId,
      fecha.fecha,
    );
    divisionesParaVinculo.push({
      divisionAnioId: anioDivision.divisionAnioId,
      sesiones: sesiones.map((s) => ({ id: s.id, fecha: s.fecha })),
    });
    const elegida = input.sesionesElegidas[divisionId] ?? input.sesionesElegidas[anioDivision.divisionAnioId];
    if (elegida) sesionesElegidasPorAnio[anioDivision.divisionAnioId] = elegida;
  }

  if (faltaPermisoEnCadaDivision(input.efectivos, PERMISO_GESTIONAR_PLAN, divisionAnioIds)) {
    return { ok: false, error: MENSAJE_SIN_PERMISO };
  }

  for (const fila of cuerpo.datos.filas) {
    if (!fila.contenidoId) continue;
    const esDelClub = await almacen.contenidoEsDelClub(input.clubId, fila.contenidoId);
    if (!esDelClub) {
      return { ok: false, error: "El contenido asociado tiene que ser de la base del club." };
    }
  }

  const vinculos = resolverVinculosDelPlan({
    fecha: fecha.fecha,
    divisiones: divisionesParaVinculo,
    sesionesElegidas: sesionesElegidasPorAnio,
  });
  if (!vinculos.ok) return vinculos;

  for (const vinculo of vinculos.vinculos) {
    if (await almacen.sesionYaTienePlan(input.clubId, vinculo.sesionId)) {
      return { ok: false, error: "Esa sesión ya tiene un plan del día." };
    }
  }

  const id = await almacen.crear({
    clubId: input.clubId,
    fecha: fecha.fecha,
    cuerpo: cuerpo.datos,
    vinculos: vinculos.vinculos,
  });
  return { ok: true, id };
}

export async function planesDelClub(
  input: { clubId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenPlanDelDia,
): Promise<PlanDelDiaPersistido[]> {
  const planes = await almacen.listar(input.clubId);
  return planes.filter((plan) => puedeVerPlan(input.efectivos, plan));
}

export async function planDeLaSesion(
  input: { clubId: string; sesionId: string; efectivos: PermisosEfectivos },
  almacen: AlmacenPlanDelDia,
): Promise<PlanDelDiaPersistido | null> {
  const plan = await almacen.porSesion(input.clubId, input.sesionId);
  if (!plan || !puedeVerPlan(input.efectivos, plan)) return null;
  return plan;
}
