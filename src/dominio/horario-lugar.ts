/**
 * Horario y un solo lugar, compartidos por el esquema semanal y la sesión
 * puntual. Instalación del club con nota opcional, o un lugar externo con
 * nombre obligatorio y link de Maps opcional: nunca los dos. La hora de
 * inicio tiene que ser anterior a la de fin.
 */

export const MENSAJE_HORA_NO_AVANZA =
  "La hora de inicio tiene que ser anterior a la de fin.";

export const MENSAJE_LUGAR_OBLIGATORIO =
  "Elegí una instalación del club o un lugar externo.";

export const MENSAJE_INSTALACION_AJENA = "Esa instalación no es del club.";

const NOTA_MAX = 120;
const LUGAR_EXTERNO_MAX = 200;
const MAPS_URL_MAX = 500;

export type EntradaHorarioYLugar = {
  horaInicio: string;
  horaFin: string;
  modoLugar: "instalacion" | "externo";
  instalacionId: string;
  nota: string;
  lugarExterno: string;
  lugarExternoMapsUrl: string;
};

export type HorarioYLugarValidado = {
  horaInicio: string;
  horaFin: string;
  instalacionId: string | null;
  nota: string | null;
  lugarExterno: string | null;
  lugarExternoMapsUrl: string | null;
};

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

/** Inicio anterior al fin, y un lugar: instalación del club o lugar externo. */
export function validarHorarioYLugar(input: {
  entrada: EntradaHorarioYLugar;
  instalacionEsDelClub: boolean;
}): { ok: true; validado: HorarioYLugarValidado } | { ok: false; error: string } {
  const { entrada } = input;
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
      validado: {
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId,
        nota: nota.length > 0 ? nota : null,
        lugarExterno: null,
        lugarExternoMapsUrl: null,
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
    const mapsUrl = entrada.lugarExternoMapsUrl.trim();
    if (mapsUrl.length > MAPS_URL_MAX) {
      return {
        ok: false,
        error: `El link de Maps puede tener hasta ${MAPS_URL_MAX} caracteres.`,
      };
    }
    return {
      ok: true,
      validado: {
        horaInicio: horaNormalizada(entrada.horaInicio),
        horaFin: horaNormalizada(entrada.horaFin),
        instalacionId: null,
        nota: null,
        lugarExterno,
        lugarExternoMapsUrl: mapsUrl.length > 0 ? mapsUrl : null,
      },
    };
  }

  return { ok: false, error: MENSAJE_LUGAR_OBLIGATORIO };
}
