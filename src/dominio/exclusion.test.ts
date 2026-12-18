import { describe, expect, it } from "vitest";
import {
  aplicarExclusiones,
  errorAlExcluir,
  errorAlReincorporar,
  errorSiExcluidoAlAgregar,
  type SocioParaBuscar,
} from "./exclusion";
import type { VistaDivisionAnio } from "./division-anio";

const tomi = { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M" as const, edad: 10 };
const teo = { personaId: "s-teo", nombre: "Teo Gómez", sexo: "M" as const, edad: 11 };
const mateo = { personaId: "s-mateo", nombre: "Mateo Ruiz", sexo: "M" as const, edad: 16 };

function vistaBase(): VistaDivisionAnio {
  const paraAgregar: VistaDivisionAnio["paraAgregar"] = [
    { ...tomi, motivo: null },
    { ...teo, motivo: null },
    { ...mateo, motivo: "No cumple «hasta 12 años»" },
  ];
  return {
    anio: 2026,
    anios: [2026],
    soloLectura: false,
    plantel: [],
    candidatos: [tomi, teo],
    paraAgregar,
  };
}

describe("excluir del plantel", () => {
  const base = { anio: 2026, anioEnCurso: 2026, yaEnPlantel: true };

  it("pide un motivo y solo acepta a quien está en un año editable", () => {
    expect(errorAlExcluir({ ...base, motivo: "No quiere jugar este año" })).toBeNull();
  });

  it("recorta el motivo y rechaza uno vacío o demasiado largo", () => {
    expect(errorAlExcluir({ ...base, motivo: "  No quiere jugar este año  " })).toBeNull();
    expect(errorAlExcluir({ ...base, motivo: "   " })).toBe("Escribí el motivo de la exclusión.");
    expect(errorAlExcluir({ ...base, motivo: "a".repeat(201) })).toBe(
      "El motivo no puede pasar de 200 caracteres.",
    );
  });

  it("no excluye en un año pasado ni a quien no está en el plantel", () => {
    expect(
      errorAlExcluir({
        anio: 2025,
        anioEnCurso: 2026,
        yaEnPlantel: true,
        motivo: "No quiere jugar este año",
      }),
    ).toBe("Ese año es solo lectura.");
    expect(
      errorAlExcluir({ ...base, yaEnPlantel: false, motivo: "No quiere jugar este año" }),
    ).toBe("Solo se excluye a quien está en el plantel.");
  });
});

describe("lista de la división-año con exclusiones", () => {
  it("saca al excluido de los candidatos y lo muestra en excluidos, cumplen y el buscador", () => {
    const vista = aplicarExclusiones(vistaBase(), {
      exclusiones: [{ personaId: "s-tomi", motivo: "No quiere jugar este año" }],
      personaIdsArrastre: [],
    });

    expect(vista.candidatos).toEqual([teo]);
    expect(vista.cumplen).toEqual([tomi, teo]);
    expect(vista.excluidos).toEqual([
      { ...tomi, motivo: "No quiere jugar este año" },
    ]);
    expect(vista.paraAgregar.find((socio) => socio.personaId === "s-tomi")).toEqual({
      ...tomi,
      motivo: null,
      motivoExclusion: "No quiere jugar este año",
      arrastra: false,
    });
    expect(vista.paraAgregar.find((socio) => socio.personaId === "s-mateo")).toMatchObject({
      motivoExclusion: null,
      arrastra: false,
    });
  });

  it("quien no cumple sigue fuera de cumplen y, si está excluido, en la lista y el buscador", () => {
    const vista = aplicarExclusiones(vistaBase(), {
      exclusiones: [{ personaId: "s-mateo", motivo: "Se fue del club" }],
      personaIdsArrastre: [],
    });

    expect(vista.cumplen.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
    expect(vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
    expect(vista.excluidos).toEqual([{ ...mateo, motivo: "Se fue del club" }]);
    const enBuscador = vista.paraAgregar.find((socio) => socio.personaId === "s-mateo");
    expect(enBuscador?.motivoExclusion).toBe("Se fue del club");
    expect(enBuscador?.motivo).toBe("No cumple «hasta 12 años»");
  });

  it("el arrastre del año anterior no sugiere, y sí deja verlo en cumplen y el buscador", () => {
    const vista = aplicarExclusiones(vistaBase(), {
      exclusiones: [],
      personaIdsArrastre: ["s-teo"],
    });

    expect(vista.candidatos).toEqual([tomi]);
    expect(vista.cumplen).toEqual([tomi, teo]);
    expect(vista.excluidos).toEqual([]);
    expect(vista.paraAgregar.find((socio) => socio.personaId === "s-teo")).toMatchObject({
      motivoExclusion: null,
      arrastra: true,
    });
  });

  it("quitar no es excluir: sin exclusión sigue siendo candidato", () => {
    const vista = aplicarExclusiones(vistaBase(), {
      exclusiones: [],
      personaIdsArrastre: [],
    });

    expect(vista.candidatos).toEqual([tomi, teo]);
    expect(vista.excluidos).toEqual([]);
  });
});

describe("reincorporar", () => {
  it("acepta a un excluido de este año o a quien arrastra la exclusión, en un año editable", () => {
    expect(
      errorAlReincorporar({
        anio: 2026,
        anioEnCurso: 2026,
        excluido: true,
        arrastra: false,
        yaEnPlantel: false,
      }),
    ).toBeNull();
    expect(
      errorAlReincorporar({
        anio: 2027,
        anioEnCurso: 2026,
        excluido: false,
        arrastra: true,
        yaEnPlantel: false,
      }),
    ).toBeNull();
  });

  it("no reincorpora en un año pasado, ni a quien no está excluido, ni a quien ya volvió", () => {
    expect(
      errorAlReincorporar({
        anio: 2025,
        anioEnCurso: 2026,
        excluido: true,
        arrastra: false,
        yaEnPlantel: false,
      }),
    ).toBe("Ese año es solo lectura.");
    expect(
      errorAlReincorporar({
        anio: 2026,
        anioEnCurso: 2026,
        excluido: false,
        arrastra: false,
        yaEnPlantel: false,
      }),
    ).toBe("Esa persona no está excluida de esta división-año.");
    expect(
      errorAlReincorporar({
        anio: 2027,
        anioEnCurso: 2026,
        excluido: false,
        arrastra: true,
        yaEnPlantel: true,
      }),
    ).toBe("Esa persona ya está en el plantel de esta división-año.");
  });
});

describe("agregar a un excluido", () => {
  it("no lo anota de nuevo: hay que reincorporarlo", () => {
    expect(errorSiExcluidoAlAgregar(true)).toBe(
      "Esa persona está excluida. Reincorporalá para volver al plantel.",
    );
    expect(errorSiExcluidoAlAgregar(false)).toBeNull();
  });
});

describe("motivo de exclusión en el buscador", () => {
  it("guarda el motivo recortado junto al socio", () => {
    const vista = aplicarExclusiones(vistaBase(), {
      exclusiones: [{ personaId: "s-tomi", motivo: "No quiere jugar este año" }],
      personaIdsArrastre: ["s-tomi"],
    });
    const tomiEnBuscador = vista.paraAgregar.find(
      (socio): socio is SocioParaBuscar => socio.personaId === "s-tomi",
    );

    expect(tomiEnBuscador).toMatchObject({
      motivoExclusion: "No quiere jugar este año",
      arrastra: true,
    });
  });
});
