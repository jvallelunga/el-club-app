import { describe, expect, it } from "vitest";
import {
  rivalExternoParaGuardar,
  validarRivalExterno,
  type RivalExternoInput,
} from "./rival-externo";

function input(parcial: Partial<RivalExternoInput> = {}): RivalExternoInput {
  return {
    nombre: "Once Unidos",
    colorPrincipal: "",
    color2: "",
    telefono: "",
    email: "",
    direccion: "",
    web: "",
    redes: [],
    sedes: [],
    ...parcial,
  };
}

describe("rival externo", () => {
  it("alcanza con el nombre", () => {
    expect(validarRivalExterno(input())).toEqual({});
    expect(rivalExternoParaGuardar(input())).toMatchObject({
      nombre: "Once Unidos",
      color_principal: null,
      color_2: null,
      telefono: null,
      email: null,
      direccion: null,
      web: null,
      redes: [],
      sedes: [],
    });
  });

  it("pide el nombre", () => {
    expect(validarRivalExterno(input({ nombre: "  " })).nombre).toBe(
      "Poné el nombre del rival.",
    );
  });

  it("acepta dos colores en hexadecimal y rechaza uno que no lo es", () => {
    expect(
      validarRivalExterno(
        input({ colorPrincipal: "#1D4ED8", color2: "#fff" }),
      ),
    ).toEqual({});
    expect(
      rivalExternoParaGuardar(
        input({ colorPrincipal: "#1D4ED8", color2: "#fff" }),
      ),
    ).toMatchObject({
      color_principal: "#1d4ed8",
      color_2: "#ffffff",
    });
    expect(
      validarRivalExterno(input({ colorPrincipal: "azul" })).colorPrincipal,
    ).toBe("El color tiene que ser un hexadecimal, por ejemplo #1d4ed8.");
  });

  it("una sede necesita nombre y puede llevar dirección y link de Maps", () => {
    expect(
      validarRivalExterno(
        input({
          sedes: [{ nombre: "", direccion: "Ruta 226", mapsUrl: "" }],
        }),
      ).sedes,
    ).toBe("Cada sede necesita un nombre.");
    expect(
      rivalExternoParaGuardar(
        input({
          sedes: [
            {
              nombre: " Predio ",
              direccion: " Ruta 226 ",
              mapsUrl: " https://maps.google.com/?q=predio ",
            },
          ],
        }),
      ).sedes,
    ).toEqual([
      {
        nombre: "Predio",
        direccion: "Ruta 226",
        maps_url: "https://maps.google.com/?q=predio",
      },
    ]);
  });
});
