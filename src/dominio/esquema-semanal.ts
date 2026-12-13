/**
 * Esquema semanal de una división-año (#130, #136). Cada división-año tiene
 * los suyos: días, horario y un lugar (instalación del club con nota
 * opcional, o lugar externo con nombre y Maps opcional). El período de
 * actividades es de la división-año, no del esquema. Si dos de distintas
 * división-año coinciden en instalación, día, horario y períodos, se avisa
 * y no se bloquea. Los lugares externos no avisan. Las sesiones del
 * calendario no viven acá.
 */

import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "./archivado";
import {
  validarHorarioYLugar,
  type EntradaHorarioYLugar,
  type HorarioYLugarValidado,
} from "./horario-lugar";

export {
  MENSAJE_HORA_NO_AVANZA,
  MENSAJE_INSTALACION_AJENA,
  MENSAJE_LUGAR_OBLIGATORIO,
} from "./horario-lugar";

export { textoPeriodoDeActividades as textoPeriodo } from "./division-anio";

export const TEXTO_SIN_ESQUEMA = "Todavía no hay esquema semanal";

export const MENSAJE_ESQUEMA_SOLO_LECTURA =
  "Año pasado: los entrenamientos son solo lectura.";

/** Año pasado o archivado: no se editan el esquema, las sesiones ni la asistencia. */
export function errorSiNoSePuedeEditar(input: {
  anio: number;
  anioEnCurso: number;
  archivado: boolean;
}): string | null {
  if (sePuedeArmarElAnio(input)) return null;
  return input.archivado ? MENSAJE_ARCHIVADO_SOLO_LECTURA : MENSAJE_ESQUEMA_SOLO_LECTURA;
}

export const MENSAJE_SIN_DIAS = "Elegí al menos un día de la semana.";

export const MENSAJE_DIA_INVALIDO = "Elegí días de lunes a domingo.";

/** Lunes = 1 … domingo = 7. */
export const DIAS_DE_SEMANA = [
  { dia: 1, corto: "Lun", nombre: "lunes" },
  { dia: 2, corto: "Mar", nombre: "martes" },
  { dia: 3, corto: "Mié", nombre: "miércoles" },
  { dia: 4, corto: "Jue", nombre: "jueves" },
  { dia: 5, corto: "Vie", nombre: "viernes" },
  { dia: 6, corto: "Sáb", nombre: "sábado" },
  { dia: 7, corto: "Dom", nombre: "domingo" },
] as const;

export type DiaSemana = (typeof DIAS_DE_SEMANA)[number]["dia"];

export type EntradaEsquemaSemanal = EntradaHorarioYLugar & {
  dias: number[];
};

/** Esquema ya válido. El lugar es una instalación o un lugar externo, nunca los dos. */
export type EsquemaValidado = HorarioYLugarValidado & {
  dias: DiaSemana[];
};

export type EsquemaParaAviso = EsquemaValidado & {
  id: string;
  divisionAnioId: string;
  divisionNombre: string;
  /** Período efectivo de esa división-año (para ver si se pisan). */
  inicio: string;
  fin: string;
};

/** Lo que ve el Admin en la lista. El aviso no bloquea. */
export type EsquemaEnLista = EsquemaValidado & {
  id: string;
  divisionAnioId: string;
  divisionId: string;
  divisionNombre: string;
  anio: number;
  sedeId: string | null;
  sedeNombre: string | null;
  instalacionNombre: string | null;
  aviso: string | null;
};

/** Sedes del club para elegir instalación. Solo las de ese club. */
export type SedeParaEsquema = {
  id: string;
  nombre: string;
  instalaciones: { id: string; nombre: string }[];
};

export type LugarVisible =
  | {
      tipo: "instalacion";
      sedeNombre: string;
      instalacionNombre: string;
      nota: string | null;
    }
  | { tipo: "externo"; nombre: string; mapsUrl: string | null };

export type ResultadoValidarEsquema =
  | { ok: true; esquema: EsquemaValidado }
  | { ok: false; error: string };

