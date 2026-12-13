/**
 * Esquema semanal de una división-año (#130). Cada división-año tiene los
 * suyos: días, horario y un lugar (instalación del club con nota opcional,
 * o texto externo). Si dos de distintas división-año coinciden en
 * instalación, día, horario y fechas, se avisa y no se bloquea. Los lugares
 * externos no avisan. Las sesiones del calendario no viven acá.
 */

export const TEXTO_SIN_ESQUEMA = "Todavía no hay esquema semanal";

export const MENSAJE_ESQUEMA_SOLO_LECTURA =
  "Año pasado: los entrenamientos son solo lectura.";

export const MENSAJE_FECHAS_FUERA_DEL_ANIO =
  "El inicio y el fin de actividades tienen que estar dentro de";

export const MENSAJE_INICIO_POSTERIOR =
  "El inicio de actividades no puede ser posterior al fin.";

export const MENSAJE_HORA_NO_AVANZA =
  "La hora de inicio tiene que ser anterior a la de fin.";

export const MENSAJE_SIN_DIAS = "Elegí al menos un día de la semana.";

export const MENSAJE_DIA_INVALIDO = "Elegí días de lunes a domingo.";

export const MENSAJE_LUGAR_OBLIGATORIO =
  "Elegí una instalación del club o un lugar externo.";

export const MENSAJE_INSTALACION_AJENA = "Esa instalación no es del club.";

const NOTA_MAX = 120;
const LUGAR_EXTERNO_MAX = 200;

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

export type EntradaEsquemaSemanal = {
  inicio: string;
  fin: string;
  dias: number[];
  horaInicio: string;
  horaFin: string;
  modoLugar: "instalacion" | "externo";
  instalacionId: string;
  nota: string;
  lugarExterno: string;
};

/** Esquema ya válido. El lugar es una instalación o un texto, nunca los dos. */
export type EsquemaValidado = {
  inicio: string;
  fin: string;
  dias: DiaSemana[];
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
};

export type EsquemaParaAviso = EsquemaValidado & {
  id: string;
  divisionAnioId: string;
  divisionNombre: string;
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
  | { tipo: "externo"; texto: string };

export type ResultadoValidarEsquema =
  | { ok: true; esquema: EsquemaValidado }
  | { ok: false; error: string };

function fechaReal(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [anio, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

function anioDeFecha(valor: string): number {
  return Number(valor.slice(0, 4));
}

function minutos(valor: string): number | null {
  const coincidencia = /^(\d{1,2}):(\d{2})$/.exec(valor.trim());
  if (!coincidencia) return null;
  const hora = Number(coincidencia[1]);
  const minuto = Number(coincidencia[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

function horaNormalizada(valor: string): string {
  const [hora, minuto] = valor.trim().split(":");
  return `${hora.padStart(2, "0")}:${minuto}`;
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

/** Fechas, días, horario y un solo lugar. No mira otras divisiones. */
export function validarEsquemaSemanal(input: {
  anio: number;
  entrada: EntradaEsquemaSemanal;
  instalacionEsDelClub: boolean;
}): ResultadoValidarEsquema {
  const { entrada } = input;
  if (!fechaReal(entrada.inicio)) {
    return { ok: false, error: "La fecha de inicio no es válida." };
  }
  if (!fechaReal(entrada.fin)) {
    return { ok: false, error: "La fecha de fin no es válida." };
  }
  if (
    anioDeFecha(entrada.inicio) !== input.anio ||
    anioDeFecha(entrada.fin) !== input.anio
  ) {
    return {
      ok: false,
      error: `${MENSAJE_FECHAS_FUERA_DEL_ANIO} ${input.anio}.`,
    };
  }
  if (entrada.inicio > entrada.fin) {
    return { ok: false, error: MENSAJE_INICIO_POSTERIOR };
  }

  const diasUnicos = [...new Set(entrada.dias)];
  if (diasUnicos.length === 0) {
    return { ok: false, error: MENSAJE_SIN_DIAS };
  }
  if (!diasUnicos.every(esDiaSemana)) {
    return { ok: false, error: MENSAJE_DIA_INVALIDO };
  }
  const dias = [...diasUnicos].sort((a, b) => a - b);

  const inicioMin = minutos(entrada.horaInicio);
  const finMin = minutos(entrada.horaFin);
  if (inicioMin === null) {
    return { ok: false, error: "La hora de inicio no es válida." };
  }
  if (finMin === null) {
    return { ok: false, error: "La hora de fin no es válida." };
  }
  if (inicioMin >= finMin) {
    return { ok: false, error: MENSAJE_HORA_NO_AVANZA };
  }

  if (entrada.modoLugar === "instalacion") {
    const instalacionId = entrada.instalacionId.trim();
    if (!instalacionId) return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
    if (!input.instalacionEsDelClub) {
      return { ok: false, error: MENSAJE_INSTALACION_AJENA };
    }
    const nota = entrada.nota.trim();
    if (nota.length > NOTA_MAX) {
      return { ok: false, error: `La nota puede tener hasta ${NOTA_MAX} caracteres.` };
    }
    return {
      ok: true,
      esquema: {
        inicio: entrada.inicio,
        fin: entrada.fin,
        dias,
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId,
        nota: nota.length > 0 ? nota : null,
        lugarExterno: null,
      },
    };
  }

  if (entrada.modoLugar === "externo") {
    const lugarExterno = entrada.lugarExterno.trim();
    if (!lugarExterno) return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
    if (lugarExterno.length > LUGAR_EXTERNO_MAX) {
      return {
        ok: false,
        error: `El lugar externo puede tener hasta ${LUGAR_EXTERNO_MAX} caracteres.`,
      };
    }
    return {
      ok: true,
      esquema: {
        inicio: entrada.inicio,
        fin: entrada.fin,
        dias,
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId: null,
        nota: null,
        lugarExterno,
      },
    };
  }

  return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
}

function horariosSePisan(a: EsquemaValidado, b: EsquemaValidado): boolean {
  const aInicio = minutos(a.horaInicio);
  const aFin = minutos(a.horaFin);
  const bInicio = minutos(b.horaInicio);
  const bFin = minutos(b.horaFin);
  if (aInicio === null || aFin === null || bInicio === null || bFin === null) return false;
  return aInicio < bFin && bInicio < aFin;
}

function hayDiaCompartidoEnElRango(a: EsquemaValidado, b: EsquemaValidado): boolean {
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
 * horario y rango que se pisan. No incluye a la propia división-año ni a
 * lugares externos. El guardado no depende de esta lista.
 */
export function divisionesQueCompartenCancha(
  esquema: EsquemaValidado & { id?: string; divisionAnioId: string },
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

export function textoPeriodo(inicio: string, fin: string): string {
  const mostrar = (fecha: string) => {
    const [anio, mes, dia] = fecha.split("-");
    return `${dia}/${mes}/${anio}`;
  };
  return `Del ${mostrar(inicio)} al ${mostrar(fin)}`;
}

export function textoLugar(lugar: LugarVisible): string {
  if (lugar.tipo === "externo") return `Lugar externo: ${lugar.texto}`;
  const base = `${lugar.sedeNombre} · ${lugar.instalacionNombre}`;
  return lugar.nota ? `${base} (${lugar.nota})` : base;
}
