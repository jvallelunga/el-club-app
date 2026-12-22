import { describe, expect, it } from "vitest";
import { avatarDeClub } from "./avatar-club";

describe("avatarDeClub", () => {
  it("con los dos colores: fondo principal, franja secundaria, iniciales y texto con contraste", () => {
    expect(
      avatarDeClub({ nombre: "Club Ejemplo", colorPrincipal: "#1d4ed8", color2: "#facc15" }),
    ).toEqual({
      iniciales: "CE",
      colores: { fondo: "#1d4ed8", franja: "#facc15", texto: "#ffffff" },
    });
  });

  it("sin color secundario, todo el fondo usa el principal", () => {
    expect(
      avatarDeClub({ nombre: "Centro", colorPrincipal: "#facc15", color2: null }).colores,
    ).toEqual({ fondo: "#facc15", franja: "#facc15", texto: "#000000" });
  });

  it("sin ningún color no hay colores: va el fondo neutro", () => {
    expect(
      avatarDeClub({ nombre: "Once Unidos", colorPrincipal: null, color2: null }),
    ).toEqual({ iniciales: "OU", colores: null });
  });

  it("con solo el color secundario, todo el fondo usa ese color", () => {
    expect(
      avatarDeClub({ nombre: "Once Unidos", colorPrincipal: null, color2: "#166534" }).colores,
    ).toEqual({ fondo: "#166534", franja: "#166534", texto: "#ffffff" });
  });

  it("un color vacío o inválido es como no cargado, y el hexadecimal corto vale", () => {
    expect(
      avatarDeClub({ nombre: "Centro", colorPrincipal: "#FFF", color2: "" }).colores,
    ).toEqual({ fondo: "#ffffff", franja: "#ffffff", texto: "#000000" });
    expect(
      avatarDeClub({ nombre: "Centro", colorPrincipal: "azul", color2: " " }).colores,
    ).toBeNull();
  });

  it("sin nombre no hay iniciales ni signo de pregunta", () => {
    expect(
      avatarDeClub({ nombre: "   ", colorPrincipal: "#1d4ed8", color2: null }).iniciales,
    ).toBe("");
  });
});
