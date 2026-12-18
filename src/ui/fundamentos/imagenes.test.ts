import { describe, expect, it } from "vitest";
import { CLASE_FOTO_DECORATIVA, CLASE_FOTO_COLOR } from "./imagenes";

describe("fotos", () => {
  it("las decorativas van en grises y el escudo o el perfil quedan en color", () => {
    expect(CLASE_FOTO_DECORATIVA).toMatch(/grayscale/);
    expect(CLASE_FOTO_COLOR).not.toMatch(/grayscale/);
  });
});
