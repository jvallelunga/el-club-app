import { describe, expect, it } from "vitest";
import {
  MENSAJE_ESQUEMA_SOLO_LECTURA,
  TEXTO_SIN_ESQUEMA,
  divisionesQueCompartenCancha,
  textoComparteCancha,
  textoDias,
  textoHorario,
  textoLugar,
  textoPeriodo,
  validarEsquemaSemanal,
  type EntradaEsquemaSemanal,
  type EsquemaParaAviso,
  type EsquemaValidado,
} from "./esquema-semanal";

const CANCHA = "cancha-1";

function entrada(parcial: Partial<EntradaEsquemaSemanal> = {}): EntradaEsquemaSemanal {
  return {
    inicio: "2026-03-02",
    fin: "2026-11-28",
    dias: [2, 4],
    horaInicio: "19:00",
    horaFin: "20:30",
    modoLugar: "instalacion",
    instalacionId: CANCHA,
    nota: "media cancha norte",
    lugarExterno: "",
    ...parcial,
  };
}

function validar(parcial: Partial<EntradaEsquemaSemanal> = {}, anio = 2026) {
  return validarEsquemaSemanal({
    anio,
    entrada: entrada(parcial),
    instalacionEsDelClub: true,
  });
}

describe("validar un esquema semanal", () => {
  it("acepta varios días, horario e instalación del club con nota", () => {
    expect(validar()).toEqual({
      ok: true,
      esquema: {
        inicio: "2026-03-02",
        fin: "2026-11-28",
        dias: [2, 4],
        horaInicio: "19:00",
        horaFin: "20:30",
        instalacionId: CANCHA,
        nota: "media cancha norte",
        lugarExterno: null,
      },
    });
  });

  it("acepta un lugar externo y no guarda nota ni instalación", () => {
    expect(
      validar({
        modoLugar: "externo",
        instalacionId: "",
        nota: "no va",
        lugarExterno: "  Parque Municipal  ",
      }),
    ).toEqual({
      ok: true,
      esquema: {
        inicio: "2026-03-02",
        fin: "2026-11-28",
        dias: [2, 4],
        horaInicio: "19:00",
        horaFin: "20:30",
        instalacionId: null,
        nota: null,
        lugarExterno: "Parque Municipal",
      },
    });
  });

  it("rechaza fechas fuera del año de la división-año", () => {
    expect(validar({ inicio: "2025-12-31" })).toEqual({
      ok: false,
      error: "El inicio y el fin de actividades tienen que estar dentro de 2026.",
    });
    expect(validar({ fin: "2027-01-01" }).ok).toBe(false);
  });

  it("rechaza un inicio posterior al fin y un horario que no avanza", () => {
    expect(validar({ inicio: "2026-11-28", fin: "2026-03-02" })).toEqual({
      ok: false,
      error: "El inicio de actividades no puede ser posterior al fin.",
    });
    expect(validar({ horaInicio: "20:30", horaFin: "19:00" })).toEqual({
      ok: false,
      error: "La hora de inicio tiene que ser anterior a la de fin.",
    });
    expect(validar({ horaInicio: "19:00", horaFin: "19:00" }).ok).toBe(false);
  });

  it("pide al menos un día de lunes a domingo", () => {
    expect(validar({ dias: [] })).toEqual({
      ok: false,
      error: "Elegí al menos un día de la semana.",
    });
    expect(validar({ dias: [0, 8] })).toEqual({
      ok: false,
      error: "Elegí días de lunes a domingo.",
    });
  });

  it("pide instalación del club o lugar externo, no los dos vacíos", () => {
    expect(validar({ modoLugar: "instalacion", instalacionId: "" })).toEqual({
      ok: false,
      error: "Elegí una instalación del club o un lugar externo.",
    });
    expect(validar({ modoLugar: "externo", lugarExterno: "   " })).toEqual({
      ok: false,
      error: "Elegí una instalación del club o un lugar externo.",
    });
    expect(
      validarEsquemaSemanal({
        anio: 2026,
        entrada: entrada(),
        instalacionEsDelClub: false,
      }),
    ).toEqual({
      ok: false,
      error: "Esa instalación no es del club.",
    });
  });

  it("permite el mismo día como inicio y fin de actividades", () => {
    const resultado = validar({ inicio: "2026-06-01", fin: "2026-06-01" });
    expect(resultado.ok).toBe(true);
  });
});

function esquema(
  parcial: Partial<EsquemaValidado> & { id: string; divisionAnioId: string; divisionNombre: string },
): EsquemaParaAviso {
  return {
    inicio: "2026-03-02",
    fin: "2026-11-28",
    dias: [2, 4],
    horaInicio: "19:00",
    horaFin: "20:30",
    instalacionId: CANCHA,
    nota: null,
    lugarExterno: null,
    ...parcial,
  };
}

