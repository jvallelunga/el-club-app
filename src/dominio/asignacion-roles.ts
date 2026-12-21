/**
 * Asignación y revocación de roles a Personas (#143 / #67).
 * Períodos con alta/baja, sin distinguir permanente vs. anual.
 * El acceso por email es opcional y exige al menos un rol activo.
 */

import { emailValido, normalizarEmail } from "./email";
import { periodosSeSolapan } from "./personas";
import type { AlcanceRol } from "./roles";
import type { ClavePuestoStaff } from "./staff";

export const MENSAJE_BAJA_ANTES_DE_ALTA =
  "La fecha de fin no puede ser anterior a la de inicio.";

export const MENSAJE_SOLAPE_MISMO_ROL =
  "Esa persona ya tiene ese rol en esas fechas.";

export const MENSAJE_ROL_CLUB_SIN_DIVISION =
  "Un rol de club no va con una división-año.";

export const MENSAJE_DIVISION_ANIO_REQUERIDA =
  "Elegí la división-año para este rol.";

export const MENSAJE_ASIGNACION_NIVEL_PENDIENTE =
  "La asignación de este nivel se hace después.";

export const MENSAJE_ASIGNAR_ROL_PRIMERO = "Asigná un rol primero.";

export const MENSAJE_EMAIL_VINCULADO =
  "Ese email ya está vinculado a otra persona de este club.";

export const MENSAJE_NO_AUTO_REVOCAR =
  "No podés revocarte el acceso a vos mismo.";

export const MENSAJE_NO_AUTO_BORRAR = "No podés borrarte a vos mismo.";

export const MENSAJE_SIN_FECHA_INICIO = "Poné la fecha de inicio.";

export const MENSAJE_SIN_FECHA_FIN = "Poné la fecha de fin.";

export const TEXTO_HABILITAR_ACCESO_BLOQUEADO = "Asigná un rol primero";

export type PeriodoAsignacion = {
  id: string;
  rolId: string;
  divisionAnioId: string | null;
  alta: string;
  baja: string | null;
};

export type AltaAsignacion = {
  alcance: AlcanceRol;
  rolId: string;
  divisionAnioId: string | null;
  alta: string;
};

export function fechaHoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

export function altaPorDefecto(alta: string, hoy = fechaHoyIso()): string {
  const valor = alta.trim();
  return valor || hoy;
}

function periodoVigenteEn(
  periodo: Pick<PeriodoAsignacion, "alta" | "baja">,
  dia: string,
): boolean {
  if (periodo.alta > dia) return false;
  if (periodo.baja === null) return true;
  return periodo.baja >= dia;
}

export function hayRolActivo(
  periodos: readonly PeriodoAsignacion[],
  hoy = fechaHoyIso(),
): boolean {
  return periodos.some((p) => periodoVigenteEn(p, hoy));
}

function mismoAmbito(
  a: Pick<PeriodoAsignacion, "rolId" | "divisionAnioId">,
  b: Pick<PeriodoAsignacion, "rolId" | "divisionAnioId">,
): boolean {
  return a.rolId === b.rolId && a.divisionAnioId === b.divisionAnioId;
}

export function validarAltaAsignacion(
  alta: AltaAsignacion,
  existentes: readonly PeriodoAsignacion[],
  hoy = fechaHoyIso(),
): string | null {
  if (alta.alcance === "club" && alta.divisionAnioId) {
    return MENSAJE_ROL_CLUB_SIN_DIVISION;
  }
  if (alta.alcance === "division_anio" && !alta.divisionAnioId) {
    return MENSAJE_DIVISION_ANIO_REQUERIDA;
  }
  if (alta.alcance !== "club" && alta.alcance !== "division_anio") {
    return MENSAJE_ASIGNACION_NIVEL_PENDIENTE;
  }
  const inicio = altaPorDefecto(alta.alta, hoy);
  if (!inicio) return MENSAJE_SIN_FECHA_INICIO;
  const delMismoRol = existentes.filter((p) =>
    mismoAmbito(p, {
      rolId: alta.rolId,
      divisionAnioId: alta.divisionAnioId,
    }),
  );
  if (periodosSeSolapan(delMismoRol, { alta: inicio, baja: null })) {
    return MENSAJE_SOLAPE_MISMO_ROL;
  }
  return null;
}

export function validarRevocacion(
  periodo: Pick<PeriodoAsignacion, "alta" | "baja">,
  baja: string,
): string | null {
  const fin = baja.trim();
  if (!fin) return MENSAJE_SIN_FECHA_FIN;
  if (fin < periodo.alta) return MENSAJE_BAJA_ANTES_DE_ALTA;
  return null;
}

export function validarHabilitarAcceso(params: {
  email: string;
  tieneRolActivo: boolean;
  emailsVinculados: readonly string[];
}): string | null {
  if (!params.tieneRolActivo) return MENSAJE_ASIGNAR_ROL_PRIMERO;
  const email = normalizarEmail(params.email);
  if (!email || !emailValido(email)) {
    return "El email no es válido.";
  }
  const ya = params.emailsVinculados.some(
    (otro) => normalizarEmail(otro) === email,
  );
  if (ya) return MENSAJE_EMAIL_VINCULADO;
  return null;
}

export function errorSiActuaSobreSiMismo(params: {
  actorUsuarioId: string;
  objetivoUsuarioId: string | null;
  accion: "revocar" | "borrar";
}): string | null {
  if (!params.objetivoUsuarioId) return null;
  if (params.actorUsuarioId !== params.objetivoUsuarioId) return null;
  return params.accion === "borrar"
    ? MENSAJE_NO_AUTO_BORRAR
    : MENSAJE_NO_AUTO_REVOCAR;
}

const PUESTO_A_CLAVE_ROL: Record<ClavePuestoStaff, string> = {
  entrenador: "entrenador",
  manager: "manager",
  director_tecnico: "dt",
  preparador_fisico: "pf",
};

export function claveRolDesdePuestoStaff(puesto: ClavePuestoStaff): string {
  return PUESTO_A_CLAVE_ROL[puesto];
}

const CLAVE_ROL_A_PUESTO = new Map<string, ClavePuestoStaff>(
  Object.entries(PUESTO_A_CLAVE_ROL).map(([puesto, clave]) => [
    clave,
    puesto as ClavePuestoStaff,
  ]),
);

export function puestoStaffDesdeClaveRol(
  clave: string | null,
): ClavePuestoStaff | null {
  if (!clave) return null;
  return CLAVE_ROL_A_PUESTO.get(clave) ?? null;
}

export type AsignacionParaFicha = PeriodoAsignacion & {
  nombreRol: string;
  alcance: AlcanceRol;
  etiquetaDivisionAnio: string | null;
};

export type DivisionAnioParaRol = {
  id: string;
  etiqueta: string;
  anio: number;
};

export function textoVigenciaAsignacion(
  periodo: Pick<PeriodoAsignacion, "alta" | "baja">,
  hoy = fechaHoyIso(),
): "activo" | "revocado" | "futuro" {
  if (periodo.alta > hoy) return "futuro";
  if (periodo.baja === null || periodo.baja >= hoy) return "activo";
  return "revocado";
}
