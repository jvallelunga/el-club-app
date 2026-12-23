import { describe, expect, it } from "vitest";
import {
  conteosFiltroLesion,
  conteosFiltroLista,
  etiquetasDeFila,
  opcionesFiltroLista,
  filtrarListaPersonas,
  vinculosDelAnioEnCurso,
  type PersonaEnLista,
} from "./lista-personas";

const juan: PersonaEnLista = {
  id: "p-juan",
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30123456",
  vinculos: [
    {
      id: "j-juan",
      tipo: "jugador",
      etiqueta: "Jugador · Rugby M18 2026",
      rol: "Jugador",
      deporteId: "dep-rugby",
      deporte: "Rugby",
      divisionId: "div-m18",
      division: "M18",
    },
  ],
};

const ana: PersonaEnLista = {
  id: "p-ana",
  nombre: "Ana",
  apellido: "Gómez",
  documento: "33456789",
  vinculos: [
    {
      id: "j-ana",
      tipo: "jugador",
      etiqueta: "Jugador · Hockey Sub-16 2026",
      rol: "Jugador",
      deporteId: "dep-hockey",
      deporte: "Hockey",
      divisionId: "div-sub16",
      division: "Sub-16",
    },
    {
      id: "s-ana",
      tipo: "staff",
      etiqueta: "Entrenador · Rugby M15 2026",
      rol: "Entrenador",
      deporteId: "dep-rugby",
      deporte: "Rugby",
      divisionId: "div-m15",
      division: "M15",
    },
  ],
};

const mario: PersonaEnLista = {
  id: "p-mario",
  nombre: "Mario",
  apellido: "López",
  documento: "28111222",
  vinculos: [
    {
      id: "c-mario",
      tipo: "rol_club",
      etiqueta: "Coordinador de inferiores 2026",
      rol: "Coordinador de inferiores",
      deporteId: null,
      deporte: null,
      divisionId: null,
      division: null,
    },
  ],
};

const lucia: PersonaEnLista = {
  id: "p-lucia",
  nombre: "Lucía",
  apellido: "Díaz",
  documento: "40555666",
  vinculos: [],
};

const padron = [juan, ana, mario, lucia];

const HOY = "2026-12-18";

