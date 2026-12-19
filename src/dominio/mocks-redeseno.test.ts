import { describe, expect, it } from "vitest";
import {
  CLUB_EJEMPLO,
  PANTALLAS_MOCK,
  paletaDePantalla,
  parametrosMockDesdeQuery,
  selectorTemaVisible,
  vistaMobileRequerida,
} from "./mocks-redeseno";

describe("parametrosMockDesdeQuery", () => {
  it("sin query muestra la portada, paleta de producto y las dos columnas de modo", () => {
    expect(parametrosMockDesdeQuery({})).toEqual({
      pantalla: "portada",
      paleta: "producto",
      vista: "escritorio",
      modoClub: "libre",
    });
  });

  it("lee pantalla, paleta, vista y modo del club cuando son válidos", () => {
    expect(
      parametrosMockDesdeQuery({
        pantalla: "asistencia",
        paleta: "club-claro",
        vista: "mobile",
        modoClub: "fijo-oscuro",
      }),
    ).toEqual({
      pantalla: "asistencia",
      paleta: "club-claro",
      vista: "mobile",
      modoClub: "fijo-oscuro",
    });
  });

  it("ignora valores desconocidos y vuelve al default", () => {
    expect(
      parametrosMockDesdeQuery({
        pantalla: "torneo",
        paleta: "real",
        vista: "tablet",
        modoClub: "sepia",
      }),
    ).toEqual({
      pantalla: "portada",
      paleta: "producto",
      vista: "escritorio",
      modoClub: "libre",
    });
  });
});

describe("paletaDePantalla", () => {
  it("portada e ingreso usan siempre el naranja de producto", () => {
    expect(paletaDePantalla("portada", "club-oscuro")).toBe("producto");
    expect(paletaDePantalla("ingreso", "club-claro")).toBe("producto");
  });

  it("las pantallas del club usan la paleta de club pedida", () => {
    expect(paletaDePantalla("inicio", "club-oscuro")).toBe("club-oscuro");
    expect(paletaDePantalla("club", "club-claro")).toBe("club-claro");
  });

  it("si en una pantalla del club piden producto, usa la paleta de club oscura", () => {
    expect(paletaDePantalla("personas", "producto")).toBe("club-oscuro");
  });
});

describe("selectorTemaVisible", () => {
  it("se ve cuando el club deja elegir el modo", () => {
    expect(selectorTemaVisible("libre")).toBe(true);
  });

  it("se oculta cuando el club fijó un modo", () => {
    expect(selectorTemaVisible("fijo-claro")).toBe(false);
    expect(selectorTemaVisible("fijo-oscuro")).toBe(false);
    expect(selectorTemaVisible("fijo-sistema")).toBe(false);
  });
});

describe("vistaMobileRequerida", () => {
  it("pide vista mobile de portada, inicio del club y asistencia", () => {
    expect(vistaMobileRequerida("portada")).toBe(true);
    expect(vistaMobileRequerida("inicio")).toBe(true);
    expect(vistaMobileRequerida("asistencia")).toBe(true);
  });

  it("no exige mobile en el resto", () => {
    expect(vistaMobileRequerida("ingreso")).toBe(false);
    expect(vistaMobileRequerida("ficha")).toBe(false);
  });
});

describe("catálogo de mocks", () => {
  it("incluye las pantallas del spec", () => {
    expect(PANTALLAS_MOCK.map((p) => p.id)).toEqual([
      "portada",
      "ingreso",
      "inicio",
      "personas",
      "ficha",
      "division",
      "asistencia",
      "club",
    ]);
  });

  it("el club de ejemplo no usa un nombre real", () => {
    expect(CLUB_EJEMPLO.nombre).toBe("Club Atlético Ejemplo");
  });
});
