import { describe, expect, it } from "vitest";
import {
  condicionEfectiva,
  type Condicion,
  type Persona,
} from "./condicion";
import {
  errorAlAnotar,
  cantidadJugadoresPorDeporte,
  impactoAlQuitarDeporte,
  jugadoresEnLista,
  motivoEnConflicto,
  motivoNoPuedeAnotar,
  nombresDeportesPorSocio,
  opcionesParaAnotar,
  personaDelSocio,
  textoAvisoConflicto,
  textoConfirmacionBorrarSocio,
  textoConfirmacionQuitarDeporte,
  textoJugadores,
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

describe("errorAlAnotar", () => {
  it("rechaza si el deporte está borrado del catálogo", () => {
    expect(
      errorAlAnotar({
        efectiva: condicionEfectiva(masculino16),
        persona: personaDelSocio(socio({ id: "s1" })),
        anioActual: anio,
        yaAnotado: false,
        deporteBorrado: true,
      }),
    ).toBe("Ese deporte está borrado del catálogo: no se pueden anotar jugadores.");
  });

  it("rechaza si ya está anotado", () => {
    expect(
      errorAlAnotar({
        efectiva: condicionEfectiva(masculino16),
        persona: personaDelSocio(socio({ id: "s1" })),
        anioActual: anio,
        yaAnotado: true,
      }),
    ).toBe("Ese socio ya está anotado en este deporte.");
  });

  it("rechaza con el motivo si no cumple la condición efectiva", () => {
    expect(
      errorAlAnotar({
        efectiva: condicionEfectiva(masculino16),
        persona: personaDelSocio(socio({ id: "s1", sexo: "F" })),
        anioActual: anio,
        yaAnotado: false,
      }),
    ).toBe("No cumple «masculino»");
  });

  it("acepta si cumple y no está anotado", () => {
    expect(
      errorAlAnotar({
        efectiva: condicionEfectiva(masculino16),
        persona: personaDelSocio(socio({ id: "s1" })),
        anioActual: anio,
        yaAnotado: false,
      }),
    ).toBeNull();
  });
});

describe("opcionesParaAnotar", () => {
  it("omite a los ya anotados y deshabilita a los que no cumplen, con motivo", () => {
    const efectiva = condicionEfectiva(masculino16);
    const socios = [
      socio({ id: "ok", nombre: "Luis", apellido: "Gómez" }),
      socio({ id: "ya", nombre: "Pedro", apellido: "Ruiz" }),
      socio({ id: "no", nombre: "Ana", apellido: "López", sexo: "F" }),
    ];
    const opciones = opcionesParaAnotar(socios, new Set(["ya"]), efectiva, anio);
    expect(opciones).toEqual([
      {
        socioId: "ok",
        nombre: "Luis Gómez",
        sexo: "M",
        edad: 26,
        puede: true,
        motivo: null,
      },
      {
        socioId: "no",
        nombre: "Ana López",
        sexo: "F",
        edad: 26,
        puede: false,
        motivo: "No cumple «masculino»",
      },
    ]);
  });
});

describe("textoJugadores", () => {
  it("arma la etiqueta con el conteo", () => {
    expect(textoJugadores(0)).toBe("Jugadores (0)");
    expect(textoJugadores(1)).toBe("Jugadores (1)");
    expect(textoJugadores(12)).toBe("Jugadores (12)");
  });
});

describe("motivoEnConflicto", () => {
  it("es null si el jugador sigue cumpliendo la condición efectiva", () => {
    const efectiva = condicionEfectiva(masculino16);
    expect(motivoEnConflicto(efectiva, personaDelSocio(socio({ id: "s1" })), anio)).toBeNull();
  });

  it("explica el conflicto con el mismo formato del mock D", () => {
    const efectiva = condicionEfectiva(masculino16);
    const menor = personaDelSocio(socio({ id: "s1", nacimiento: "2015-01-01" }));
    expect(motivoEnConflicto(efectiva, menor, anio)).toBe(
      "En conflicto: no cumple «16 años o más»",
    );
  });

  it("cubre cambio de condición del club (efectiva = deporte Y club)", () => {
    const efectiva = condicionEfectiva(masculino16, desde6);
    const pequenio = personaDelSocio(socio({ id: "s1", nacimiento: "2022-01-01" }));
    expect(motivoEnConflicto(efectiva, pequenio, anio)).toBe(
      "En conflicto: no cumple «16 años o más, y además 6 años o más»",
    );
  });
});

describe("jugadoresEnLista", () => {
  it("marca en conflicto solo a quienes no cumplen y arma el aviso", () => {
    const efectiva = condicionEfectiva(masculino16);
    const socios = [
      socio({ id: "ok", nombre: "Luis", apellido: "Gómez", nacimiento: "2000-01-01" }),
      socio({ id: "no", nombre: "Ana", apellido: "López", sexo: "F", nacimiento: "2000-01-01" }),
      socio({ id: "menor", nombre: "Pedro", apellido: "Ruiz", nacimiento: "2015-01-01" }),
    ];
    const lista = jugadoresEnLista(socios, efectiva, anio);
    expect(lista).toEqual([
      {
        socioId: "ok",
        nombre: "Luis Gómez",
        sexo: "M",
        edad: 26,
        enConflicto: false,
        motivoConflicto: null,
      },
      {
        socioId: "no",
        nombre: "Ana López",
        sexo: "F",
        edad: 26,
        enConflicto: true,
        motivoConflicto: "En conflicto: no cumple «masculino»",
      },
      {
        socioId: "menor",
        nombre: "Pedro Ruiz",
        sexo: "M",
        edad: 11,
        enConflicto: true,
        motivoConflicto: "En conflicto: no cumple «16 años o más»",
      },
    ]);
    expect(textoAvisoConflicto(lista.filter((j) => j.enConflicto).length)).toBe(
      "2 jugadores ya no cumplen la condición.",
    );
  });

  it("sin conflictos, el aviso es null y nadie queda marcado", () => {
    const efectiva = condicionEfectiva(masculino16);
    const lista = jugadoresEnLista(
      [socio({ id: "ok", nombre: "Luis", apellido: "Gómez" })],
      efectiva,
      anio,
    );
    expect(lista.every((j) => !j.enConflicto)).toBe(true);
    expect(textoAvisoConflicto(0)).toBeNull();
  });

  it("singulariza el aviso cuando hay un solo conflicto", () => {
    expect(textoAvisoConflicto(1)).toBe("1 jugador ya no cumple la condición.");
  });
});

describe("impactoAlQuitarDeporte", () => {
  const vinculos: VinculoJugador[] = [
    { socioId: "a", deporteId: "rugby" },
    { socioId: "b", deporteId: "rugby" },
    { socioId: "c", deporteId: "rugby" },
    { socioId: "a", deporteId: "hockey" },
    { socioId: "b", deporteId: "tenis" },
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
      "Se cortan los vínculos de 22 jugadores con este deporte. 3 dejan de ser jugadores porque no tienen otro deporte. Todos siguen siendo socios.",
    );
  });

  it("singulariza cuando un solo jugador pierde el vínculo y deja de serlo", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 1, dejanDeSerJugadores: 1 }),
    ).toBe(
      "Se corta el vínculo de 1 jugador con este deporte. Deja de ser jugador porque no tiene otro deporte. Sigue siendo socio.",
    );
  });

  it("si ninguno deja de ser jugador, igual dice ambos conteos", () => {
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 3, dejanDeSerJugadores: 0 }),
    ).toBe(
      "Se cortan los vínculos de 3 jugadores con este deporte. 0 dejan de ser jugadores porque no tienen otro deporte. Todos siguen siendo socios.",
    );
    expect(
      textoConfirmacionQuitarDeporte({ pierdenVinculo: 1, dejanDeSerJugadores: 0 }),
    ).toBe(
      "Se corta el vínculo de 1 jugador con este deporte. 0 dejan de ser jugadores porque no tienen otro deporte. Todos siguen siendo socios.",
    );
  });
});

