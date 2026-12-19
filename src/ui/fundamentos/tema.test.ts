import { describe, expect, it } from "vitest";
import { ratioContraste } from "@/dominio/paleta";
import { derivarPaleta } from "@/dominio/paleta";
import {
  COLOR_PRODUCTO,
  paletaProducto,
  variablesCssAcento,
} from "./tema";

describe("tema de producto", () => {
  it("usa el naranja del logo con texto que cumple AA", () => {
    expect(COLOR_PRODUCTO).toBe("#FF8C42");
    const vars = variablesCssAcento(paletaProducto) as Record<string, string>;
    expect(vars["--primary-claro"].toLowerCase()).toBe("#ff8c42");
    expect(vars["--primary-oscuro"].toLowerCase()).toBe("#ff8c42");
    expect(
      ratioContraste(vars["--primary-claro"], vars["--primary-foreground-claro"]),
    ).toBeGreaterThanOrEqual(4.5);
    expect(ratioContraste("#ffffff", COLOR_PRODUCTO)).toBeLessThan(4.5);
  });

  it("no pisa el fondo: el modo claro u oscuro lo define el tema", () => {
    const vars = variablesCssAcento(paletaProducto) as Record<string, string>;
    expect(vars["--background"]).toBeUndefined();
    expect(vars["--foreground"]).toBeUndefined();
  });

  it("deja el enlace de cada modo listo sin mirar el tema resuelto", () => {
    const vars = variablesCssAcento(paletaProducto) as Record<string, string>;
    expect(vars["--enlace"]).toBeUndefined();
    expect(
      ratioContraste(vars["--enlace-claro"], "#ffffff"),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      ratioContraste(vars["--enlace-oscuro"], "#000000"),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("acento del club", () => {
  it("usa el color principal del club y el secundario aparte", () => {
    const paleta = derivarPaleta("#1f4b3a", "#c47a2c");
    const vars = variablesCssAcento(paleta) as Record<string, string>;
    expect(vars["--primary-claro"]).toBe("#1f4b3a");
    expect(vars["--secundario-claro"]).toBe("#c47a2c");
    expect(
      ratioContraste(vars["--primary-claro"], vars["--primary-foreground-claro"]),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("si el club no carga secundario, el token queda en gris", () => {
    const paleta = derivarPaleta("#1f4b3a");
    const vars = variablesCssAcento(paleta) as Record<string, string>;
    expect(vars["--secundario-claro"]).toBe(paleta.secundario);
    expect(paleta.secundarioExplicito).toBe(false);
  });

  it("puede usar un acento distinto en modo oscuro", () => {
    const claro = derivarPaleta("#1f4b3a", "#c47a2c");
    const oscuro = derivarPaleta("#7dcea0", "#e0c36a");
    const vars = variablesCssAcento(claro, oscuro) as Record<string, string>;
    expect(vars["--primary-claro"]).toBe("#1f4b3a");
    expect(vars["--primary-oscuro"]).toBe("#7dcea0");
    expect(vars["--secundario-oscuro"]).toBe("#e0c36a");
  });
});
