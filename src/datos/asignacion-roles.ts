/**
 * Asignar y revocar roles, habilitar acceso (#143). El almacén es el borde
 * con la base; los tests usan uno en memoria.
 */

import {
  altaPorDefecto,
  errorSiActuaSobreSiMismo,
  fechaHoyIso,
  hayRolActivo,
  puestoStaffDesdeClaveRol,
  validarAltaAsignacion,
  validarHabilitarAcceso,
  validarRevocacion,
  type PeriodoAsignacion,
} from "@/dominio/asignacion-roles";
import { anioSoloLectura } from "@/dominio/division-anio";
import { normalizarEmail } from "@/dominio/email";
import type {
  ResultadoConEmail,
  ResultadoConId,
  ResultadoSimple,
} from "@/dominio/resultado";
import type { AlcanceRol } from "@/dominio/roles";
import { MENSAJE_STAFF_SOLO_LECTURA } from "@/dominio/staff-anio";

export type RolCatalogo = {
  id: string;
  nombre: string;
  alcance: AlcanceRol;
  clave: string | null;
  fijo: boolean;
};

export type PersonaAcceso = {
  id: string;
  clubId: string;
  email: string | null;
  usuarioId: string | null;
};

export type AlmacenAsignacionRoles = {
  listarDePersona(clubId: string, personaId: string): Promise<PeriodoAsignacion[]>;
  buscarRol(rolId: string): Promise<RolCatalogo | null>;
  insertar(datos: {
    clubId: string;
    personaId: string;
    rolId: string;
    divisionAnioId: string | null;
    deporteId: string | null;
    actividadId: string | null;
    alta: string;
  }): Promise<{ id: string }>;
  revocar(asignacionId: string, baja: string): Promise<boolean>;
  persona(clubId: string, personaId: string): Promise<PersonaAcceso | null>;
  emailsVinculados(clubId: string, excluirPersonaId: string): Promise<string[]>;
  setUsuario(personaId: string, usuarioId: string | null): Promise<void>;
  buscarUsuarioPorEmail(
    email: string,
  ): Promise<{ id: string; email: string } | null>;
  anioDeDivisionAnio(divisionAnioId: string): Promise<number | null>;
  insertarStaff(datos: {
    clubId: string;
    divisionAnioId: string;
    puesto: string;
    personaId: string;
  }): Promise<void>;
  borrarStaff(datos: {
    clubId: string;
    divisionAnioId: string;
    puesto: string;
    personaId: string;
  }): Promise<void>;
};

export async function asignarRolPersona(
  input: {
    clubId: string;
    personaId: string;
    rolId: string;
    divisionAnioId: string | null;
    deporteId?: string | null;
    actividadId?: string | null;
    alta: string;
    anioEnCurso?: number;
    actorUsuarioId: string;
  },
  almacen: AlmacenAsignacionRoles,
): Promise<ResultadoConId> {
  const rol = await almacen.buscarRol(input.rolId);
  if (!rol || rol.fijo) {
    return { ok: false, error: "Elegí un rol del catálogo." };
  }
  const persona = await almacen.persona(input.clubId, input.personaId);
  if (!persona) {
    return { ok: false, error: "No se encontró esa persona." };
  }
  const auto = errorSiActuaSobreSiMismo({
    actorUsuarioId: input.actorUsuarioId,
    objetivoUsuarioId: persona.usuarioId,
    accion: "revocar",
  });
  if (auto) {
    return { ok: false, error: "No podés asignarte roles a vos mismo." };
  }

  if (rol.alcance === "division_anio") {
    if (!input.divisionAnioId) {
      return { ok: false, error: "Elegí la división-año para este rol." };
    }
    const anio = await almacen.anioDeDivisionAnio(input.divisionAnioId);
    const enCurso = input.anioEnCurso ?? new Date().getFullYear();
    if (anio !== null && anioSoloLectura(anio, enCurso)) {
      return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
    }
  }

  const existentes = await almacen.listarDePersona(input.clubId, input.personaId);
  const alta = altaPorDefecto(input.alta);
  const divisionAnioId = rol.alcance === "division_anio" ? input.divisionAnioId : null;
  const deporteId = rol.alcance === "deporte_club" ? (input.deporteId ?? null) : null;
  const actividadId = rol.alcance === "actividad" ? (input.actividadId ?? null) : null;
  const error = validarAltaAsignacion(
    {
      alcance: rol.alcance,
      rolId: rol.id,
      divisionAnioId,
      deporteId,
      actividadId,
      alta,
    },
    existentes,
  );
  if (error) return { ok: false, error };

  const guardada = await almacen.insertar({
    clubId: input.clubId,
    personaId: input.personaId,
    rolId: rol.id,
    divisionAnioId,
    deporteId,
    actividadId,
    alta,
  });

  const puesto = puestoStaffDesdeClaveRol(rol.clave);
  if (puesto && divisionAnioId) {
    await almacen.insertarStaff({
      clubId: input.clubId,
      divisionAnioId,
      puesto,
      personaId: input.personaId,
    });
  }

  return { ok: true, id: guardada.id };
}

