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

export const MENSAJE_DEPORTE_CLUB_REQUERIDO =
  "Elegí el deporte del club para este rol.";

export const MENSAJE_ACTIVIDAD_REQUERIDA = "Elegí la actividad para este rol.";

export const MENSAJE_TARGET_DE_OTRO_NIVEL =
  "Ese destino no corresponde al nivel del rol.";

export const MENSAJE_ASIGNACION_NIVEL_PENDIENTE =
  "La asignación de este nivel se hace después.";

export const MENSAJE_ASIGNAR_FUERA_DE_NIVEL =
  "Solo podés asignar o quitar roles dentro de tu nivel.";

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
  deporteId: string | null;
  actividadId: string | null;
  alta: string;
  baja: string | null;
};

export type AltaAsignacion = {
  alcance: AlcanceRol;
  rolId: string;
  divisionAnioId: string | null;
  deporteId?: string | null;
  actividadId?: string | null;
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
  a: Pick<PeriodoAsignacion, "rolId" | "divisionAnioId" | "deporteId" | "actividadId">,
  b: Pick<PeriodoAsignacion, "rolId" | "divisionAnioId" | "deporteId" | "actividadId">,
): boolean {
  return (
    a.rolId === b.rolId &&
    a.divisionAnioId === b.divisionAnioId &&
    a.deporteId === b.deporteId &&
    a.actividadId === b.actividadId
  );
}

function destinoDeAlta(alta: AltaAsignacion): Pick<
  PeriodoAsignacion,
  "divisionAnioId" | "deporteId" | "actividadId"
> {
  return {
    divisionAnioId: alta.divisionAnioId,
    deporteId: alta.deporteId ?? null,
    actividadId: alta.actividadId ?? null,
  };
}

export function validarAltaAsignacion(
  alta: AltaAsignacion,
  existentes: readonly PeriodoAsignacion[],
  hoy = fechaHoyIso(),
): string | null {
  const destino = destinoDeAlta(alta);
  if (alta.alcance === "club") {
    if (destino.divisionAnioId) return MENSAJE_ROL_CLUB_SIN_DIVISION;
    if (destino.deporteId || destino.actividadId) {
      return MENSAJE_TARGET_DE_OTRO_NIVEL;
    }
  } else if (alta.alcance === "deporte_club") {
    if (!destino.deporteId) return MENSAJE_DEPORTE_CLUB_REQUERIDO;
    if (destino.divisionAnioId || destino.actividadId) {
      return MENSAJE_TARGET_DE_OTRO_NIVEL;
    }
  } else if (alta.alcance === "actividad") {
    if (!destino.actividadId) return MENSAJE_ACTIVIDAD_REQUERIDA;
    if (destino.divisionAnioId || destino.deporteId) {
      return MENSAJE_TARGET_DE_OTRO_NIVEL;
    }
  } else if (alta.alcance === "division_anio") {
    if (!destino.divisionAnioId) return MENSAJE_DIVISION_ANIO_REQUERIDA;
    if (destino.deporteId || destino.actividadId) {
      return MENSAJE_TARGET_DE_OTRO_NIVEL;
    }
  } else {
    return MENSAJE_ASIGNACION_NIVEL_PENDIENTE;
  }
  const inicio = altaPorDefecto(alta.alta, hoy);
  if (!inicio) return MENSAJE_SIN_FECHA_INICIO;
  const delMismoRol = existentes.filter((p) =>
    mismoAmbito(p, {
      rolId: alta.rolId,
      ...destino,
    }),
  );
  if (periodosSeSolapan(delMismoRol, { alta: inicio, baja: null })) {
    return MENSAJE_SOLAPE_MISMO_ROL;
  }
  return null;
}

export type AmbitoAsignacion = {
  alcance: AlcanceRol;
  deporteId: string | null;
  actividadId: string | null;
  divisionAnioId: string | null;
};

export type JerarquiaAsignacion = {
  actividades: readonly { id: string; deporteId: string }[];
  divisionesAnio: readonly {
    id: string;
    actividadId: string;
    deporteId: string;
  }[];
};

function deporteDeAmbito(
  ambito: AmbitoAsignacion,
  jerarquia: JerarquiaAsignacion,
): string | null {
  if (ambito.alcance === "deporte_club") return ambito.deporteId;
  if (ambito.alcance === "actividad" && ambito.actividadId) {
    return (
      jerarquia.actividades.find((a) => a.id === ambito.actividadId)?.deporteId ??
      null
    );
  }
  if (ambito.alcance === "division_anio" && ambito.divisionAnioId) {
    return (
      jerarquia.divisionesAnio.find((da) => da.id === ambito.divisionAnioId)
        ?.deporteId ?? null
    );
  }
  return null;
}

function actividadDeAmbito(
  ambito: AmbitoAsignacion,
  jerarquia: JerarquiaAsignacion,
): string | null {
  if (ambito.alcance === "actividad") return ambito.actividadId;
  if (ambito.alcance === "division_anio" && ambito.divisionAnioId) {
    return (
      jerarquia.divisionesAnio.find((da) => da.id === ambito.divisionAnioId)
        ?.actividadId ?? null
    );
  }
  return null;
}

function ambitoCubre(
  gestor: AmbitoAsignacion,
  objetivo: AmbitoAsignacion,
  jerarquia: JerarquiaAsignacion,
): boolean {
  if (gestor.alcance === "club") return true;
  if (objetivo.alcance === "club") return false;
  if (gestor.alcance === "deporte_club") {
    const deporte = deporteDeAmbito(objetivo, jerarquia);
    return Boolean(gestor.deporteId && deporte === gestor.deporteId);
  }
  if (gestor.alcance === "actividad") {
    if (objetivo.alcance === "deporte_club") return false;
    const actividad = actividadDeAmbito(objetivo, jerarquia);
    return Boolean(gestor.actividadId && actividad === gestor.actividadId);
  }
  if (gestor.alcance === "division_anio") {
    return (
      objetivo.alcance === "division_anio" &&
      Boolean(
        gestor.divisionAnioId &&
          objetivo.divisionAnioId === gestor.divisionAnioId,
      )
    );
  }
  return false;
}

/**
 * El Admin del club y el Super Admin asignan en cualquier nivel.
 * Quien tiene gestionar accesos solo asigna o revoca dentro de su nivel.
 */
export function errorSiNoPuedeAsignarEnNivel(params: {
  administraElClub: boolean;
  ambitosConGestion: readonly AmbitoAsignacion[];
  objetivo: AmbitoAsignacion;
  jerarquia: JerarquiaAsignacion;
}): string | null {
  if (params.administraElClub) return null;
  if (
    params.ambitosConGestion.some((ambito) =>
      ambitoCubre(ambito, params.objetivo, params.jerarquia),
    )
  ) {
    return null;
  }
  return MENSAJE_ASIGNAR_FUERA_DE_NIVEL;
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
  deporteId: string;
  actividadId: string;
};

export type DeporteClubParaRol = {
  id: string;
  etiqueta: string;
};

export type ActividadParaRol = {
  id: string;
  deporteId: string;
  etiqueta: string;
};

export function textoVigenciaAsignacion(
  periodo: Pick<PeriodoAsignacion, "alta" | "baja">,
  hoy = fechaHoyIso(),
): "activo" | "revocado" | "futuro" {
  if (periodo.alta > hoy) return "futuro";
  if (periodo.baja === null || periodo.baja >= hoy) return "activo";
  return "revocado";
}