describe("vinculosDelAnioEnCurso", () => {
  it("muestra a un jugador de una división-año del año en curso", () => {
    const vinculos = vinculosDelAnioEnCurso({
      personaId: "p-juan",
      anio: 2026,
      hoy: HOY,
      planteles: [
        {
          personaId: "p-juan",
          divisionAnioId: "da-rugby-m18-2026",
          anio: 2026,
          deporteId: "dep-rugby",
          deporte: "Rugby",
          divisionId: "div-m18",
          division: "M18",
        },
      ],
      asignaciones: [],
    });

    expect(vinculos.map((v) => v.etiqueta)).toEqual(["Jugador · Rugby M18 2026"]);
  });

  it("muestra staff de una división-año del año en curso", () => {
    const vinculos = vinculosDelAnioEnCurso({
      personaId: "p-ana",
      anio: 2026,
      hoy: HOY,
      planteles: [],
      asignaciones: [
        {
          id: "as-manager",
          personaId: "p-ana",
          nombreRol: "Manager",
          alcance: "division_anio",
          divisionAnioId: "da-rugby-m17-2026",
          anio: 2026,
          deporteId: "dep-rugby",
          deporte: "Rugby",
          divisionId: "div-m17",
          division: "M17",
          alta: "2026-03-01",
          baja: null,
        },
      ],
    });

    expect(vinculos.map((v) => v.etiqueta)).toEqual(["Manager · Rugby M17 2026"]);
  });

  it("muestra un rol transversal vigente del club", () => {
    const vinculos = vinculosDelAnioEnCurso({
      personaId: "p-mario",
      anio: 2026,
      hoy: HOY,
      planteles: [],
      asignaciones: [
        {
          id: "as-coord",
          personaId: "p-mario",
          nombreRol: "Coordinador de inferiores",
          alcance: "club",
          divisionAnioId: null,
          anio: null,
          deporteId: null,
          deporte: null,
          divisionId: null,
          division: null,
          alta: "2025-02-01",
          baja: null,
        },
      ],
    });

    expect(vinculos.map((v) => v.etiqueta)).toEqual([
      "Coordinador de inferiores 2026",
    ]);
  });

  it("junta todos los vínculos vigentes del año, uno al lado del otro", () => {
    const vinculos = vinculosDelAnioEnCurso({
      personaId: "p-ana",
      anio: 2026,
      hoy: HOY,
      planteles: [
        {
          personaId: "p-ana",
          divisionAnioId: "da-hockey-sub16-2026",
          anio: 2026,
          deporteId: "dep-hockey",
          deporte: "Hockey",
          divisionId: "div-sub16",
          division: "Sub-16",
        },
        {
          personaId: "p-ana",
          divisionAnioId: "da-hockey-sub16-2025",
          anio: 2025,
          deporteId: "dep-hockey",
          deporte: "Hockey",
          divisionId: "div-sub16",
          division: "Sub-16",
        },
      ],
      asignaciones: [
        {
          id: "as-entrenador",
          personaId: "p-ana",
          nombreRol: "Entrenador",
          alcance: "division_anio",
          divisionAnioId: "da-rugby-m15-2026",
          anio: 2026,
          deporteId: "dep-rugby",
          deporte: "Rugby",
          divisionId: "div-m15",
          division: "M15",
          alta: "2026-02-01",
          baja: null,
        },
        {
          id: "as-viejo",
          personaId: "p-ana",
          nombreRol: "Manager",
          alcance: "division_anio",
          divisionAnioId: "da-rugby-m15-2026",
          anio: 2026,
          deporteId: "dep-rugby",
          deporte: "Rugby",
          divisionId: "div-m15",
          division: "M15",
          alta: "2026-01-01",
          baja: "2026-06-01",
        },
      ],
    });

    expect(vinculos.map((v) => v.etiqueta)).toEqual([
      "Jugador · Hockey Sub-16 2026",
      "Entrenador · Rugby M15 2026",
    ]);
  });
});

describe("etiquetasDeFila", () => {
  it("muestra «Sin vínculo en <año>» cuando no hay vínculos vigentes", () => {
    expect(etiquetasDeFila([], 2026)).toEqual(["Sin vínculo en 2026"]);
  });

  it("deja las etiquetas de todos los vínculos cuando hay alguno", () => {
    expect(
      etiquetasDeFila(
        [
          {
            id: "j1",
            tipo: "jugador",
            etiqueta: "Jugador · Rugby M18 2026",
            rol: "Jugador",
            deporteId: "dep-rugby",
            deporte: "Rugby",
            divisionId: "div-m18",
            division: "M18",
          },
          {
            id: "s1",
            tipo: "staff",
            etiqueta: "Manager · Rugby M17 2026",
            rol: "Manager",
            deporteId: "dep-rugby",
            deporte: "Rugby",
            divisionId: "div-m17",
            division: "M17",
          },
        ],
        2026,
      ),
    ).toEqual(["Jugador · Rugby M18 2026", "Manager · Rugby M17 2026"]);
  });
});

