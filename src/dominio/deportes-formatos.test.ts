import { describe, expect, it } from "vitest";
import { deporteParaGuardar, validarDeporte } from "./deportes";

describe("validarDeporte sin condición", () => {
  const valido = {
    nombre: "Rugby",
    icono: "rugby",
    descripcion: "",
    tipoCancha: "Cancha de rugby",
  };

  it("acepta un deporte con nombre, ícono y tipo de cancha, sin condición", () => {
    expect(validarDeporte(valido)).toEqual({});
  });

  it("el tipo de cancha es opcional", () => {
    expect(validarDeporte({ ...valido, tipoCancha: "" })).toEqual({});
  });

  it("limita el tipo de cancha a 60 caracteres", () => {
    expect(validarDeporte({ ...valido, tipoCancha: "a".repeat(61) }).tipoCancha).toBeTruthy();
  });
});

describe("deporteParaGuardar", () => {
  it("guarda el tipo de cancha recortado y no pide condición", () => {
    expect(
      deporteParaGuardar({
        nombre: "  Rugby  ",
        icono: "rugby",
        descripcion: "  ",
        tipoCancha: "  Cancha de rugby  ",
      }),
    ).toEqual({
      nombre: "Rugby",
      icono: "rugby",
      descripcion: null,
      tipoCancha: "Cancha de rugby",
    });
  });
});
