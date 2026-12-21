import { describe, expect, it } from "vitest";
import {
  deporteParaGuardar,
  tipoCanchaEfectivo,
  validarDeporte,
  validarFormato,
  type FormatoInput,
} from "./deportes";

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

describe("validarFormato", () => {
  const valido: FormatoInput = { nombre: "Rugby 15", tipoCancha: "" };

  it("acepta un formato con nombre", () => {
    expect(validarFormato(valido)).toEqual({});
  });

  it("un formato puede tener otro tipo de cancha", () => {
    expect(validarFormato({ nombre: "Rugby 7", tipoCancha: "Cancha de rugby 7" })).toEqual(
      {},
    );
  });

  it("pide el nombre del formato", () => {
    expect(validarFormato({ ...valido, nombre: " " }).nombre).toBeTruthy();
  });
});

describe("tipoCanchaEfectivo", () => {
  it("usa el del formato si es distinto, y si no el del deporte", () => {
    expect(tipoCanchaEfectivo("Cancha de rugby", null)).toBe("Cancha de rugby");
    expect(tipoCanchaEfectivo("Cancha de rugby", "Cancha de rugby 7")).toBe(
      "Cancha de rugby 7",
    );
    expect(tipoCanchaEfectivo(null, null)).toBeNull();
  });
});
