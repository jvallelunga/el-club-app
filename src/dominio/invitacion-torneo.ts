/**
 * Invitación y participante del torneo (#203).
 * El creador invita a un club, incluido el propio, con un nombre visible.
 * El club acepta anotando una división-año o rechaza. El rechazo queda.
 * Un equipo pendiente, rechazado o retirado no juega.
 */

import { cumpleCondicion, type Condicion, type Persona, type Sexo } from "./condicion";

export const ESTADOS_INVITACION = [
  "pendiente",
  "aceptada",
  "rechazada",
  "retirada",
] as const;

export type EstadoInvitacion = (typeof ESTADOS_INVITACION)[number];

export const LARGO_MAXIMO_NOMBRE_VISIBLE = 80;

export type RolEnInvitacion = "creador" | "club";

export type JugadorDelPlantelTorneo = {
  nombre: string;
  apellido: string;
  sexo: Sexo;
  fechaNacimiento: string;
};

export type DivisionAnioParaTorneo = {
  id: string;
  nombre: string;
};

export type ClubParaInvitar = {
  id: string;
  nombre: string;
};

export type RivalParaSumar = {
  id: string;
  nombre: string;
};

export type JugadorMarcadoTorneo = {
  personaId: string;
  nombre: string;
  apellido: string;
  cumple: boolean;
};

export type InvitacionEnTabla = {
  id: string;
  clubId: string;
  clubNombre: string;
  nombreVisible: string;
  estado: EstadoInvitacion;
  divisionAnioId: string | null;
  divisionNombre: string | null;
};

export type RivalEnTorneo = {
  id: string;
  rivalId: string;
  nombre: string;
  estado: "aprobado" | "propuesto" | "descartado";
  creadoPorClubId: string | null;
};

export function esEstadoInvitacion(valor: string): valor is EstadoInvitacion {
  return (ESTADOS_INVITACION as readonly string[]).includes(valor);
}

export function etiquetaEstadoInvitacion(estado: EstadoInvitacion): string {
  if (estado === "pendiente") return "Pendiente";
  if (estado === "aceptada") return "Aceptada";
  if (estado === "rechazada") return "Rechazada";
  return "Retirada";
}

export function validarNombreVisible(nombre: string): string | null {
  const limpio = nombre.trim();
  if (!limpio) return "El equipo necesita un nombre visible.";
  if (limpio.length > LARGO_MAXIMO_NOMBRE_VISIBLE) {
    return "El nombre visible no puede pasar de 80 caracteres.";
  }
  return null;
}

export function puedeAceptarInvitacion(estado: EstadoInvitacion): boolean {
  return estado === "pendiente";
}

export function puedeRechazarInvitacion(estado: EstadoInvitacion): boolean {
  return estado === "pendiente";
}

export function puedeRetirarInvitacion(estado: EstadoInvitacion): boolean {
  return estado === "pendiente";
}

export function equipoJuega(estado: EstadoInvitacion): boolean {
  return estado === "aceptada";
}

export function puedeCambiarNombreVisible(
  rol: RolEnInvitacion,
  estado: EstadoInvitacion,
): boolean {
  if (estado === "rechazada" || estado === "retirada") return false;
  if (rol === "creador") return estado === "pendiente" || estado === "aceptada";
  return estado === "aceptada";
}

export function puedeSacarEquipo(
  estado: EstadoInvitacion,
  tienePartidos: boolean,
): boolean {
  return estado === "aceptada" && !tienePartidos;
}

export function divisionAnioSirveParaTorneo(
  division: { clubId: string; deporteId: string; anio: number },
  torneo: { deporteId: string; anio: number },
  clubInvitadoId: string,
): boolean {
  return (
    division.clubId === clubInvitadoId &&
    division.deporteId === torneo.deporteId &&
    division.anio === torneo.anio
  );
}

export function jugadoresQueNoCumplen(
  plantel: readonly JugadorDelPlantelTorneo[],
  condicion: Condicion,
  anio: number,
): string[] {
  return plantel
    .filter((jugador) => !cumpleCondicion(condicion, jugador as Persona, anio))
    .map((jugador) => `${jugador.nombre} ${jugador.apellido}`);
}
