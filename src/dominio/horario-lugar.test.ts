import { describe, expect, it } from "vitest";
import { validarHorarioYLugar, type EntradaHorarioYLugar } from "./horario-lugar";

function entrada(parcial: Partial<EntradaHorarioYLugar> = {}): EntradaHorarioYLugar {
  return {
    horaInicio: "19:00",
    horaFin: "20:30",
    modoLugar: "instalacion",
    instalacionId: "cancha-1",
    nota: "",
    lugarExterno: "",
    lugarExternoMapsUrl: "",
    ...parcial,
  };
}

describe("validar horario y lugar", () => {
  it("acepta instalación del club con nota opcional", () => {
    expect(
      validarHorarioYLugar({
        entrada: entrada({ nota: "  media cancha  " }),
        instalacionEsDelClub: true,
      }),
    ).toEqual({
      ok: true,
      validado: {
        horaInicio: "19:00",
        horaFin: "20:30",
        instalacionId: "cancha-1",
        nota: "media cancha",
        lugarExterno: null,
        lugarExternoMapsUrl: null,
      },
    });
  });

  it("acepta lugar externo con nombre obligatorio y link de Maps opcional", () => {
    expect(
      validarHorarioYLugar({
        entrada: entrada({
          modoLugar: "externo",
          instalacionId: "",
          lugarExterno: "  Parque Municipal  ",
          lugarExternoMapsUrl: " https://www.google.com/maps/@-34.6,-58.4,16z ",
        }),
        instalacionEsDelClub: false,
      }),
    ).toEqual({
      ok: true,
      validado: {
        horaInicio: "19:00",
        horaFin: "20:30",
        instalacionId: null,
        nota: null,
        lugarExterno: "Parque Municipal",
        lugarExternoMapsUrl: "https://www.google.com/maps/@-34.6,-58.4,16z",
      },
    });
  });

  it("acepta lugar externo sin link de Maps", () => {
    expect(
      validarHorarioYLugar({
        entrada: entrada({
          modoLugar: "externo",
          instalacionId: "",
          lugarExterno: "Arroyo Blanco",
          lugarExternoMapsUrl: "   ",
        }),
        instalacionEsDelClub: false,
      }),
    ).toMatchObject({
      ok: true,
      validado: {
        lugarExterno: "Arroyo Blanco",
        lugarExternoMapsUrl: null,
      },
    });
  });

  it("pide nombre si el lugar es externo", () => {
    expect(
      validarHorarioYLugar({
        entrada: entrada({
          modoLugar: "externo",
          instalacionId: "",
          lugarExterno: "  ",
          lugarExternoMapsUrl: "https://maps.google.com/?q=-34,-58",
        }),
        instalacionEsDelClub: false,
      }),
    ).toEqual({
      ok: false,
      error: "Elegí una instalación del club o un lugar externo.",
    });
  });
});
