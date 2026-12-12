/**
 * Historial del socio (#126), contra un almacén. El alta y la quita del
 * plantel y los puestos de staff lo usan desde los comandos. Exclusión y
 * reincorporación quedan para #122: sacan o vuelven a anotar la fila del
 * plantel sin borrar el rastro (quitar sí lo borra).
 */

import type { ResultadoSimple } from "@/dominio/resultado";
import {
  altaDePlantel,
  altaDePuesto,
  bajaDePuesto,
  exclusionDelPlantel,
  historialEnFicha,
  reincorporacionAlPlantel,
  type EventoHistorial,
  type EventoNuevo,
  type LineaHistorial,
  type ParticipacionHistorial,
} from "@/dominio/historial-socio";

export type Reloj = () => string;

export type AlmacenHistorial = {
  deSocio(socioId: string): Promise<EventoHistorial[]>;
  agregar(clubId: string, evento: EventoNuevo): Promise<EventoHistorial>;
  borrarEventosDeJugador(socioId: string, divisionAnioId: string): Promise<void>;
};

/** La fila del plantel, sin tocar el historial. Lo usa la exclusión (#122). */
export type PuertoPlantel = {
  anotarFila(divisionAnioId: string, clubId: string, socioId: string): Promise<void>;
  quitarFila(divisionAnioId: string, socioId: string): Promise<void>;
};

export type FichaHistorial = {
  jugador: LineaHistorial[];
  staff: LineaHistorial[];
};

type DatosParticipacion = ParticipacionHistorial & { clubId: string };

async function guardarSiHay(
  almacen: AlmacenHistorial,
  clubId: string,
  decision: { ok: true; evento: EventoNuevo | null } | { ok: false; error: string },
): Promise<ResultadoSimple> {
  if (!decision.ok) return decision;
  if (decision.evento) await almacen.agregar(clubId, decision.evento);
  return { ok: true };
}

export async function historialDelSocio(
  almacen: AlmacenHistorial,
  socioId: string,
): Promise<FichaHistorial> {
  return historialEnFicha(await almacen.deSocio(socioId));
}

export async function registrarAltaPlantel(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.deSocio(datos.socioId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    altaDePlantel(eventos, { ...datos, ocurridoEn: reloj() }),
  );
}

/** Quitar del plantel: no queda alta, exclusión ni reincorporación de ese año. */
export async function borrarRastroDeJugador(
  almacen: AlmacenHistorial,
  socioId: string,
  divisionAnioId: string,
): Promise<void> {
  await almacen.borrarEventosDeJugador(socioId, divisionAnioId);
}

/**
 * Gancho de #122. Deja la exclusión fechada, con motivo, y saca la fila del
 * plantel. No borra el alta.
 */
export async function registrarExclusion(
  almacen: AlmacenHistorial,
  plantel: PuertoPlantel,
  datos: DatosParticipacion & { motivo: string },
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.deSocio(datos.socioId);
  const decision = exclusionDelPlantel(eventos, { ...datos, ocurridoEn: reloj() });
  const guardado = await guardarSiHay(almacen, datos.clubId, decision);
  if (!guardado.ok) return guardado;
  await plantel.quitarFila(datos.divisionAnioId, datos.socioId);
  return { ok: true };
}

/**
 * Gancho de #122. Anota de nuevo la fila del plantel y deja la
 * reincorporación. No escribe otra alta.
 */
export async function registrarReincorporacion(
  almacen: AlmacenHistorial,
  plantel: PuertoPlantel,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.deSocio(datos.socioId);
  const decision = reincorporacionAlPlantel(eventos, { ...datos, ocurridoEn: reloj() });
  const guardado = await guardarSiHay(almacen, datos.clubId, decision);
  if (!guardado.ok) return guardado;
  await plantel.anotarFila(datos.divisionAnioId, datos.clubId, datos.socioId);
  return { ok: true };
}

type DatosPuesto = Omit<DatosParticipacion, "socioId"> & {
  socioId: string | null;
  puesto: string;
};

/** Una ficha que no es socia no tiene historial. */
export async function registrarAltaPuesto(
  almacen: AlmacenHistorial,
  datos: DatosPuesto,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  if (!datos.socioId) return { ok: true };
  const eventos = await almacen.deSocio(datos.socioId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    altaDePuesto(eventos, { ...datos, socioId: datos.socioId, ocurridoEn: reloj() }),
  );
}

export async function registrarBajaPuesto(
  almacen: AlmacenHistorial,
  datos: DatosPuesto,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  if (!datos.socioId) return { ok: true };
  const eventos = await almacen.deSocio(datos.socioId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    bajaDePuesto(eventos, { ...datos, socioId: datos.socioId, ocurridoEn: reloj() }),
  );
}