export async function revocarAsignacionPersona(
  input: {
    clubId: string;
    personaId: string;
    asignacionId: string;
    baja: string;
    anioEnCurso?: number;
    actorUsuarioId: string;
  },
  almacen: AlmacenAsignacionRoles,
): Promise<ResultadoSimple> {
  const persona = await almacen.persona(input.clubId, input.personaId);
  if (!persona) {
    return { ok: false, error: "No se encontró esa persona." };
  }
  const auto = errorSiActuaSobreSiMismo({
    actorUsuarioId: input.actorUsuarioId,
    objetivoUsuarioId: persona.usuarioId,
    accion: "revocar",
  });
  if (auto) return { ok: false, error: auto };

  const existentes = await almacen.listarDePersona(input.clubId, input.personaId);
  const periodo = existentes.find((p) => p.id === input.asignacionId);
  if (!periodo) {
    return { ok: false, error: "No se encontró esa asignación." };
  }
  if (periodo.divisionAnioId) {
    const anio = await almacen.anioDeDivisionAnio(periodo.divisionAnioId);
    const enCurso = input.anioEnCurso ?? new Date().getFullYear();
    if (anio !== null && anioSoloLectura(anio, enCurso)) {
      return { ok: false, error: MENSAJE_STAFF_SOLO_LECTURA };
    }
  }
  const baja = altaPorDefecto(input.baja);
  const error = validarRevocacion(periodo, baja);
  if (error) return { ok: false, error };

  const ok = await almacen.revocar(periodo.id, baja);
  if (!ok) return { ok: false, error: "No se pudo revocar. Probá de nuevo." };

  const rol = await almacen.buscarRol(periodo.rolId);
  const puesto = puestoStaffDesdeClaveRol(rol?.clave ?? null);
  if (puesto && periodo.divisionAnioId) {
    await almacen.borrarStaff({
      clubId: input.clubId,
      divisionAnioId: periodo.divisionAnioId,
      puesto,
      personaId: input.personaId,
    });
  }
  return { ok: true };
}

export async function habilitarAccesoPersona(
  input: {
    clubId: string;
    personaId: string;
    email: string;
    actorUsuarioId: string;
  },
  almacen: AlmacenAsignacionRoles,
): Promise<ResultadoConEmail> {
  const persona = await almacen.persona(input.clubId, input.personaId);
  if (!persona) {
    return { ok: false, error: "No se encontró esa persona." };
  }
  const periodos = await almacen.listarDePersona(input.clubId, input.personaId);
  const emails = await almacen.emailsVinculados(input.clubId, input.personaId);
  const error = validarHabilitarAcceso({
    email: input.email || persona.email || "",
    tieneRolActivo: hayRolActivo(periodos),
    emailsVinculados: emails,
  });
  if (error) return { ok: false, error };

  const email = normalizarEmail(input.email || persona.email || "");
  const usuario = await almacen.buscarUsuarioPorEmail(email);
  if (usuario) {
    const auto = errorSiActuaSobreSiMismo({
      actorUsuarioId: input.actorUsuarioId,
      objetivoUsuarioId: usuario.id,
      accion: "revocar",
    });
    if (auto) {
      return { ok: false, error: "No podés habilitarte el acceso a vos mismo." };
    }
    await almacen.setUsuario(input.personaId, usuario.id);
  }
  return { ok: true, email };
}

export async function revocarAccesoPersona(
  input: {
    clubId: string;
    personaId: string;
    actorUsuarioId: string;
  },
  almacen: AlmacenAsignacionRoles,
): Promise<ResultadoSimple> {
  const persona = await almacen.persona(input.clubId, input.personaId);
  if (!persona) {
    return { ok: false, error: "No se encontró esa persona." };
  }
  const auto = errorSiActuaSobreSiMismo({
    actorUsuarioId: input.actorUsuarioId,
    objetivoUsuarioId: persona.usuarioId,
    accion: "revocar",
  });
  if (auto) return { ok: false, error: auto };
  await almacen.setUsuario(input.personaId, null);
  return { ok: true };
}

export function fechaInicioPorDefecto(): string {
  return fechaHoyIso();
}
