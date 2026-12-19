import { describe, expect, it } from "vitest";
import {
  POSICIONES_RUGBY,
  deporteRecibePrecargaDeRugby,
  errorAlBorrarPosicion,
  nombrePosicionNormalizado,
  posicionesOrdenadas,
  reordenarPosiciones,
  validarNombrePosicion,
} from "./posiciones-de-juego";

describe("nombre de una posición de juego", () => {
  it("exige un nombre y lo recorta", () => {
    expect(validarNombrePosicion("  Wing  ")).toEqual({ ok: true, nombre: "Wing" });
    expect(validarNombrePosicion("   ")).toEqual({
      ok: false,
      error: "Poné un nombre, por ejemplo «Wing».",
    });
  });

  it("no distingue mayúsculas para el nombre único", () => {
    expect(nombrePosicionNormalizado("Wing")).toBe(nombrePosicionNormalizado(" wing "));
  });
});

describe("orden del catálogo", () => {
  it("precarga rugby en el orden acordado", () => {
    expect(POSICIONES_RUGBY).toEqual([
      "Pilar",
      "Hooker",
      "Segunda línea",
      "Ala",
      "Octavo",
      "Medio scrum",
      "Apertura",
      "Centro",
      "Wing",
      "Fullback",
    ]);
  });

  it("precarga Rugby y los nombres que empiezan por «Rugby »", () => {
    expect(deporteRecibePrecargaDeRugby("Rugby")).toBe(true);
    expect(deporteRecibePrecargaDeRugby("  rugby  ")).toBe(true);
    expect(deporteRecibePrecargaDeRugby("Rugby Masculino")).toBe(true);
    expect(deporteRecibePrecargaDeRugby("Rugby Femenino")).toBe(true);
    expect(deporteRecibePrecargaDeRugby("Mini Rugby")).toBe(false);
    expect(deporteRecibePrecargaDeRugby("Hockey")).toBe(false);
  });

  it("ordena por el orden del catálogo", () => {
    expect(
      posicionesOrdenadas([
        { id: "b", nombre: "Wing", orden: 2, ofrecida: true },
        { id: "a", nombre: "Pilar", orden: 1, ofrecida: true },
      ]).map((p) => p.nombre),
    ).toEqual(["Pilar", "Wing"]);
  });

  it("reordena moviendo una posición", () => {
    const lista = [
      { id: "1", nombre: "Pilar", orden: 1, ofrecida: true },
      { id: "2", nombre: "Hooker", orden: 2, ofrecida: true },
      { id: "3", nombre: "Wing", orden: 3, ofrecida: true },
    ];
    expect(reordenarPosiciones(lista, "3", 1).map((p) => p.id)).toEqual([
      "3",
      "1",
      "2",
    ]);
  });
});

describe("borrar una posición de juego", () => {
  it("deja borrar si nadie la tiene y no hay historial", () => {
    expect(errorAlBorrarPosicion({ enUso: false, enHistorial: false })).toBeNull();
  });

  it("no borra si está en una lista o en el historial", () => {
    expect(errorAlBorrarPosicion({ enUso: true, enHistorial: false })).toBe(
      "No se puede borrar: está en la lista de alguna persona. Dejala de ofrecer.",
    );
    expect(errorAlBorrarPosicion({ enUso: false, enHistorial: true })).toBe(
      "No se puede borrar: quedó en el historial. Dejala de ofrecer.",
    );
  });
});
