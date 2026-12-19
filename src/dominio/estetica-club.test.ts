import { describe, expect, it } from "vitest";
import { ratioContraste } from "./paleta";
import {
  coloresEfectivosDelClub,
  coloresPorModoParaGuardar,
  paletaDelClubEnModo,
  selectorTemaDelClubVisible,
  temaForzadoDelClub,
} from "./estetica-club";

describe("modo de color del club", () => {
  it("deja el selector solo cuando las personas eligen", () => {
    expect(selectorTemaDelClubVisible("libre")).toBe(true);
    expect(selectorTemaDelClubVisible("fijo-claro")).toBe(false);
    expect(selectorTemaDelClubVisible("fijo-oscuro")).toBe(false);
    expect(selectorTemaDelClubVisible("fijo-sistema")).toBe(false);
  });

  it("fija claro, oscuro o sistema, y no fuerza nada en modo libre", () => {
    expect(temaForzadoDelClub("libre")).toBeUndefined();
    expect(temaForzadoDelClub("fijo-claro")).toBe("light");
    expect(temaForzadoDelClub("fijo-oscuro")).toBe("dark");
    expect(temaForzadoDelClub("fijo-sistema")).toBe("system");
  });
});

describe("colores por modo", () => {
  it("si el club usa los mismos colores, el oscuro queda vacío y se usa el claro", () => {
    expect(
      coloresPorModoParaGuardar({
        mismosColores: true,
        principalClaro: "#1F4B3A",
        secundarioClaro: "#C4A035",
        principalOscuro: "#7dcea0",
        secundarioOscuro: "#e0c36a",
      }),
    ).toEqual({
      colorPrincipal: "#1f4b3a",
      color2: "#c4a035",
      colorPrincipalOscuro: null,
      color2Oscuro: null,
    });

    expect(
      coloresEfectivosDelClub(
        {
          color_principal: "#1f4b3a",
          color_2: "#c4a035",
          color_principal_oscuro: null,
          color_2_oscuro: null,
        },
        "oscuro",
      ),
    ).toEqual({ principal: "#1f4b3a", secundario: "#c4a035" });
  });

  it("guarda colores distintos para el modo oscuro", () => {
    expect(
      coloresPorModoParaGuardar({
        mismosColores: false,
        principalClaro: "#1f4b3a",
        secundarioClaro: "",
        principalOscuro: "#7DCEA0",
        secundarioOscuro: "#E0C36A",
      }),
    ).toEqual({
      colorPrincipal: "#1f4b3a",
      color2: null,
      colorPrincipalOscuro: "#7dcea0",
      color2Oscuro: "#e0c36a",
    });
  });

  it("en oscuro usa el principal oscuro cuando está cargado", () => {
    expect(
      coloresEfectivosDelClub(
        {
          color_principal: "#1f4b3a",
          color_2: null,
          color_principal_oscuro: "#7dcea0",
          color_2_oscuro: "#e0c36a",
        },
        "oscuro",
      ),
    ).toEqual({ principal: "#7dcea0", secundario: "#e0c36a" });
  });
});

describe("paleta visible del club", () => {
  it("deja el acento legible sobre fondo claro y sobre fondo oscuro", () => {
    const club = {
      color_principal: "#1f4b3a",
      color_2: null,
      color_principal_oscuro: "#1f4b3a",
      color_2_oscuro: null,
    };
    const claro = paletaDelClubEnModo(club, "claro");
    const oscuro = paletaDelClubEnModo(club, "oscuro");
    expect(ratioContraste(claro.marca, "#ffffff")).toBeGreaterThanOrEqual(3);
    expect(ratioContraste(oscuro.marca, "#000000")).toBeGreaterThanOrEqual(3);
    expect(ratioContraste(claro.marca, claro.textoSobreMarca)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      ratioContraste(oscuro.marca, oscuro.textoSobreMarca),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("si no hay secundario, los detalles usan gris", () => {
    const paleta = paletaDelClubEnModo(
      {
        color_principal: "#1f4b3a",
        color_2: null,
        color_principal_oscuro: null,
        color_2_oscuro: null,
      },
      "claro",
    );
    expect(paleta.secundario).toBe("#737373");
    expect(paleta.secundarioExplicito).toBe(false);
  });
});
