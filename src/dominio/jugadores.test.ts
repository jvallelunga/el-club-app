import { describe, expect, it } from "vitest";
import {
  condicionEfectiva,
  type Condicion,
  type Persona,
} from "./condicion";
import {
  cantidadJugadoresPorDeporte,
  cantidadJugadoresPorDeporteEnElAnio,
  vinculosDelPlantelEnElAnio,
  impactoAlQuitarDeporte,
  jugadoresDelDeporteEnElAnio,
  motivoNoPuedeAnotar,
  nombresDeportesPorSocio,
  personaDelSocio,
  textoConfirmacionBorrarPersona,
  textoConfirmacionQuitarDeporte,
  textoJugadores,
  type ParticipacionEnPlantel,
  type SocioParaJugar,
  type VinculoJugador,
} from "./jugadores";

const masculino16: Condicion = {
  conector: "Y",
  items: [
    { campo: "sexo", valor: "M" },
    { campo: "edad", desde: 16 },
  ],
};

const desde6: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 6 }] };

const anio = 2026;

function socio(parcial: Partial<SocioParaJugar> & Pick<SocioParaJugar, "id">): SocioParaJugar {
  return {
    nombre: "Juan",
    apellido: "Pérez",
    sexo: "M",
    nacimiento: "2000-05-10",
    ...parcial,
  };
}

function participacion(
  parcial: Partial<ParticipacionEnPlantel> &
    Pick<ParticipacionEnPlantel, "personaId" | "deporteId" | "anio" | "division">,
): ParticipacionEnPlantel {
  return {
    nombre: "Juan",
    apellido: "Pérez",
    sexo: "M",
    nacimiento: "2000-05-10",
    ...parcial,
  };
}

describe("jugadoresDelDeporteEnElAnio", () => {
  it("une los planteles de ese año, deja una fila si está en dos divisiones y no saca a quien no cumpliría la edad", () => {
    const lista = jugadoresDelDeporteEnElAnio(
      [
        participacion({
          personaId: "luis",
          nombre: "Luis",
          apellido: "Gómez",
          deporteId: "rugby",
          anio: 2026,
          division: "M18",
        }),
        participacion({
          personaId: "luis",
          nombre: "Luis",
          apellido: "Gómez",
          deporteId: "rugby",
          anio: 2026,
          division: "Los Charitos",
        }),
        participacion({
          personaId: "ana",
          nombre: "Ana",
          apellido: "López",
          sexo: "F",
          nacimiento: "2018-03-01",
          deporteId: "rugby",
          anio: 2026,
          division: "M18",
        }),
        participacion({
          personaId: "pedro",
          nombre: "Pedro",
          apellido: "Ruiz",
          deporteId: "rugby",
          anio: 2025,
          division: "M18",
        }),
        participacion({
          personaId: "marta",
          nombre: "Marta",
          apellido: "Díaz",
          sexo: "F",
          deporteId: "hockey",
          anio: 2026,
          division: "Primera",
        }),
      ],
      "rugby",
      2026,
    );

    expect(lista).toEqual([
      {
        personaId: "luis",
        nombre: "Luis Gómez",
        sexo: "M",
        edad: 26,
        divisiones: ["Los Charitos", "M18"],
      },
      {
        personaId: "ana",
        nombre: "Ana López",
        sexo: "F",
        edad: 8,
        divisiones: ["M18"],
      },
    ]);
  });
});

describe("personaDelSocio", () => {
  it("arma la Persona con sexo y fecha de nacimiento", () => {
    expect(personaDelSocio(socio({ id: "s1" }))).toEqual<Persona>({
      sexo: "M",
      fechaNacimiento: "2000-05-10",
    });
  });
});

describe("motivoNoPuedeAnotar", () => {
  it("es null si cumple la condición efectiva", () => {
    const efectiva = condicionEfectiva(masculino16);
    expect(motivoNoPuedeAnotar(efectiva, personaDelSocio(socio({ id: "s1" })), anio)).toBeNull();
  });

  it("nombra los chequeos que no cumple", () => {
    const efectiva = condicionEfectiva(masculino16);
    const menor = personaDelSocio(socio({ id: "s1", nacimiento: "2015-01-01" }));
    expect(motivoNoPuedeAnotar(efectiva, menor, anio)).toBe("No cumple «16 años o más»");
  });

  it("junta con «y además» lo que falta de cada condición de la efectiva", () => {
    const efectiva = condicionEfectiva(masculino16, desde6);
    const pequenio = personaDelSocio(socio({ id: "s1", nacimiento: "2022-01-01" }));
    expect(motivoNoPuedeAnotar(efectiva, pequenio, anio)).toBe(
      "No cumple «16 años o más, y además 6 años o más»",
    );
  });

  it("si falla toda una condición con Y, nombra cada chequeo que falta", () => {
    const efectiva = condicionEfectiva(masculino16, desde6);
    const mujer = personaDelSocio(socio({ id: "s1", sexo: "F", nacimiento: "2000-01-01" }));
    expect(motivoNoPuedeAnotar(efectiva, mujer, anio)).toBe("No cumple «masculino»");
  });
});

describe("textoJugadores", () => {
  it("arma la etiqueta con el conteo", () => {
    expect(textoJugadores(0)).toBe("Jugadores (0)");
    expect(textoJugadores(1)).toBe("Jugadores (1)");
    expect(textoJugadores(12)).toBe("Jugadores (12)");
  });
});

