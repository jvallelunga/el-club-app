import { describe, expect, it } from "vitest";
import {
  POSICIONES_RUGBY,
  deporteRecibePrecargaDeRugby,
  altaDePosicion,
  errorAlRenombrarPosicion,
  nombrePosicionNormalizado,
  ordenAlFinal,
  posicionesOrdenadas,
  posicionesVigentes,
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

describe("posiciones eliminadas que alguien tiene", () => {
  const pilar = { id: "1", nombre: "Pilar", orden: 1, ofrecida: true };
  const wingEliminada = { id: "2", nombre: "Wing", orden: 4, ofrecida: false };
  const existentes = [pilar, wingEliminada];

  it("no están en el catálogo de hoy", () => {
    expect(posicionesVigentes(existentes)).toEqual([pilar]);
  });

  it("una nueva va después de la última, aunque haya huecos en el orden", () => {
    expect(ordenAlFinal([])).toBe(1);
    expect(ordenAlFinal([pilar, { ...wingEliminada, ofrecida: true }])).toBe(5);
  });

  it("sumar una con el nombre de una eliminada recupera la misma", () => {
    expect(altaDePosicion(" wing ", existentes)).toEqual({ tipo: "recuperar", id: "2" });
    expect(altaDePosicion("Centro", existentes)).toEqual({ tipo: "crear" });
  });

  it("no suma una que ya está en el catálogo", () => {
    expect(altaDePosicion("pilar", existentes)).toEqual({
      tipo: "error",
      error: "Ya hay una posición de juego con ese nombre en este deporte.",
    });
  });

  it("al renombrar, avisa si el nombre es de otra o de una eliminada", () => {
    expect(errorAlRenombrarPosicion("PILAR", existentes, "1")).toBeNull();
    expect(errorAlRenombrarPosicion("Centro", existentes, "1")).toBeNull();
    expect(errorAlRenombrarPosicion("Pilar", existentes, "3")).toBe(
      "Ya hay una posición de juego con ese nombre en este deporte.",
    );
    expect(errorAlRenombrarPosicion("Wing", existentes, "1")).toContain("se eliminó");
  });
});