describe("filtrarListaPersonas", () => {
  it("encuentra por nombre, apellido o documento", () => {
    expect(
      filtrarListaPersonas(padron, { busqueda: "juan" }).map((p) => p.id),
    ).toEqual(["p-juan"]);
    expect(
      filtrarListaPersonas(padron, { busqueda: "gómez" }).map((p) => p.id),
    ).toEqual(["p-ana"]);
    expect(
      filtrarListaPersonas(padron, { busqueda: "40555" }).map((p) => p.id),
    ).toEqual(["p-lucia"]);
  });

  it("filtra por deporte, división, rol y con o sin vínculo", () => {
    expect(
      filtrarListaPersonas(padron, { deporteId: "dep-rugby" }).map((p) => p.id),
    ).toEqual(["p-juan", "p-ana"]);
    expect(
      filtrarListaPersonas(padron, { divisionId: "div-m15" }).map((p) => p.id),
    ).toEqual(["p-ana"]);
    expect(
      filtrarListaPersonas(padron, { rol: "Entrenador" }).map((p) => p.id),
    ).toEqual(["p-ana"]);
    expect(
      filtrarListaPersonas(padron, { vinculo: "sin" }).map((p) => p.id),
    ).toEqual(["p-lucia"]);
    expect(
      filtrarListaPersonas(padron, { vinculo: "con" }).map((p) => p.id),
    ).toEqual(["p-juan", "p-ana", "p-mario"]);
  });

  it("el filtro por rol encuentra a la persona por cualquiera de sus vínculos", () => {
    expect(
      filtrarListaPersonas(padron, { rol: "Jugador" }).map((p) => p.id),
    ).toEqual(["p-juan", "p-ana"]);
    expect(
      filtrarListaPersonas(padron, { rol: "Coordinador de inferiores" }).map(
        (p) => p.id,
      ),
    ).toEqual(["p-mario"]);
  });

  it("combina el buscador con los filtros", () => {
    expect(
      filtrarListaPersonas(padron, {
        busqueda: "ana",
        deporteId: "dep-rugby",
        rol: "Entrenador",
        vinculo: "con",
      }).map((p) => p.id),
    ).toEqual(["p-ana"]);
    expect(
      filtrarListaPersonas(padron, {
        busqueda: "juan",
        deporteId: "dep-hockey",
      }).map((p) => p.id),
    ).toEqual([]);
  });
});

describe("conteosFiltroLista", () => {
  it("cuenta personas con y sin vínculo según el padrón filtrado", () => {
    expect(conteosFiltroLista(padron, {})).toEqual({
      todas: 4,
      conVinculo: 3,
      sinVinculo: 1,
    });
    expect(conteosFiltroLista(padron, { busqueda: "ana" })).toEqual({
      todas: 1,
      conVinculo: 1,
      sinVinculo: 0,
    });
    expect(conteosFiltroLista(padron, { deporteId: "dep-rugby" })).toEqual({
      todas: 2,
      conVinculo: 2,
      sinVinculo: 0,
    });
  });
});

