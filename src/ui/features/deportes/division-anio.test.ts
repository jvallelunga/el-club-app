import { describe, expect, it } from "vitest";
import type { JugadorEnPlantel } from "@/dominio/division-anio";
import { textoConflictoEnPlantel } from "./division-anio";

const mateo: JugadorEnPlantel = {
  socioId: "s-mateo",
  nombre: "Mateo Ruiz",
  sexo: "M",
  edad: 16,
  enConflicto: true,
  motivo: "No cumple «hasta 12 años»",
};

describe("texto del conflicto en el plantel", () => {
  it("marca el motivo y deja elegir entre dejarlo o quitarlo", () => {
    expect(textoConflictoEnPlantel(mateo)).toBe(
      "En conflicto: No cumple «hasta 12 años». Podés dejarlo en el plantel o quitarlo.",
    );
  });

  it("quien cumple no lleva marca de conflicto", () => {
    expect(
      textoConflictoEnPlantel({ ...mateo, enConflicto: false, motivo: null, edad: 10 }),
    ).toBeNull();
  });
});