describe("textoConfirmacionBorrarSocio", () => {
  it("es null si el socio no tiene vínculos con deportes", () => {
    expect(textoConfirmacionBorrarSocio([])).toBeNull();
  });

  it("menciona el deporte cuando tiene un solo vínculo", () => {
    expect(textoConfirmacionBorrarSocio(["Rugby"])).toBe(
      "También deja de contar en Rugby.",
    );
  });

  it("enumera los deportes cuando tiene varios vínculos", () => {
    expect(textoConfirmacionBorrarSocio(["Hockey", "Rugby", "Tenis"])).toBe(
      "También deja de contar en Hockey, Rugby y Tenis.",
    );
    expect(textoConfirmacionBorrarSocio(["Hockey", "Rugby"])).toBe(
      "También deja de contar en Hockey y Rugby.",
    );
  });
});

describe("cantidadJugadoresPorDeporte y nombresDeportesPorSocio", () => {
  const vinculos: VinculoJugador[] = [
    { socioId: "a", deporteId: "r" },
    { socioId: "b", deporteId: "r" },
    { socioId: "a", deporteId: "h" },
  ];
  const deportes = [
    { id: "r", nombre: "Rugby" },
    { id: "h", nombre: "Hockey" },
  ];

  it("cuenta jugadores por deporte", () => {
    expect(cantidadJugadoresPorDeporte(vinculos)).toEqual({ r: 2, h: 1 });
  });

  it("lista los nombres de deportes por socio, ordenados", () => {
    expect(nombresDeportesPorSocio(vinculos, deportes)).toEqual({
      a: ["Hockey", "Rugby"],
      b: ["Rugby"],
    });
  });
});
