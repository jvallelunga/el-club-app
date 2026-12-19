import { describe, expect, it } from "vitest";
import {
  cierreDelAnioEnArgentina,
  posicionesAlCierreDelAnio,
  textoEventoPosicionDeLaPersona,
  type EventoPosicionDeLaPersona,
} from "./historial-posiciones-de-juego";

const wing = "pos-wing";
const pilar = "pos-pilar";

function evento(
  parcial: Partial<EventoPosicionDeLaPersona> &
    Pick<EventoPosicionDeLaPersona, "id" | "tipo" | "ocurridoEn" | "posicionId">,
): EventoPosicionDeLaPersona {
  return {
    personaId: "ana",
    deporteId: "rugby",
    ...parcial,
  };
}

describe("foto de posiciones de juego al 31/12", () => {
  it("corta el año a las 23:59:59.999 hora de Argentina", () => {
    expect(cierreDelAnioEnArgentina(2025)).toBe("2026-01-01T02:59:59.999Z");
  });

  it("deja la lista como estaba al cierre, con el último alta o baja", () => {
    const eventos = [
      evento({
        id: "1",
        posicionId: wing,
        tipo: "alta",
        ocurridoEn: "2025-06-01T15:00:00.000Z",
      }),
      evento({
        id: "2",
        posicionId: pilar,
        tipo: "alta",
        ocurridoEn: "2025-12-31T15:00:00.000Z",
      }),
      evento({
        id: "3",
        posicionId: pilar,
        tipo: "baja",
        ocurridoEn: "2026-01-01T03:00:00.000Z",
      }),
    ];

    expect(posicionesAlCierreDelAnio(eventos, 2025)).toEqual([
      { personaId: "ana", deporteId: "rugby", posicionId: pilar },
      { personaId: "ana", deporteId: "rugby", posicionId: wing },
    ]);
  });

  it("incluye un alta a las 23:59 del 31/12 y deja afuera lo del año siguiente", () => {
    const eventos = [
      evento({
        id: "tarde",
        posicionId: wing,
        tipo: "alta",
        ocurridoEn: "2026-01-01T02:59:59.999Z",
      }),
      evento({
        id: "despues",
        posicionId: pilar,
        tipo: "alta",
        ocurridoEn: "2026-01-01T03:00:00.000Z",
      }),
    ];

    expect(posicionesAlCierreDelAnio(eventos, 2025)).toEqual([
      { personaId: "ana", deporteId: "rugby", posicionId: wing },
    ]);
  });

  it("una baja antes del cierre saca la posición de la foto", () => {
    const eventos = [
      evento({
        id: "1",
        posicionId: wing,
        tipo: "alta",
        ocurridoEn: "2025-03-01T12:00:00.000Z",
      }),
      evento({
        id: "2",
        posicionId: wing,
        tipo: "baja",
        ocurridoEn: "2025-11-01T12:00:00.000Z",
      }),
    ];

    expect(posicionesAlCierreDelAnio(eventos, 2025)).toEqual([]);
  });
});

describe("texto del historial de posiciones de juego", () => {
  it("dice el alta o la baja, la posición y quién", () => {
    expect(
      textoEventoPosicionDeLaPersona({
        tipo: "alta",
        nombrePosicion: "Wing",
        nombreDeporte: "Rugby",
        quien: "Ana Pérez",
      }),
    ).toEqual({
      titulo: "Sumó Wing",
      detalle: "Rugby · Ana Pérez",
    });
    expect(
      textoEventoPosicionDeLaPersona({
        tipo: "baja",
        nombrePosicion: "Apertura",
        nombreDeporte: "Rugby",
        quien: null,
      }),
    ).toEqual({
      titulo: "Quitó Apertura",
      detalle: "Rugby",
    });
  });
});
