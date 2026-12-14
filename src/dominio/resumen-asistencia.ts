/**
 * Resumen de asistencia de una división-año (#150 / #133). Una fila por
 * jugador del plantel actual. Sesión computada: no suspendida, dentro del
 * período, y con al menos una marca (aunque sea de quien ya dejó el plantel).
 * El porcentaje es todos los Presente (normal + diferenciado + no entrenó) /
 * computadas. Sin computadas, queda vacío.
 */

import type { Participacion, Presencia } from "./asistencia";

export type JugadorDelResumen = {
  personaId: string;
  nombre: string;
};

export type SesionParaResumen = {
  id: string;
  fecha: string;
  suspendida: boolean;
};

export type MarcaParaResumen = {
  sesionId: string;
  personaId: string;
  presencia: Presencia;
  participacion: Participacion | null;
  justificada: boolean | null;
};

export type RangoFechas = {
  desde: string;
  hasta: string;
};

export type FilaResumenAsistencia = {
  personaId: string;
  nombre: string;
  /** Todos los Presente: normal + diferenciado + no entrenó. */
  presentes: number;
  normales: number;
  diferenciados: number;
  noEntreno: number;
  /** Ausentes sin justificar (compat UI #128). */
  ausentes: number;
  justificados: number;
  sinJustificar: number;
  computadas: number;
  /** Null cuando no hay sesiones computadas. */
  porcentaje: number | null;
};

export const MENSAJE_RANGO_INVALIDO =
  "La fecha desde tiene que ser anterior o igual a la fecha hasta.";

export function rangoDelAnio(anio: number): RangoFechas {
  return { desde: `${anio}-01-01`, hasta: `${anio}-12-31` };
}

export function rangoDelMes(anio: number, mes: number): RangoFechas {
  const mm = String(mes).padStart(2, "0");
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return {
    desde: `${anio}-${mm}-01`,
    hasta: `${anio}-${mm}-${String(ultimo).padStart(2, "0")}`,
  };
}

export type FiltroResumen =
  | { tipo: "anio" }
  | { tipo: "mes"; mes: number }
  | { tipo: "rango"; desde: string; hasta: string };

export function rangoDelFiltro(
  anio: number,
  filtro: FiltroResumen,
): { ok: true; rango: RangoFechas } | { ok: false; error: string } {
  if (filtro.tipo === "anio") return { ok: true, rango: rangoDelAnio(anio) };
  if (filtro.tipo === "mes") {
    if (!Number.isInteger(filtro.mes) || filtro.mes < 1 || filtro.mes > 12) {
      return { ok: false, error: MENSAJE_RANGO_INVALIDO };
    }
    return { ok: true, rango: rangoDelMes(anio, filtro.mes) };
  }
  if (!filtro.desde || !filtro.hasta || filtro.desde > filtro.hasta) {
    return { ok: false, error: MENSAJE_RANGO_INVALIDO };
  }
  return { ok: true, rango: { desde: filtro.desde, hasta: filtro.hasta } };
}

function enRango(fecha: string, rango: RangoFechas): boolean {
  return fecha >= rango.desde && fecha <= rango.hasta;
}

function sesionComputada(
  sesion: SesionParaResumen,
  rango: RangoFechas,
  marcas: readonly MarcaParaResumen[],
): boolean {
  if (sesion.suspendida || !enRango(sesion.fecha, rango)) return false;
  return marcas.some((marca) => marca.sesionId === sesion.id);
}

/**
 * Filas en el orden del plantel. Quien no está en el plantel no tiene fila,
 * aunque su marca deje la sesión computada.
 */
export function resumenDeAsistencia(input: {
  plantel: readonly JugadorDelResumen[];
  sesiones: readonly SesionParaResumen[];
  marcas: readonly MarcaParaResumen[];
  rango: RangoFechas;
}): FilaResumenAsistencia[] {
  const vistas = new Set<string>();
  const computadas: SesionParaResumen[] = [];
  for (const sesion of input.sesiones) {
    if (vistas.has(sesion.id)) continue;
    vistas.add(sesion.id);
    if (sesionComputada(sesion, input.rango, input.marcas)) computadas.push(sesion);
  }
  const ids = new Set(computadas.map((sesion) => sesion.id));

  return input.plantel.map((jugador) => {
    let presentes = 0;
    let normales = 0;
    let diferenciados = 0;
    let noEntreno = 0;
    let ausentes = 0;
    let justificados = 0;
    let sinJustificar = 0;
    const contadas = new Set<string>();
    for (const marca of input.marcas) {
      if (marca.personaId !== jugador.personaId || !ids.has(marca.sesionId)) continue;
      if (contadas.has(marca.sesionId)) continue;
      contadas.add(marca.sesionId);
      if (marca.presencia === "presente") {
        presentes += 1;
        if (marca.participacion === "normal") normales += 1;
        else if (marca.participacion === "diferenciado") diferenciados += 1;
        else if (marca.participacion === "no_entreno") noEntreno += 1;
      } else if (marca.presencia === "ausente") {
        if (marca.justificada) {
          justificados += 1;
        } else {
          ausentes += 1;
          sinJustificar += 1;
        }
      }
    }
    const total = computadas.length;
    return {
      personaId: jugador.personaId,
      nombre: jugador.nombre,
      presentes,
      normales,
      diferenciados,
      noEntreno,
      ausentes,
      justificados,
      sinJustificar,
      computadas: total,
      porcentaje: total === 0 ? null : Math.round((presentes / total) * 100),
    };
  });
}

export function textoPorcentaje(porcentaje: number | null): string {
  if (porcentaje === null) return "—";
  return `${porcentaje} %`;
}

/** Línea de ficha / historial: % (P de computadas) y desglose Presentes / Ausentes. */
export function textoResumenAsistencia(
  fila: Pick<
    FilaResumenAsistencia,
    | "presentes"
    | "normales"
    | "diferenciados"
    | "noEntreno"
    | "ausentes"
    | "justificados"
    | "sinJustificar"
    | "computadas"
    | "porcentaje"
  >,
): string {
  const ausentes = fila.justificados + fila.sinJustificar;
  return [
    `${textoPorcentaje(fila.porcentaje)} (${fila.presentes} de ${fila.computadas})`,
    `Presentes ${fila.presentes} (N ${fila.normales} · D ${fila.diferenciados} · No ${fila.noEntreno})`,
    `Ausentes ${ausentes} (J ${fila.justificados} · S ${fila.sinJustificar})`,
  ].join(" · ");
}
