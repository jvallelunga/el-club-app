import { describe, expect, it } from "vitest";
import { distanciaAlBorde, entornoDelPredio, estaEnElArea } from "./entorno-3d";
import type { Punto } from "./predio";

const AREAS: [string, Punto[]][] = [
  ["un rectángulo", [[0, 0], [280, 0], [280, 160], [0, 160]]],
  ["un área grande y torcida", [[-16, -5], [-208, -186], [105, -504], [399, -195], [92, 106]]],
  ["un área en L", [[0, 0], [300, 0], [300, 120], [120, 120], [120, 300], [0, 300]]],
  ["una vista previa", [[-15, -10], [15, -10], [15, 10], [-15, 10]]],
];

describe("distancias al área", () => {
  const cuadrado: Punto[] = [[0, 0], [10, 0], [10, 10], [0, 10]];

  it("distingue adentro de afuera", () => {
    expect(estaEnElArea([5, 5], cuadrado)).toBe(true);
    expect(estaEnElArea([15, 5], cuadrado)).toBe(false);
  });

  it("mide hasta el lado o la esquina más cercana", () => {
    expect(distanciaAlBorde([5, 13], cuadrado)).toBeCloseTo(3);
    expect(distanciaAlBorde([13, 14], cuadrado)).toBeCloseTo(5);
  });
});

describe("entornoDelPredio", () => {
  it("la misma área da siempre el mismo entorno", () => {
    expect(entornoDelPredio(AREAS[1][1])).toEqual(entornoDelPredio(AREAS[1][1]));
  });

  it.each(AREAS)("con %s, nada del entorno se mete en el predio", (_, area) => {
    for (const { piezas, posicion } of entornoDelPredio(area).partes) {
      // Lo que se levanta del suelo; las calles y los campos van por debajo del área.
      const levantadas = piezas.filter((p) => p.centro[1] + p.tamano[1] / 2 > 0);
      if (levantadas.length === 0) continue;
      const radio = Math.max(
        ...levantadas.map((p) => Math.hypot(p.centro[0], p.centro[2]) + Math.max(p.tamano[0], p.tamano[2]) / 2),
      );
      expect(estaEnElArea(posicion, area)).toBe(false);
      expect(distanciaAlBorde(posicion, area)).toBeGreaterThan(radio);
    }
  });

  it.each(AREAS)("con %s, los faroles de la calle no alumbran el predio", (_, area) => {
    const { luces } = entornoDelPredio(area);
    expect(luces.length).toBeGreaterThan(0);
    for (const { centro, alcance } of luces) {
      expect(estaEnElArea(centro, area)).toBe(false);
      expect(distanciaAlBorde(centro, area)).toBeGreaterThan(alcance);
    }
  });

  it.each(AREAS)("con %s, las montañas cierran el horizonte en toda la vuelta", (_, area) => {
    const { partes, centro, escala } = entornoDelPredio(area);
    const lejanas = partes
      .filter(({ posicion: [e, n] }) => Math.hypot(e - centro[0], n - centro[1]) > 3.5 * escala)
      .map(({ posicion: [e, n] }) => Math.atan2(n - centro[1], e - centro[0]))
      .sort((a, b) => a - b);
    const huecos = lejanas.map((a, i) => (lejanas[i + 1] ?? lejanas[0] + 2 * Math.PI) - a);
    expect(Math.max(...huecos)).toBeLessThan(Math.PI / 4);
  });

  it("solo los picos del fondo tienen nieve, y cada punta encaja en su ladera", () => {
    const montanas = entornoDelPredio(AREAS[0][1]).partes.filter((p) => p.piezas[0].forma === "ladera");
    const nevadas = montanas.filter(({ piezas: [ladera, cumbre] }) => cumbre.color !== ladera.color);
    expect(nevadas.length).toBeGreaterThan(0);
    const altos = (partes: typeof montanas) => partes.map((p) => p.piezas[0].tamano[1]);
    expect(Math.min(...altos(nevadas))).toBeGreaterThan(
      Math.max(...altos(montanas.filter((p) => !nevadas.includes(p)))),
    );
    for (const { piezas: [ladera, cumbre] } of montanas) {
      expect(cumbre).toMatchObject({ forma: "cumbre", centro: ladera.centro, tamano: ladera.tamano });
    }
  });

  it("un predio chico tiene igual un paisaje de tamaño creíble", () => {
    const { tamano, escala } = entornoDelPredio(AREAS[3][1]);
    expect(escala).toBeGreaterThan(tamano);
  });
});