function minutos(valor: string): number | null {
  const coincidencia = /^(\d{1,2}):(\d{2})$/.exec(valor.trim());
  if (!coincidencia) return null;
  const hora = Number(coincidencia[1]);
  const minuto = Number(coincidencia[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

function esDiaSemana(dia: number): dia is DiaSemana {
  return DIAS_DE_SEMANA.some((item) => item.dia === dia);
}

function diaIso(fecha: string): DiaSemana {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia));
  const domingoCero = utc.getUTCDay();
  return (domingoCero === 0 ? 7 : domingoCero) as DiaSemana;
}

function diaSiguiente(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const utc = new Date(Date.UTC(anio, mes - 1, dia + 1));
  const mesTexto = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const diaTexto = String(utc.getUTCDate()).padStart(2, "0");
  return `${utc.getUTCFullYear()}-${mesTexto}-${diaTexto}`;
}

/** Días, horario y un solo lugar. No mira otras divisiones ni el período. */
export function validarEsquemaSemanal(input: {
  entrada: EntradaEsquemaSemanal;
  instalacionEsDelClub: boolean;
}): ResultadoValidarEsquema {
  const { entrada } = input;

  const diasUnicos = [...new Set(entrada.dias)];
  if (diasUnicos.length === 0) {
    return { ok: false, error: MENSAJE_SIN_DIAS };
  }
  if (!diasUnicos.every(esDiaSemana)) {
    return { ok: false, error: MENSAJE_DIA_INVALIDO };
  }
  const dias = [...diasUnicos].sort((a, b) => a - b);

  const horario = validarHorarioYLugar({
    entrada,
    instalacionEsDelClub: input.instalacionEsDelClub,
  });
  if (!horario.ok) return horario;

  return {
    ok: true,
    esquema: {
      dias,
      ...horario.validado,
    },
  };
}

function horariosSePisan(a: EsquemaValidado, b: EsquemaValidado): boolean {
  const aInicio = minutos(a.horaInicio);
  const aFin = minutos(a.horaFin);
  const bInicio = minutos(b.horaInicio);
  const bFin = minutos(b.horaFin);
  if (aInicio === null || aFin === null || bInicio === null || bFin === null) return false;
  return aInicio < bFin && bInicio < aFin;
}

function hayDiaCompartidoEnElRango(
  a: EsquemaParaAviso,
  b: EsquemaParaAviso,
): boolean {
  const compartidos = new Set(a.dias.filter((dia) => b.dias.includes(dia)));
  if (compartidos.size === 0) return false;
  const desde = a.inicio > b.inicio ? a.inicio : b.inicio;
  const hasta = a.fin < b.fin ? a.fin : b.fin;
  if (desde > hasta) return false;
  let cursor = desde;
  while (cursor <= hasta) {
    if (compartidos.has(diaIso(cursor))) return true;
    if (cursor === hasta) break;
    cursor = diaSiguiente(cursor);
  }
  return false;
}

/**
 * Nombres de otras división-año que usan la misma instalación en un día,
 * horario y período que se pisan. No incluye a la propia división-año ni a
 * lugares externos. El guardado no depende de esta lista.
 */
export function divisionesQueCompartenCancha(
  esquema: EsquemaParaAviso,
  otros: readonly EsquemaParaAviso[],
): string[] {
  if (!esquema.instalacionId) return [];
  const nombres: string[] = [];
  for (const otro of otros) {
    if (otro.id === esquema.id) continue;
    if (otro.divisionAnioId === esquema.divisionAnioId) continue;
    if (otro.instalacionId !== esquema.instalacionId) continue;
    if (!horariosSePisan(esquema, otro)) continue;
    if (!hayDiaCompartidoEnElRango(esquema, otro)) continue;
    if (!nombres.includes(otro.divisionNombre)) nombres.push(otro.divisionNombre);
  }
  return nombres;
}

/** «Comparte cancha con M16» o «Comparte cancha con M16 y M14». Null si no hay. */
export function textoComparteCancha(divisiones: readonly string[]): string | null {
  if (divisiones.length === 0) return null;
  if (divisiones.length === 1) return `Comparte cancha con ${divisiones[0]}`;
  const ultima = divisiones[divisiones.length - 1];
  const anteriores = divisiones.slice(0, -1).join(", ");
  return `Comparte cancha con ${anteriores} y ${ultima}`;
}

export function textoDias(dias: readonly DiaSemana[]): string {
  const ordenados = [...dias].sort((a, b) => a - b);
  const cortos = ordenados.map(
    (dia) => DIAS_DE_SEMANA.find((item) => item.dia === dia)?.corto ?? String(dia),
  );
  if (cortos.length <= 1) return cortos[0] ?? "";
  const ultima = cortos[cortos.length - 1];
  return `${cortos.slice(0, -1).join(", ")} y ${ultima}`;
}

export function textoHorario(horaInicio: string, horaFin: string): string {
  return `${horaInicio}–${horaFin}`;
}

export function textoLugar(lugar: LugarVisible): string {
  if (lugar.tipo === "externo") return `Lugar externo: ${lugar.nombre}`;
  const base = `${lugar.sedeNombre} · ${lugar.instalacionNombre}`;
  return lugar.nota ? `${base} (${lugar.nota})` : base;
}
