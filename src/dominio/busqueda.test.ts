import { describe, expect, it } from "vitest";
import { coincideBusqueda } from "./busqueda";

describe("coincideBusqueda", () => {
  it("no filtra sin consulta", () => {
    expect(coincideBusqueda("", ["Club del Valle"])).toBe(true);
    expect(coincideBusqueda("   ", [])).toBe(true);
  });

  it("ignora acentos y mayúsculas", () => {
    expect(coincideBusqueda("atletico", ["Atlético Ejemplo"])).toBe(true);
    expect(coincideBusqueda("CÓNDORES", ["condores"])).toBe(true);
  });

  it("pide todas las palabras, en cualquier campo y orden", () => {
    expect(coincideBusqueda("2026 union", ["Torneo de la Unión", "Rugby", 2026])).toBe(true);
    expect(coincideBusqueda("union hockey", ["Torneo de la Unión", "Rugby", null])).toBe(false);
  });
});
