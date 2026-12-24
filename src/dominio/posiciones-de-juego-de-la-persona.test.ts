import { describe, expect, it } from "vitest";
import {
  errorAlQuitarPosicionDeLaPersona,
  errorAlSumarPosicionDeLaPersona,
  pantallaPermiteEditarLista,
  puedeEditarListaDePosiciones,
} from "./posiciones-de-juego-de-la-persona";

describe("lista de posiciones de juego de la Persona", () => {
  it("no se carga si la Persona nunca estuvo en un plantel de ese deporte", () => {
    expect(
      errorAlSumarPosicionDeLaPersona({
        estuvoEnPlantel: false,
        deporteEditable: true,
        ofrecida: true,
        yaLaTiene: false,
        mismoDeporte: true,
      }),
    ).toBe("Solo se cargan posiciones de juego a quien alguna vez estuvo en un plantel de ese deporte.");
  });

  it("no suma una posición que se dejó de ofrecer", () => {
    expect(
      errorAlSumarPosicionDeLaPersona({
        estuvoEnPlantel: true,
        deporteEditable: true,
        ofrecida: false,
        yaLaTiene: false,
        mismoDeporte: true,
      }),
    ).toBe("Esa posición de juego ya no está en el catálogo.");
  });

  it("deja quitar una posición eliminada del catálogo", () => {
    expect(
      errorAlQuitarPosicionDeLaPersona({
        estuvoEnPlantel: true,
        deporteEditable: true,
        laTiene: true,
      }),
    ).toBeNull();
  });

  it("no edita si el deporte está archivado o borrado", () => {
    expect(
      errorAlSumarPosicionDeLaPersona({
        estuvoEnPlantel: true,
        deporteEditable: false,
        ofrecida: true,
        yaLaTiene: false,
        mismoDeporte: true,
      }),
    ).toBe("Este deporte está en solo lectura: la lista se ve y no se edita.");
  });
});

describe("quién edita la lista", () => {
  it("el Admin del club edita aunque este año no esté en un plantel", () => {
    expect(
      puedeEditarListaDePosiciones({
        deporteEditable: true,
        permisoClub: true,
        permisoEnDivisionDondeJuega: false,
        enPlantelDelAnioEnCurso: false,
      }),
    ).toBe(true);
  });

  it("el DT edita solo si la Persona juega en una división-año donde tiene el permiso", () => {
    expect(
      puedeEditarListaDePosiciones({
        deporteEditable: true,
        permisoClub: false,
        permisoEnDivisionDondeJuega: true,
        enPlantelDelAnioEnCurso: true,
      }),
    ).toBe(true);
    expect(
      puedeEditarListaDePosiciones({
        deporteEditable: true,
        permisoClub: false,
        permisoEnDivisionDondeJuega: false,
        enPlantelDelAnioEnCurso: true,
      }),
    ).toBe(false);
  });

  it("sin plantel vigente de ese deporte, el DT no edita", () => {
    expect(
      puedeEditarListaDePosiciones({
        deporteEditable: true,
        permisoClub: false,
        permisoEnDivisionDondeJuega: true,
        enPlantelDelAnioEnCurso: false,
      }),
    ).toBe(false);
  });

  it("en un año pasado la pantalla no edita la lista", () => {
    expect(pantallaPermiteEditarLista({ anio: 2025, anioEnCurso: 2026 })).toBe(false);
    expect(pantallaPermiteEditarLista({ anio: 2026, anioEnCurso: 2026 })).toBe(true);
    expect(pantallaPermiteEditarLista({ anio: 2027, anioEnCurso: 2026 })).toBe(true);
  });
});
