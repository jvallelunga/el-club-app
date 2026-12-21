import { describe, expect, it } from "vitest";
import {
  esFiltroClubesSuperAdmin,
  gruposDelFiltroClubes,
} from "./filtro-clubes-super-admin";

describe("gruposDelFiltroClubes", () => {
  it("Todos muestra afiliados, no afiliados y propuestos", () => {
    expect(gruposDelFiltroClubes("todos")).toEqual({
      afiliados: true,
      noAfiliados: true,
      propuestos: true,
    });
  });

  it("cada opción deja solo su grupo", () => {
    expect(gruposDelFiltroClubes("afiliados")).toEqual({
      afiliados: true,
      noAfiliados: false,
      propuestos: false,
    });
    expect(gruposDelFiltroClubes("no-afiliados")).toEqual({
      afiliados: false,
      noAfiliados: true,
      propuestos: false,
    });
    expect(gruposDelFiltroClubes("propuestos")).toEqual({
      afiliados: false,
      noAfiliados: false,
      propuestos: true,
    });
  });

  it("rechaza un valor que no es del filtro", () => {
    expect(esFiltroClubesSuperAdmin("todos")).toBe(true);
    expect(esFiltroClubesSuperAdmin("eliminados")).toBe(false);
  });
});
