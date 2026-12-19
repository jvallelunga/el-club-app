import { describe, expect, it } from "vitest";
import {
  alcanzarJugadoresPorPosiciones,
  validarDivisionesDeRutinaPorPosicion,
  validarPosicionesDeRutina,
} from "./rutina-por-posicion-de-juego";

describe("validarPosicionesDeRutina", () => {
  it("acepta una posición de juego", () => {
    expect(validarPosicionesDeRutina(["pos-wing"])).toEqual({
      ok: true,
      posicionesIds: ["pos-wing"],
    });
  });

  it("acepta varias posiciones de juego elegidas en el momento", () => {
    expect(validarPosicionesDeRutina(["pos-wing", "pos-centro"])).toEqual({
      ok: true,
      posicionesIds: ["pos-wing", "pos-centro"],
    });
  });

  it("pide al menos una posición de juego", () => {
    expect(validarPosicionesDeRutina([])).toEqual({
      ok: false,
      error: "La rutina necesita al menos una posición de juego.",
    });
  });

  it("no admite la misma posición de juego dos veces", () => {
    expect(validarPosicionesDeRutina(["pos-wing", "pos-wing"])).toEqual({
      ok: false,
      error: "La rutina no puede repetir una posición de juego.",
    });
  });
});

describe("validarDivisionesDeRutinaPorPosicion", () => {
  it("acepta varias divisiones del mismo deporte", () => {
    expect(
      validarDivisionesDeRutinaPorPosicion([
        { divisionAnioId: "da-m17", deporteId: "rugby" },
        { divisionAnioId: "da-m19", deporteId: "rugby" },
      ]),
    ).toEqual({
      ok: true,
      divisiones: [
        { divisionAnioId: "da-m17", deporteId: "rugby" },
        { divisionAnioId: "da-m19", deporteId: "rugby" },
      ],
    });
  });

  it("pide al menos una división", () => {
    expect(validarDivisionesDeRutinaPorPosicion([])).toEqual({
      ok: false,
      error: "La rutina necesita al menos una división.",
    });
  });

  it("exige que las divisiones sean del mismo deporte", () => {
    expect(
      validarDivisionesDeRutinaPorPosicion([
        { divisionAnioId: "da-m17", deporteId: "rugby" },
        { divisionAnioId: "da-hockey", deporteId: "hockey" },
      ]),
    ).toEqual({
      ok: false,
      error: "Las divisiones de la rutina tienen que ser del mismo deporte.",
    });
  });
});

const plantel = [
  {
    personaId: "p-ana",
    divisionAnioId: "da-m17",
    nombre: "Ana Pérez",
    divisionNombre: "M17",
    posicionesIds: ["pos-wing", "pos-centro"],
  },
  {
    personaId: "p-mia",
    divisionAnioId: "da-m17",
    nombre: "Mia Ruiz",
    divisionNombre: "M17",
    posicionesIds: ["pos-apertura"],
  },
  {
    personaId: "p-leo",
    divisionAnioId: "da-m19",
    nombre: "Leo Díaz",
    divisionNombre: "M19",
    posicionesIds: ["pos-wing"],
  },
  {
    personaId: "p-sol",
    divisionAnioId: "da-m19",
    nombre: "Sol Vega",
    divisionNombre: "M19",
    posicionesIds: [],
  },
] as const;

describe("alcanzarJugadoresPorPosiciones", () => {
  it("alcanza a quien tiene esa posición de juego en su lista", () => {
    expect(
      alcanzarJugadoresPorPosiciones({
        divisiones: [{ divisionAnioId: "da-m17", deporteId: "rugby", nombre: "M17" }],
        posicionesIds: ["pos-wing"],
        plantel,
      }),
    ).toEqual({
      ok: true,
      jugadores: [
        {
          personaId: "p-ana",
          divisionAnioId: "da-m17",
          nombre: "Ana Pérez",
          divisionNombre: "M17",
          posicionesQueCorresponden: ["pos-wing"],
        },
      ],
    });
  });

  it("alcanza a quien tiene alguna de las posiciones elegidas, en varias divisiones", () => {
    const resultado = alcanzarJugadoresPorPosiciones({
      divisiones: [
        { divisionAnioId: "da-m17", deporteId: "rugby", nombre: "M17" },
        { divisionAnioId: "da-m19", deporteId: "rugby", nombre: "M19" },
      ],
      posicionesIds: ["pos-wing", "pos-apertura"],
      plantel,
    });
    expect(resultado).toEqual({
      ok: true,
      jugadores: [
        {
          personaId: "p-ana",
          divisionAnioId: "da-m17",
          nombre: "Ana Pérez",
          divisionNombre: "M17",
          posicionesQueCorresponden: ["pos-wing"],
        },
        {
          personaId: "p-mia",
          divisionAnioId: "da-m17",
          nombre: "Mia Ruiz",
          divisionNombre: "M17",
          posicionesQueCorresponden: ["pos-apertura"],
        },
        {
          personaId: "p-leo",
          divisionAnioId: "da-m19",
          nombre: "Leo Díaz",
          divisionNombre: "M19",
          posicionesQueCorresponden: ["pos-wing"],
        },
      ],
    });
    if (!resultado.ok) return;
    expect(resultado.jugadores[0]).not.toHaveProperty("principal");
  });

  it("deja disponible a qué posiciones suyas corresponde, sin marcar un principal", () => {
    const resultado = alcanzarJugadoresPorPosiciones({
      divisiones: [{ divisionAnioId: "da-m17", deporteId: "rugby", nombre: "M17" }],
      posicionesIds: ["pos-wing", "pos-centro"],
      plantel,
    });
    expect(resultado).toEqual({
      ok: true,
      jugadores: [
        {
          personaId: "p-ana",
          divisionAnioId: "da-m17",
          nombre: "Ana Pérez",
          divisionNombre: "M17",
          posicionesQueCorresponden: ["pos-wing", "pos-centro"],
        },
      ],
    });
  });

  it("no guarda una rutina si una división elegida no tiene jugadores con esas posiciones", () => {
    expect(
      alcanzarJugadoresPorPosiciones({
        divisiones: [
          { divisionAnioId: "da-m17", deporteId: "rugby", nombre: "M17" },
          { divisionAnioId: "da-m19", deporteId: "rugby", nombre: "M19" },
        ],
        posicionesIds: ["pos-apertura"],
        plantel,
      }),
    ).toEqual({
      ok: false,
      error:
        "M19 no tiene jugadores con esas posiciones de juego. La rutina no se guarda vacía.",
    });
  });
});
