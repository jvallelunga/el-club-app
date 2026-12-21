import { describe, expect, it } from "vitest";
import { fotoDeLaCuenta } from "./cuenta";

describe("fotoDeLaCuenta", () => {
  it("usa la foto https de la cuenta", () => {
    expect(
      fotoDeLaCuenta({
        avatar_url: "https://ejemplo.com/avatar.png",
        picture: "https://ejemplo.com/otra.png",
      }),
    ).toBe("https://ejemplo.com/avatar.png");
  });

  it("si no hay avatar_url, usa picture", () => {
    expect(fotoDeLaCuenta({ picture: "https://ejemplo.com/google.png" })).toBe(
      "https://ejemplo.com/google.png",
    );
  });

  it("sin foto https, no hay foto de la cuenta", () => {
    expect(fotoDeLaCuenta({})).toBeNull();
    expect(fotoDeLaCuenta({ avatar_url: "http://ejemplo.com/insegura.png" })).toBeNull();
    expect(fotoDeLaCuenta(null)).toBeNull();
  });
});
