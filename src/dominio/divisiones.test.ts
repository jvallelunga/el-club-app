import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  divisionParaGuardar,
  LARGO_MAXIMO_NOMBRE_DIVISION,
  MENSAJE_NOMBRE_DIVISION_REPETIDO,
  moverDivision,
  ordenarDivisiones,
  siguienteOrden,
  textoCantidadDivisiones,
  validarDivision,
  type Division,
} from "./divisiones";

const condicionEdad: Condicion = {
  conector: "Y",
  items: [{ campo: "edad", hasta: 6 }],
};

function division(parcial: Partial<Division> & Pick<Division, "id" | "nombre" | "orden">): Division {
  return {
    clubId: "club-1",
    deporteId: "dep-1",
    condicion: CONDICION_VACIA,
    ...parcial,
  };
}

describe("validarDivision", () => {
  const valido = { nombre: "Los Charitos", condicion: CONDICION_VACIA };

  it("acepta nombre y condición vacía", () => {
    expect(validarDivision(valido)).toEqual({});
  });

  it("acepta una condición con chequeos", () => {
    expect(validarDivision({ ...valido, condicion: condicionEdad })).toEqual({});
  });

  it("pide el nombre", () => {
    expect(validarDivision({ ...valido, nombre: "   " }).nombre).toBeTruthy();
  });

  it(`limita el nombre a ${LARGO_MAXIMO_NOMBRE_DIVISION} caracteres`, () => {
    expect(
      validarDivision({ ...valido, nombre: "a".repeat(LARGO_MAXIMO_NOMBRE_DIVISION) }),
    ).toEqual({});
    expect(
      validarDivision({ ...valido, nombre: "a".repeat(LARGO_MAXIMO_NOMBRE_DIVISION + 1) }).nombre,
    ).toBeTruthy();
  });

  it("rechaza una condición inválida", () => {
    expect(validarDivision({ ...valido, condicion: { conector: "Y", items: "x" } }).condicion).toBeTruthy();
  });

  it("detecta nombre repetido en el mismo deporte del club (sin importar mayúsculas)", () => {
    const errores = validarDivision(valido, {
      nombresExistentes: ["los charitos", "M18"],
    });
    expect(errores.nombre).toBe(MENSAJE_NOMBRE_DIVISION_REPETIDO);
  });

  it("al editar, permite el mismo nombre de la división", () => {
    expect(
      validarDivision(valido, {
        nombresExistentes: ["Los Charitos", "M18"],
        nombreActual: "Los Charitos",
      }),
    ).toEqual({});
  });
});

describe("divisionParaGuardar", () => {
  it("recorta el nombre y tipa la condición vacía", () => {
    expect(
      divisionParaGuardar({ nombre: "  Los Charitos  ", condicion: CONDICION_VACIA }),
    ).toEqual({ nombre: "Los Charitos", condicion: CONDICION_VACIA });
  });
});

describe("ordenar y reordenar", () => {
  const lista = [
    division({ id: "a", nombre: "A", orden: 2 }),
    division({ id: "b", nombre: "B", orden: 1 }),
    division({ id: "c", nombre: "C", orden: 3 }),
  ];

  it("ordena por orden ascendente", () => {
    expect(ordenarDivisiones(lista).map((d) => d.id)).toEqual(["b", "a", "c"]);
  });

  it("sube y baja una división un lugar", () => {
    const ordenada = ordenarDivisiones(lista);
    expect(moverDivision(ordenada, "a", -1).map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(moverDivision(ordenada, "a", 1).map((d) => d.id)).toEqual(["b", "c", "a"]);
  });

  it("no mueve si ya está en el extremo", () => {
    const ordenada = ordenarDivisiones(lista);
    expect(moverDivision(ordenada, "b", -1)).toEqual(ordenada);
    expect(moverDivision(ordenada, "c", 1)).toEqual(ordenada);
  });

  it("renumera el orden 1..n después de mover", () => {
    const movida = moverDivision(ordenarDivisiones(lista), "c", -1);
    expect(movida.map((d) => d.orden)).toEqual([1, 2, 3]);
    expect(movida.map((d) => d.id)).toEqual(["b", "c", "a"]);
  });

  it("siguiente orden es el máximo + 1, o 1 si no hay ninguna", () => {
    expect(siguienteOrden([])).toBe(1);
    expect(siguienteOrden(lista)).toBe(4);
  });
});

describe("textoCantidadDivisiones", () => {
  it("singular y plural", () => {
    expect(textoCantidadDivisiones(0)).toBe("0 divisiones");
    expect(textoCantidadDivisiones(1)).toBe("1 división");
    expect(textoCantidadDivisiones(3)).toBe("3 divisiones");
  });
});
