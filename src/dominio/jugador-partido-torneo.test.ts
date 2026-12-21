import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  jugadoresParaElPartido,
  puedeElegirJugadores,
  validarEleccion,
  type JugadorDelDeporte,
  equipoOcupadoEseDia,
} from "./jugador-partido-torneo";

const M19 = "da-m19";
const M17 = "da-m17";

const hasta19: Condicion = {
  conector: "Y",
  items: [{ campo: "edad", hasta: 19 }],
};

function jugador(
  parcial: Partial<JugadorDelDeporte> & Pick<JugadorDelDeporte, "personaId">,
): JugadorDelDeporte {
  return {
    nombre: "Juan",
    apellido: "Pérez",
    nacimiento: "2008-03-01",
    sexo: "M",
    divisionAnioIds: [M19],
    divisionNombres: ["M19"],
    enConflicto: false,
    ...parcial,
  };
}

describe("quién elige a los jugadores", () => {
  it("elige el DT de esa división-año", () => {
    expect(
      puedeElegirJugadores({
        divisionAnioId: M19,
        divisionesDondeElige: [M19],
        soloLectura: false,
      }),
    ).toBe(true);
  });

  it("no elige quien no es el DT de esa división-año", () => {
    expect(
      puedeElegirJugadores({
        divisionAnioId: M19,
        divisionesDondeElige: [M17],
        soloLectura: false,
      }),
    ).toBe(false);
    expect(
      puedeElegirJugadores({
        divisionAnioId: M19,
        divisionesDondeElige: [],
        soloLectura: false,
      }),
    ).toBe(false);
  });

  it("no elige en un torneo de solo lectura", () => {
    expect(
      puedeElegirJugadores({
        divisionAnioId: M19,
        divisionesDondeElige: [M19],
        soloLectura: true,
      }),
    ).toBe(false);
  });
});

describe("lista de jugadores del partido", () => {
  const plantel: JugadorDelDeporte[] = [
    jugador({ personaId: "m19", apellido: "Ruiz", divisionAnioIds: [M19], divisionNombres: ["M19"] }),
    jugador({
      personaId: "m17",
      apellido: "Díaz",
      nacimiento: "2009-01-01",
      divisionAnioIds: [M17],
      divisionNombres: ["M17"],
    }),
    jugador({
      personaId: "grande",
      apellido: "Sosa",
      nacimiento: "2004-01-01",
      divisionAnioIds: [M17],
      divisionNombres: ["M17"],
    }),
  ];

  it("muestra primero a los de la división-año y después a los del deporte que cumplen", () => {
    const lista = jugadoresParaElPartido({
      jugadores: plantel,
      divisionAnioId: M19,
      condicion: hasta19,
      anio: 2026,
      elegidos: [],
    });
    expect(lista.deLaDivision.map((item) => item.personaId)).toEqual(["m19"]);
    expect(lista.delDeporte.map((item) => item.personaId)).toEqual(["m17"]);
  });

  it("deja en la división a quien no cumple, para mostrarlo sin poder elegirlo", () => {
    const lista = jugadoresParaElPartido({
      jugadores: [
        jugador({
          personaId: "fuera",
          nacimiento: "2004-01-01",
        }),
      ],
      divisionAnioId: M19,
      condicion: hasta19,
      anio: 2026,
      elegidos: [],
    });
    expect(lista.deLaDivision[0]?.cumpleCondicion).toBe(false);
  });

  it("un elegido que deja de cumplir sigue en la lista, marcado", () => {
    const lista = jugadoresParaElPartido({
      jugadores: [
        jugador({
          personaId: "grande",
          nacimiento: "2004-01-01",
          divisionAnioIds: [M17],
          divisionNombres: ["M17"],
        }),
      ],
      divisionAnioId: M19,
      condicion: hasta19,
      anio: 2026,
      elegidos: ["grande"],
    });
    expect(lista.delDeporte.map((item) => item.personaId)).toEqual(["grande"]);
    expect(lista.delDeporte[0]?.cumpleCondicion).toBe(false);
    expect(lista.delDeporte[0]?.yaNoCumple).toBe(true);
  });

  it("marca en conflicto a quien puede elegirse igual", () => {
    const lista = jugadoresParaElPartido({
      jugadores: [jugador({ personaId: "conflicto", enConflicto: true })],
      divisionAnioId: M19,
      condicion: hasta19,
      anio: 2026,
      elegidos: [],
    });
    expect(lista.deLaDivision[0]?.enConflicto).toBe(true);
    expect(lista.deLaDivision[0]?.cumpleCondicion).toBe(true);
  });
});

describe("elegir un jugador", () => {
  const base = {
    puedeElegir: true,
    cumpleCondicion: true,
    yaElegido: false,
    ocupadoEn: null as string | null,
  };

  it("permite a quien cumple, también si está en conflicto", () => {
    expect(validarEleccion(base)).toEqual({ ok: true });
  });

  it("no permite a quien no cumple la condición", () => {
    expect(validarEleccion({ ...base, cumpleCondicion: false })).toEqual({
      ok: false,
      error: "Ese jugador no cumple la condición del torneo.",
    });
  });

  it("no saca solo a quien ya estaba elegido y dejó de cumplir", () => {
    expect(
      validarEleccion({ ...base, cumpleCondicion: false, yaElegido: true }),
    ).toEqual({ ok: true });
  });

  it("no pone al mismo jugador en dos equipos del torneo el mismo día", () => {
    expect(
      equipoOcupadoEseDia({
        personaId: "m19",
        fecha: "2026-09-12",
        participanteId: "inv-a",
        ocupaciones: [
          {
            personaId: "m19",
            fecha: "2026-09-12",
            participanteId: "inv-b",
            participanteNombre: "Los Cardos B",
          },
        ],
      }),
    ).toBe("Los Cardos B");
    expect(validarEleccion({ ...base, ocupadoEn: "Los Cardos B" })).toEqual({
      ok: false,
      error: "Ese jugador ya está en Los Cardos B ese día.",
    });
  });

  it("no deja elegir a quien no es el DT", () => {
    expect(validarEleccion({ ...base, puedeElegir: false })).toEqual({
      ok: false,
      error: "Solo el DT de la división-año elige a los jugadores.",
    });
  });
});

describe("sin condición", () => {
  it("puede jugar quien está en el plantel del deporte ese año", () => {
    const lista = jugadoresParaElPartido({
      jugadores: [
        jugador({
          personaId: "otro",
          divisionAnioIds: [M17],
          divisionNombres: ["M17"],
        }),
      ],
      divisionAnioId: M19,
      condicion: CONDICION_VACIA,
      anio: 2026,
      elegidos: [],
    });
    expect(lista.delDeporte[0]?.cumpleCondicion).toBe(true);
  });
});