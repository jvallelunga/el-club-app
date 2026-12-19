import { describe, expect, it } from "vitest";
import { puedeVerCatalogoDesignSystem } from "./design-system";

describe("puedeVerCatalogoDesignSystem", () => {
  it("fuera de producción lo ve cualquiera", () => {
    expect(
      puedeVerCatalogoDesignSystem({
        esProduccion: false,
        esSuperAdmin: false,
      }),
    ).toBe(true);
  });

  it("en producción solo lo ve el Super Admin", () => {
    expect(
      puedeVerCatalogoDesignSystem({
        esProduccion: true,
        esSuperAdmin: true,
      }),
    ).toBe(true);
    expect(
      puedeVerCatalogoDesignSystem({
        esProduccion: true,
        esSuperAdmin: false,
      }),
    ).toBe(false);
  });
});