describe("impactoAlQuitarDeporte", () => {
  const vinculos: VinculoJugador[] = [
    { personaId: "a", deporteId: "rugby" },
    { personaId: "b", deporteId: "rugby" },
    { personaId: "c", deporteId: "rugby" },
    { personaId: "a", deporteId: "hockey" },
    { personaId: "b", deporteId: "tenis" },
  ];

  it("cuenta quiénes pierden el vínculo y quiénes dejan de ser jugadores", () => {
    expect(impactoAlQuitarDeporte(vinculos, "rugby")).toEqual({
      pierdenVinculo: 3,
      dejanDeSerJugadores: 1,
    });
  });

  it("sin jugadores en ese deporte, ambos conteos son 0", () => {
    expect(impactoAlQuitarDeporte(vinculos, "futbol")).toEqual({
      pierdenVinculo: 0,
      dejanDeSerJugadores: 0,
    });
  });
});

describe("textoConfirmacionQuitarDeporte", () => {
  it("es null si nadie pierde el vínculo", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 0, dejanDeSerJugadores: 0 }),
    ).toBeNull();
  });

  it("dice cuántos pierden el vínculo y cuántos dejan de ser jugadores", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 22, dejanDeSerJugadores: 3 }),
    ).toBe(
      "Se cortan los vínculos de 22 jugadores con este deporte. 3 dejan de ser jugadores porque no tienen otro deporte. Todas siguen siendo personas del club.",
    );
  });

  it("singulariza cuando un solo jugador pierde el vínculo y deja de serlo", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 1, dejanDeSerJugadores: 1 }),
    ).toBe(
      "Se corta el vínculo de 1 jugador con este deporte. Deja de ser jugador porque no tiene otro deporte. Sigue siendo persona del club.",
    );
  });

  it("si ninguno deja de ser jugador, igual dice ambos conteos", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 3, dejanDeSerJugadores: 0 }),
    ).toBe(
      "Se cortan los vínculos de 3 jugadores con este deporte. 0 dejan de ser jugadores porque no tienen otro deporte. Todas siguen siendo personas del club.",
    );
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 1, dejanDeSerJugadores: 0 }),
    ).toBe(
      "Se corta el vínculo de 1 jugador con este deporte. 0 dejan de ser jugadores porque no tienen otro deporte. Todas siguen siendo personas del club.",
    );
  });
});

describe("textoConfirmacionBorrarPersona", () => {
  it("es null si la persona no tiene vínculos con deportes", () => {
    expect(textoConfirmacionBorrarPersona([])).toBeNull();
  });

  it("menciona el deporte cuando tiene un solo vínculo", () => {
    expect(textoConfirmacionBorrarPersona(["Rugby"])).toBe(
      "También deja de contar en Rugby.",
    );
  });

  it("enumera los deportes cuando tiene varios vínculos", () => {
    expect(textoConfirmacionBorrarPersona(["Hockey", "Rugby", "Tenis"])).toBe(
      "También deja de contar en Hockey, Rugby y Tenis.",
    );
    expect(textoConfirmacionBorrarPersona(["Hockey", "Rugby"])).toBe(
      "También deja de contar en Hockey y Rugby.",
    );
  });
});

describe("cantidadJugadoresPorDeporte y nombresDeportesPorSocio", () => {
  const vinculos: VinculoJugador[] = [
    { personaId: "a", deporteId: "r" },
    { personaId: "b", deporteId: "r" },
    { personaId: "a", deporteId: "h" },
  ];
  const deportes = [
    { id: "r", nombre: "Rugby" },
    { id: "h", nombre: "Hockey" },
  ];

  it("cuenta jugadores por deporte", () => {
    expect(cantidadJugadoresPorDeporte(vinculos)).toEqual({ r: 2, h: 1 });
  });

  it("cuenta una sola vez a quien está en dos planteles del mismo deporte", () => {
    expect(
      cantidadJugadoresPorDeporte([
        ...vinculos,
        { personaId: "a", deporteId: "r" },
      ]),
    ).toEqual({ r: 2, h: 1 });
  });

  it("el uso del catálogo cuenta solo el plantel del año en curso", () => {
    const anios = [
      { id: "rugby-2026", deporteId: "r", anio: 2026 },
      { id: "rugby-2026-b", deporteId: "r", anio: 2026 },
      { id: "rugby-2025", deporteId: "r", anio: 2025 },
      { id: "hockey-2025", deporteId: "h", anio: 2025 },
    ];
    const plantel = [
      { divisionAnioId: "rugby-2026", personaId: "a" },
      { divisionAnioId: "rugby-2026-b", personaId: "a" },
      { divisionAnioId: "rugby-2025", personaId: "b" },
      { divisionAnioId: "hockey-2025", personaId: "c" },
    ];
    expect(
      cantidadJugadoresPorDeporte(vinculosDelPlantelEnElAnio(anios, plantel, 2026)),
    ).toEqual({ r: 1 });
  });

  it("en un año cuenta solo los planteles de ese año", () => {
    expect(
      cantidadJugadoresPorDeporteEnElAnio(
        [
          { personaId: "a", deporteId: "r", anio: 2026 },
          { personaId: "a", deporteId: "r", anio: 2026 },
          { personaId: "b", deporteId: "r", anio: 2025 },
          { personaId: "c", deporteId: "h", anio: 2026 },
        ],
        2026,
      ),
    ).toEqual({ r: 1, h: 1 });
  });

  it("lista los nombres de deportes por socio, ordenados", () => {
    expect(nombresDeportesPorSocio(vinculos, deportes)).toEqual({
      a: ["Hockey", "Rugby"],
      b: ["Rugby"],
    });
  });

  it("no repite un deporte si el socio está en dos planteles", () => {
    expect(
      nombresDeportesPorSocio(
        [...vinculos, { personaId: "a", deporteId: "r" }],
        deportes,
      ),
    ).toEqual({
      a: ["Hockey", "Rugby"],
      b: ["Rugby"],
    });
  });
});
