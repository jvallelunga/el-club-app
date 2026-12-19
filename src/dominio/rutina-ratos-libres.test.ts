import { describe, expect, it } from "vitest";
import {
  validarJugadoresDeRutina,
  type JugadorDeRutinaInput,
} from "./rutina-ratos-libres";

const jugador = (
  parcial: Partial<JugadorDeRutinaInput> = {},
): JugadorDeRutinaInput => ({
  personaId: "p-ana",
  divisionAnioId: "da-m17",
  ...parcial,
});

describe("validarJugadoresDeRutina", () => {
  it("acepta un grupo de una sola persona", () => {
    const resultado = validarJugadoresDeRutina([jugador()]);
    expect(resultado).toEqual({
      ok: true,
      jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
    });
  });

  it("acepta jugadores de varias divisiones", () => {
    const resultado = validarJugadoresDeRutina([
      jugador(),
      jugador({ personaId: "p-leo", divisionAnioId: "da-m19" }),
    ]);
    expect(resultado).toEqual({
      ok: true,
      jugadores: [
        { personaId: "p-ana", divisionAnioId: "da-m17" },
        { personaId: "p-leo", divisionAnioId: "da-m19" },
      ],
    });
  });

  it("pide al menos un jugador", () => {
    expect(validarJugadoresDeRutina([])).toEqual({
      ok: false,
      error: "La rutina necesita al menos un jugador.",
    });
  });

  it("no admite el mismo jugador dos veces", () => {
    expect(
      validarJugadoresDeRutina([
        jugador(),
        jugador({ divisionAnioId: "da-m19" }),
      ]),
    ).toEqual({
      ok: false,
      error: "La rutina no puede repetir un jugador.",
    });
  });
});