describe("aviso de cancha compartida", () => {
  const m16 = esquema({
    id: "esq-m16",
    divisionAnioId: "anio-m16",
    divisionNombre: "M16",
  });

  it("avisa con el nombre de la otra división y no bloquea el texto", () => {
    const nombres = divisionesQueCompartenCancha(
      {
        ...m16,
        id: "esq-m18",
        divisionAnioId: "anio-m18",
      },
      [m16],
    );
    expect(textoComparteCancha(nombres)).toBe("Comparte cancha con M16");
  });

  it("no avisa si el lugar es externo, aunque el texto coincida", () => {
    const propio = esquema({
      id: "esq-m18",
      divisionAnioId: "anio-m18",
      divisionNombre: "M18",
      instalacionId: null,
      lugarExterno: "Parque Municipal",
    });
    const otro = esquema({
      id: "esq-m16",
      divisionAnioId: "anio-m16",
      divisionNombre: "M16",
      instalacionId: null,
      lugarExterno: "Parque Municipal",
    });
    expect(divisionesQueCompartenCancha(propio, [otro])).toEqual([]);
  });

  it("no avisa a la misma división-año ni si el horario solo se toca", () => {
    const propio = esquema({
      id: "esq-m18",
      divisionAnioId: "anio-m18",
      divisionNombre: "M18",
      horaInicio: "18:00",
      horaFin: "19:00",
    });
    const hermano = esquema({
      id: "esq-m18-sab",
      divisionAnioId: "anio-m18",
      divisionNombre: "M18",
      dias: [6],
    });
    const seToca = esquema({
      id: "esq-m16",
      divisionAnioId: "anio-m16",
      divisionNombre: "M16",
      horaInicio: "19:00",
      horaFin: "20:30",
    });
    expect(divisionesQueCompartenCancha(propio, [hermano, seToca])).toEqual([]);
  });

  it("no avisa si el rango de fechas no cae en un día compartido", () => {
    // 2026-06-01 es lunes. Del 2 al 7 no hay lunes.
    const propio = esquema({
      id: "esq-a",
      divisionAnioId: "anio-a",
      divisionNombre: "M18",
      inicio: "2026-06-01",
      fin: "2026-06-07",
      dias: [1],
      horaInicio: "10:00",
      horaFin: "11:00",
    });
    const otro = esquema({
      id: "esq-b",
      divisionAnioId: "anio-b",
      divisionNombre: "M16",
      inicio: "2026-06-02",
      fin: "2026-06-07",
      dias: [1],
      horaInicio: "10:00",
      horaFin: "11:00",
    });
    expect(divisionesQueCompartenCancha(propio, [otro])).toEqual([]);
  });

  it("avisa si se pisan el día, el horario y el rango, aunque sea un rato", () => {
    const propio = esquema({
      id: "esq-m18",
      divisionAnioId: "anio-m18",
      divisionNombre: "M18",
      horaInicio: "19:00",
      horaFin: "20:30",
    });
    const solapa = esquema({
      id: "esq-m16",
      divisionAnioId: "anio-m16",
      divisionNombre: "M16",
      horaInicio: "20:00",
      horaFin: "21:00",
    });
    expect(divisionesQueCompartenCancha(propio, [solapa])).toEqual(["M16"]);
  });

  it("junta varias divisiones en un solo aviso", () => {
    expect(textoComparteCancha(["M16", "M14"])).toBe("Comparte cancha con M16 y M14");
    expect(textoComparteCancha([])).toBeNull();
  });
});

describe("textos del esquema", () => {
  it("describe días, horario, período y lugar como los ve el Admin", () => {
    expect(TEXTO_SIN_ESQUEMA).toBe("Todavía no hay esquema semanal");
    expect(MENSAJE_ESQUEMA_SOLO_LECTURA).toMatch(/solo lectura/);
    expect(textoDias([4, 2])).toBe("Mar y Jue");
    expect(textoDias([6])).toBe("Sáb");
    expect(textoHorario("19:00", "20:30")).toBe("19:00–20:30");
    expect(textoPeriodo("2026-03-02", "2026-11-28")).toBe("Del 02/03/2026 al 28/11/2026");
    expect(
      textoLugar({
        tipo: "instalacion",
        sedeNombre: "Sede Central",
        instalacionNombre: "Cancha 1",
        nota: "media cancha norte",
      }),
    ).toBe("Sede Central · Cancha 1 (media cancha norte)");
    expect(textoLugar({ tipo: "externo", texto: "Parque Municipal" })).toBe(
      "Lugar externo: Parque Municipal",
    );
  });
});