describe("opcionesFiltroLista", () => {
  it("arma las opciones de deporte, división y rol con conteos que coinciden con los datos", () => {
    const opciones = opcionesFiltroLista(padron, {});
    expect(opciones.deportes).toEqual([
      { id: "dep-hockey", nombre: "Hockey", cantidad: 1 },
      { id: "dep-rugby", nombre: "Rugby", cantidad: 2 },
    ]);
    expect(opciones.divisiones).toEqual([
      { id: "div-sub16", nombre: "Hockey Sub-16", deporteId: "dep-hockey", cantidad: 1 },
      { id: "div-m15", nombre: "Rugby M15", deporteId: "dep-rugby", cantidad: 1 },
      { id: "div-m18", nombre: "Rugby M18", deporteId: "dep-rugby", cantidad: 1 },
    ]);
    expect(opciones.roles).toEqual([
      { nombre: "Coordinador de inferiores", cantidad: 1 },
      { nombre: "Entrenador", cantidad: 1 },
      { nombre: "Jugador", cantidad: 2 },
    ]);
  });

  it("con Rugby elegido, el conteo de Jugador es el de quienes quedarían con Rugby y Jugador, no el del club", () => {
    const opciones = opcionesFiltroLista(padron, { deporteId: "dep-rugby" });
    expect(opciones.roles.find((r) => r.nombre === "Jugador")).toEqual({
      nombre: "Jugador",
      cantidad: 2,
    });
    expect(opciones.deportes).toEqual([
      { id: "dep-hockey", nombre: "Hockey", cantidad: 1 },
      { id: "dep-rugby", nombre: "Rugby", cantidad: 2 },
    ]);
  });

  it("con Hockey elegido, el conteo de Jugador deja afuera al jugador que solo es de rugby", () => {
    const opciones = opcionesFiltroLista(padron, { deporteId: "dep-hockey" });
    expect(opciones.roles.find((r) => r.nombre === "Jugador")).toEqual({
      nombre: "Jugador",
      cantidad: 1,
    });
    expect(
      filtrarListaPersonas(padron, { deporteId: "dep-hockey" }).map((p) => p.id),
    ).toEqual(["p-ana"]);
  });

  it("combina deporte y división al contar cada rol", () => {
    const opciones = opcionesFiltroLista(padron, {
      deporteId: "dep-rugby",
      divisionId: "div-m18",
    });
    expect(opciones.roles).toEqual([{ nombre: "Jugador", cantidad: 1 }]);
    expect(opciones.divisiones).toEqual([
      { id: "div-sub16", nombre: "Hockey Sub-16", deporteId: "dep-hockey", cantidad: 1 },
      { id: "div-m15", nombre: "Rugby M15", deporteId: "dep-rugby", cantidad: 1 },
      { id: "div-m18", nombre: "Rugby M18", deporteId: "dep-rugby", cantidad: 1 },
    ]);
    expect(opciones.deportes).toEqual([
      { id: "dep-hockey", nombre: "Hockey", cantidad: 1 },
      { id: "dep-rugby", nombre: "Rugby", cantidad: 2 },
    ]);
  });
});

describe("filtro de lesión", () => {
  const conLesiones: PersonaEnLista[] = [
    { ...juan, lesion: "reposo_total" },
    { ...ana, lesion: "diferenciado" },
    mario,
  ];
  const ids = (filtro: Parameters<typeof filtrarListaPersonas>[1]) =>
    filtrarListaPersonas(conLesiones, filtro).map((p) => p.id);

  it("separa lesión activa, reposo total y diferenciado", () => {
    expect(ids({ lesion: "activas" })).toEqual(["p-juan", "p-ana"]);
    expect(ids({ lesion: "reposo_total" })).toEqual(["p-juan"]);
    expect(ids({ lesion: "diferenciado" })).toEqual(["p-ana"]);
    expect(ids({ lesion: null })).toHaveLength(3);
  });

  it("se combina con deporte, división, rol y vínculo", () => {
    expect(ids({ lesion: "activas", deporteId: "dep-hockey" })).toEqual(["p-ana"]);
    expect(ids({ lesion: "activas", divisionId: "div-m18" })).toEqual(["p-juan"]);
    expect(ids({ lesion: "activas", rol: "Entrenador" })).toEqual(["p-ana"]);
    expect(ids({ lesion: "activas", vinculo: "sin" })).toEqual([]);
  });

  it("cuenta cada opción según los otros filtros", () => {
    expect(conteosFiltroLesion(conLesiones, { lesion: "reposo_total" })).toEqual({
      todas: 3,
      activas: 2,
      reposo_total: 1,
      diferenciado: 1,
    });
    expect(conteosFiltroLesion(conLesiones, { deporteId: "dep-hockey" })).toEqual({
      todas: 1,
      activas: 1,
      reposo_total: 0,
      diferenciado: 1,
    });
  });

  it("la división elegida sigue entre las opciones aunque no tenga lesionados", () => {
    const opciones = opcionesFiltroLista([juan, { ...ana, lesion: "diferenciado" }], {
      divisionId: "div-m18",
      lesion: "activas",
    });
    expect(opciones.divisiones.find((d) => d.id === "div-m18")).toEqual({
      id: "div-m18",
      nombre: "Rugby M18",
      deporteId: "dep-rugby",
      cantidad: 0,
    });
  });
});
