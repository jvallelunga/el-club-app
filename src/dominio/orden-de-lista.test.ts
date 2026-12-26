import { describe, expect, it } from "vitest";
import { destinoAlArrastrar, moverEnLista, ordenarSegun } from "./orden-de-lista";

describe("destinoAlArrastrar", () => {
  const iguales = [50, 50, 50, 50];

  it("no cambia de lugar hasta pasar la mitad de la fila vecina", () => {
    expect(destinoAlArrastrar(iguales, 1, 0)).toBe(1);
    expect(destinoAlArrastrar(iguales, 1, 24)).toBe(1);
    expect(destinoAlArrastrar(iguales, 1, -24)).toBe(1);
  });

  it("pasa a la vecina al cruzar su mitad, para abajo y para arriba", () => {
    expect(destinoAlArrastrar(iguales, 1, 26)).toBe(2);
    expect(destinoAlArrastrar(iguales, 1, -26)).toBe(0);
    expect(destinoAlArrastrar(iguales, 1, 76)).toBe(3);
  });

  it("no se va de la lista", () => {
    expect(destinoAlArrastrar(iguales, 1, 900)).toBe(3);
    expect(destinoAlArrastrar(iguales, 1, -900)).toBe(0);
  });

  it("tiene en cuenta filas de distinto alto", () => {
    expect(destinoAlArrastrar([40, 120], 0, 50)).toBe(0);
    expect(destinoAlArrastrar([40, 120], 0, 61)).toBe(1);
  });
});

describe("moverEnLista", () => {
  it("saca el elemento y lo pone en el destino", () => {
    expect(moverEnLista(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moverEnLista(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });
});

describe("ordenarSegun", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("sigue el orden pedido", () => {
    expect(ordenarSegun(items, ["c", "a", "b"]).map((i) => i.id)).toEqual(["c", "a", "b"]);
  });

  it("deja al final lo que no figura e ignora lo que ya no está", () => {
    expect(ordenarSegun(items, ["b", "borrado", "a"]).map((i) => i.id)).toEqual(["b", "a", "c"]);
  });
});
