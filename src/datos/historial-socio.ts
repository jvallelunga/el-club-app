/**
 * Historial del socio (#126), contra un almacén. El alta y la quita del
 * plantel y los puestos de staff lo usan desde los comandos. #122 mueve la
 * fila del plantel por su cuenta: anotar exclusión y reincorporación solo
 * fechan el evento. registrar* sigue siendo el gancho que además toca la fila.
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
  type FichaHistorial,
  type ParticipacionHistorial,
} from "@/dominio/historial-socio";

export type Reloj = () => string;

export type AlmacenHistorial = {
  dePersona(personaId: string): Promise<EventoHistorial[]>;
  agregar(clubId: string, evento: EventoNuevo): Promise<EventoHistorial>;
  borrarEventosDeJugador(personaId: string, divisionAnioId: string): Promise<void>;
};

/** La fila del plantel, sin tocar el historial. Lo usa la exclusión (#122). */
export type PuertoPlantel = {
  anotarFila(divisionAnioId: string, clubId: string, personaId: string): Promise<void>;
  quitarFila(divisionAnioId: string, personaId: string): Promise<void>;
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
  personaId: string,
): Promise<FichaHistorial> {
  return historialEnFicha(await almacen.dePersona(personaId));
}

export async function registrarAltaPlantel(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.dePersona(datos.personaId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    altaDePlantel(eventos, { ...datos, ocurridoEn: reloj() }),
  );
}

/** Quitar del plantel: no queda alta, exclusión ni reincorporación de ese año. */
export async function borrarRastroDeJugador(
  almacen: AlmacenHistorial,
  personaId: string,
  divisionAnioId: string,
): Promise<void> {
  await almacen.borrarEventosDeJugador(personaId, divisionAnioId);
}

/** Fecha la exclusión, con motivo. No toca la fila del plantel ni el alta. */
export async function anotarExclusionEnHistorial(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion & { motivo: string },
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.dePersona(datos.personaId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    exclusionDelPlantel(eventos, { ...datos, ocurridoEn: reloj() }),
  );
}

/**
 * Gancho que además saca la fila del plantel. #122 ya la saca: el comando
 * usa anotarExclusionEnHistorial.
 */
export async function registrarExclusion(
  almacen: AlmacenHistorial,
  plantel: PuertoPlantel,
  datos: DatosParticipacion & { motivo: string },
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const guardado = await anotarExclusionEnHistorial(almacen, datos, reloj);
  if (!guardado.ok) return guardado;
  await plantel.quitarFila(datos.divisionAnioId, datos.personaId);
  return { ok: true };
}

/** Fecha la reincorporación. No anota otra alta ni toca la fila del plantel. */
export async function anotarReincorporacionEnHistorial(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.dePersona(datos.personaId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    reincorporacionAlPlantel(eventos, { ...datos, ocurridoEn: reloj() }),
  );
}

/**
 * Gancho que además vuelve a anotar la fila del plantel, sin otra alta.
 * #122 ya la anota: el comando usa anotarReincorporacionEnHistorial.
 */
export async function registrarReincorporacion(
  almacen: AlmacenHistorial,
  plantel: PuertoPlantel,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const guardado = await anotarReincorporacionEnHistorial(almacen, datos, reloj);
  if (!guardado.ok) return guardado;
  await plantel.anotarFila(datos.divisionAnioId, datos.clubId, datos.personaId);
  return { ok: true };
}

type DatosPuesto = Omit<DatosParticipacion, "personaId"> & {
  personaId: string | null;
  puesto: string;
};

/** Una ficha que no es socia no tiene historial. */
export async function registrarAltaPuesto(
  almacen: AlmacenHistorial,
  datos: DatosPuesto,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  if (!datos.personaId) return { ok: true };
  const eventos = await almacen.dePersona(datos.personaId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    altaDePuesto(eventos, { ...datos, personaId: datos.personaId, ocurridoEn: reloj() }),
  );
}

export async function registrarBajaPuesto(
  almacen: AlmacenHistorial,
  datos: DatosPuesto,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  if (!datos.personaId) return { ok: true };
  const eventos = await almacen.dePersona(datos.personaId);
  return guardarSiHay(
    almacen,
    datos.clubId,
    bajaDePuesto(eventos, { ...datos, personaId: datos.personaId, ocurridoEn: reloj() }),
  );
}
