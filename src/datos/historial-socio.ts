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

/** Fecha la exclusión, con motivo. No toca la fila del plantel ni el alta. */
export async function anotarExclusionEnHistorial(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion & { motivo: string },
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.deSocio(datos.socioId);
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
  await plantel.quitarFila(datos.divisionAnioId, datos.socioId);
  return { ok: true };
}

/** Fecha la reincorporación. No anota otra alta ni toca la fila del plantel. */
export async function anotarReincorporacionEnHistorial(
  almacen: AlmacenHistorial,
  datos: DatosParticipacion,
  reloj: Reloj,
): Promise<ResultadoSimple> {
  const eventos = await almacen.deSocio(datos.socioId);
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
