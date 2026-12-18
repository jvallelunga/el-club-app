import { describe, expect, it } from "vitest";
import {
  GRIS_SECUNDARIO,
  acentoVisible,
  colorEnlace,
  colorHover,
  colorPressed,
  derivarPaleta,
  esHexValido,
  hexAHsl,
  hslAHex,
  normalizarHex,
  ratioContraste,
  secundarioVisible,
  textoConContrasteAA,
} from "./paleta";

describe("normalizarHex", () => {
  it("acepta #RGB y #RRGGBB", () => {
    expect(normalizarHex("#1f4b3a")).toBe("#1f4b3a");
    expect(normalizarHex("1F4B3A")).toBe("#1f4b3a");
    expect(normalizarHex("#fff")).toBe("#ffffff");
    expect(esHexValido("no")).toBe(false);
  });
});

describe("contraste AA", () => {
  it("elige blanco sobre un verde oscuro y negro sobre blanco", () => {
    expect(textoConContrasteAA("#1f4b3a")).toBe("#ffffff");
    expect(textoConContrasteAA("#ffffff")).toBe("#000000");
    expect(ratioContraste("#1f4b3a", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(ratioContraste("#ffffff", "#000000")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("derivados", () => {
  it("arma hover y pressed distintos de la marca, con texto AA", () => {
    const paleta = derivarPaleta("#1f4b3a");
    expect(paleta.hover).not.toBe(paleta.marca);
    expect(paleta.pressed).not.toBe(paleta.marca);
    expect(colorHover("#1f4b3a")).toBe(paleta.hover);
    expect(colorPressed("#1f4b3a")).toBe(paleta.pressed);
    expect(ratioContraste(paleta.marca, paleta.textoSobreMarca)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("paleta del club", () => {
  it("usa el principal como acento y un gris si no hay secundario", () => {
    const paleta = derivarPaleta("#1f4b3a");
    expect(paleta.marca).toBe("#1f4b3a");
    expect(paleta.secundario).toBe(GRIS_SECUNDARIO);
    expect(paleta.secundarioExplicito).toBe(false);
  });

  it("respeta el secundario cuando el club lo carga", () => {
    const paleta = derivarPaleta("#1f4b3a", "#c47a2c");
    expect(paleta.secundario).toBe("#c47a2c");
    expect(paleta.secundarioExplicito).toBe(true);
  });

  it("el secundario visible cae a gris si no está cargado", () => {
    expect(secundarioVisible(null)).toBe(GRIS_SECUNDARIO);
    expect(secundarioVisible("")).toBe(GRIS_SECUNDARIO);
    expect(secundarioVisible("#c47a2c")).toBe("#c47a2c");
  });

  it("ajusta un acento para que se lea sobre un fondo oscuro", () => {
    const visible = acentoVisible("#1f4b3a", "#0a0a0a");
    expect(ratioContraste(visible, "#0a0a0a")).toBeGreaterThanOrEqual(3);
    expect(hslAHex(0, 0, 1)).toBe("#ffffff");
    expect(hexAHsl("#ffffff")?.l).toBeCloseTo(1, 2);
  });
});

describe("colorEnlace", () => {
  it("deja la marca si ya cumple AA sobre el fondo", () => {
    expect(colorEnlace("#1f4b3a", "#ffffff")).toBe("#1f4b3a");
    expect(ratioContraste(colorEnlace("#1f4b3a", "#ffffff"), "#ffffff")).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("oscurece #FF8C42 sobre un fondo claro hasta cumplir AA", () => {
    const enlace = colorEnlace("#FF8C42", "#ffffff");
    expect(enlace).not.toBe("#ff8c42");
    expect(ratioContraste(enlace, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("aclara #FF8C42 sobre un fondo negro hasta cumplir AA", () => {
    const enlace = colorEnlace("#FF8C42", "#000000");
    expect(ratioContraste(enlace, "#000000")).toBeGreaterThanOrEqual(4.5);
  });
});
