import { describe, expect, it } from "vitest";
import { MENSAJE_ASIGNACION_REPETIDA } from "./staff";
import {
  MENSAJE_STAFF_SOLO_LECTURA,
  accionesStaffDelAnio,
  asignarPuestoEnElAnio,
  quitarPuestoEnElAnio,
  traerStaffDelAnioAnterior,
  type AsignacionStaffAnio,
} from "./staff-anio";

const ana: AsignacionStaffAnio = {
  puesto: "entrenador",
  socioId: "socio-ana",
  staffPersonaId: null,
};

describe("traer staff del año anterior", () => {
  it("copia los puestos del año anterior y no marca en conflicto", () => {
    expect(
      traerStaffDelAnioAnterior({
        anio: 2026,
        anioEnCurso: 2026,
        anterior: [ana],
        actual: [],
      }),
    ).toEqual({
      ok: true,
      copiados: [ana],
    });
  });

  it("no trae a quien ya tiene ese puesto en el año, y deja el resto", () => {
    const juan: AsignacionStaffAnio = {
      puesto: "manager",
      socioId: null,
      staffPersonaId: "ficha-juan",
    };
    expect(
      traerStaffDelAnioAnterior({
        anio: 2027,
        anioEnCurso: 2026,
        anterior: [ana, juan],
        actual: [ana],
      }),
    ).toEqual({ ok: true, copiados: [juan] });
  });

  it("un año pasado no se puede traer", () => {
    expect(
      traerStaffDelAnioAnterior({
        anio: 2025,
        anioEnCurso: 2026,
        anterior: [ana],
        actual: [],
      }),
    ).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
  });

  it("copia a alguien chico o de cualquier sexo sin marcarlo en conflicto", () => {
    const nino: AsignacionStaffAnio = {
      puesto: "preparador_fisico",
      socioId: "socio-5-anios",
      staffPersonaId: null,
    };
    const resultado = traerStaffDelAnioAnterior({
      anio: 2026,
      anioEnCurso: 2026,
      anterior: [nino],
      actual: [],
    });
    expect(resultado).toEqual({ ok: true, copiados: [nino] });
    expect(resultado).not.toHaveProperty("enConflicto");
  });

  it("si el año anterior no tiene staff, no inventa puestos", () => {
    expect(
      traerStaffDelAnioAnterior({
        anio: 2026,
        anioEnCurso: 2026,
        anterior: [],
        actual: [],
      }),
    ).toEqual({
      ok: false,
      error: "El año anterior no tiene staff para traer.",
    });
  });
});

describe("asignar y quitar un puesto en el año", () => {
  it("asigna en el año en curso y en uno futuro", () => {
    const persona = { tipo: "socio" as const, socioId: "socio-ana" };
    expect(
      asignarPuestoEnElAnio({
        anio: 2026,
        anioEnCurso: 2026,
        puesto: "entrenador",
        persona,
        asignaciones: [],
      }),
    ).toEqual({ ok: true, puesto: "entrenador", persona });
    expect(
      asignarPuestoEnElAnio({
        anio: 2027,
        anioEnCurso: 2026,
        puesto: "manager",
        persona: { tipo: "staff_persona", staffPersonaId: "ficha-1" },
        asignaciones: [],
      }).ok,
    ).toBe(true);
  });

  it("no repite la misma persona con el mismo puesto en ese año", () => {
    expect(
      asignarPuestoEnElAnio({
        anio: 2026,
        anioEnCurso: 2026,
        puesto: "entrenador",
        persona: { tipo: "socio", socioId: "socio-ana" },
        asignaciones: [ana],
      }),
    ).toEqual({ ok: false, error: MENSAJE_ASIGNACION_REPETIDA });
  });

  it("un año pasado no admite alta ni baja", () => {
    expect(
      asignarPuestoEnElAnio({
        anio: 2025,
        anioEnCurso: 2026,
        puesto: "entrenador",
        persona: { tipo: "socio", socioId: "socio-ana" },
        asignaciones: [],
      }),
    ).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
    expect(
      quitarPuestoEnElAnio({
        anio: 2025,
        anioEnCurso: 2026,
        asignacionId: "asig-1",
        idsEnElAnio: ["asig-1"],
      }),
    ).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
  });

  it("quita un puesto que está en el año y no uno de otro año", () => {
    expect(
      quitarPuestoEnElAnio({
        anio: 2026,
        anioEnCurso: 2026,
        asignacionId: "asig-1",
        idsEnElAnio: ["asig-1"],
      }),
    ).toEqual({ ok: true });
    expect(
      quitarPuestoEnElAnio({
        anio: 2026,
        anioEnCurso: 2026,
        asignacionId: "asig-de-otro-año",
        idsEnElAnio: ["asig-1"],
      }),
    ).toEqual({ ok: false, error: "Esa asignación ya no está en este año." });
  });
});

describe("acciones del staff en la pantalla", () => {
  it("un año pasado se ve y no se edita", () => {
    expect(accionesStaffDelAnio(2025, 2026)).toEqual({
      soloLectura: true,
      puedeAsignar: false,
      puedeQuitar: false,
      puedeTraer: false,
    });
  });

  it("el año en curso y uno futuro se pueden asignar, quitar y traer", () => {
    expect(accionesStaffDelAnio(2026, 2026)).toEqual({
      soloLectura: false,
      puedeAsignar: true,
      puedeQuitar: true,
      puedeTraer: true,
    });
    expect(accionesStaffDelAnio(2028, 2026).puedeTraer).toBe(true);
  });
});
