import { describe, expect, it } from "vitest";
import { CONDICION_VACIA } from "./condicion";
import {
  criteriosDesempateDisponibles,
  deporteRecibeReglasDeRugby,
  desempatePorDefecto,
  puedeBorrarTorneo,
  puedeCambiarDeporteYAnio,
  puntuacionPorDefecto,
  torneoSoloLectura,
  validarTorneo,
  type TorneoInput,
} from "./torneo";

const rugby = { id: "dep-rugby", nombre: "Rugby masculino" };
const futbol = { id: "dep-futbol", nombre: "Fútbol" };

function input(parcial: Partial<TorneoInput> = {}): TorneoInput {
  return {
    nombre: "Torneo del Interior",
    deporteId: rugby.id,
    anio: 2026,
    condicion: CONDICION_VACIA,
    puntuacion: puntuacionPorDefecto(rugby.nombre),
    desempate: desempatePorDefecto(rugby.nombre),
    ...parcial,
  };
}

describe("reglas de rugby", () => {
  it("reconoce Rugby y los nombres que empiezan por Rugby, no uno que solo lo contiene", () => {
    expect(deporteRecibeReglasDeRugby("Rugby")).toBe(true);
    expect(deporteRecibeReglasDeRugby("Rugby masculino")).toBe(true);
    expect(deporteRecibeReglasDeRugby("Fútbol rugby")).toBe(false);
    expect(deporteRecibeReglasDeRugby("Rugby7")).toBe(false);
  });
});

describe("puntuación y desempate por defecto", () => {
  it("un torneo nuevo de rugby arranca con 4, 2 y 0, bonus de 4 tries y de derrota por 7 o menos", () => {
    expect(puntuacionPorDefecto("Rugby")).toEqual({
      ganado: 4,
      empate: 2,
      perdido: 0,
      bonusOfensivo: { tipo: "tries", n: 4, puntos: 1 },
      bonusDefensivo: { margen: 7, puntos: 1 },
    });
    expect(desempatePorDefecto("Rugby")).toEqual([
      "puntos_entre_igualados",
      "tries_entre_igualados",
      "diferencia_tantos_entre_igualados",
      "diferencia_tantos_tabla",
      "tantos_a_favor",
    ]);
  });

  it("otro deporte arranca con 3, 1 y 0, sin bonus, y el desempate simple", () => {
    expect(puntuacionPorDefecto("Fútbol")).toEqual({
      ganado: 3,
      empate: 1,
      perdido: 0,
      bonusOfensivo: null,
      bonusDefensivo: null,
    });
    expect(desempatePorDefecto("Fútbol")).toEqual([
      "puntos",
      "diferencia_tantos",
      "tantos_a_favor",
    ]);
    expect(criteriosDesempateDisponibles("Fútbol")).not.toContain("tries_entre_igualados");
  });
});

describe("validarTorneo", () => {
  const contexto = {
    anioEnCurso: 2026,
    deportes: [rugby, futbol],
  };

  it("acepta un torneo de rugby con nombre, deporte, año y condición vacía", () => {
    const resultado = validarTorneo(input(), contexto);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.torneo.nombre).toBe("Torneo del Interior");
      expect(resultado.torneo.condicion).toEqual(CONDICION_VACIA);
    }
  });

  it("pide el nombre y rechaza un deporte que no está entre los permitidos", () => {
    expect(validarTorneo(input({ nombre: "  " }), contexto).ok).toBe(false);
    expect(validarTorneo(input({ deporteId: "otro" }), contexto).ok).toBe(false);
  });

  it("acepta cambiar el bonus ofensivo a tries más que el rival", () => {
    const resultado = validarTorneo(
      input({
        puntuacion: {
          ...puntuacionPorDefecto("Rugby"),
          bonusOfensivo: { tipo: "diferencia", n: 3, puntos: 1 },
        },
      }),
      contexto,
    );
    expect(resultado.ok).toBe(true);
  });

  it("rechaza un criterio de desempate repetido o que no corresponde al deporte", () => {
    expect(
      validarTorneo(input({ desempate: ["puntos", "puntos"] }), contexto).ok,
    ).toBe(false);
    expect(
      validarTorneo(
        input({
          deporteId: futbol.id,
          puntuacion: puntuacionPorDefecto(futbol.nombre),
          desempate: ["tries_entre_igualados"],
        }),
        contexto,
      ).ok,
    ).toBe(false);
  });

  it("al editar, no deja cambiar deporte ni año si ya hay una división-año anotada", () => {
    const resultado = validarTorneo(input({ deporteId: futbol.id, anio: 2027 }), {
      ...contexto,
      actual: { deporteId: rugby.id, anio: 2026, divisionesAnioAnotadas: 1 },
    });
    expect(resultado.ok).toBe(false);
  });

  it("al editar, no deja pasar el torneo a un año anterior", () => {
    const resultado = validarTorneo(input({ anio: 2025 }), {
      ...contexto,
      actual: { deporteId: rugby.id, anio: 2026, divisionesAnioAnotadas: 0 },
    });
    expect(resultado.ok).toBe(false);
  });

  it("un torneo de un año anterior no se edita", () => {
    const resultado = validarTorneo(input({ anio: 2025, nombre: "Otro" }), {
      ...contexto,
      actual: { deporteId: rugby.id, anio: 2025, divisionesAnioAnotadas: 0 },
    });
    expect(resultado.ok).toBe(false);
  });
});

describe("bloqueos", () => {
  it("el deporte y el año quedan fijos desde la primera división-año anotada", () => {
    expect(puedeCambiarDeporteYAnio(0)).toBe(true);
    expect(puedeCambiarDeporteYAnio(1)).toBe(false);
  });

  it("se borra solo si no hay resultado confirmado ni propuesta pendiente", () => {
    expect(puedeBorrarTorneo({ hayResultadoConfirmado: false, hayPropuestaPendiente: false })).toBe(
      true,
    );
    expect(puedeBorrarTorneo({ hayResultadoConfirmado: true, hayPropuestaPendiente: false })).toBe(
      false,
    );
    expect(puedeBorrarTorneo({ hayResultadoConfirmado: false, hayPropuestaPendiente: true })).toBe(
      false,
    );
  });

  it("un año anterior se ve en solo lectura", () => {
    expect(torneoSoloLectura(2025, 2026)).toBe(true);
    expect(torneoSoloLectura(2026, 2026)).toBe(false);
    expect(torneoSoloLectura(2027, 2026)).toBe(false);
  });
});
