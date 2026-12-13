import { describe, expect, it } from "vitest";
import type { JugadorEnPlantel } from "@/dominio/division-anio";
import { accionParaSumar, notaDeExclusion, textoConflictoEnPlantel } from "./division-anio";

const mateo: JugadorEnPlantel = {
  personaId: "s-mateo",
  nombre: "Mateo Ruiz",
  sexo: "M",
  edad: 16,
  enConflicto: true,
  motivo: "No cumple «hasta 12 años»",
};

describe("texto del conflicto en el plantel", () => {
  it("marca el motivo y deja elegir entre dejarlo, quitarlo o excluirlo", () => {
    expect(textoConflictoEnPlantel(mateo)).toBe(
      "En conflicto: No cumple «hasta 12 años». Podés dejarlo en el plantel, quitarlo o excluirlo.",
    );
  });

  it("quien cumple no lleva marca de conflicto", () => {
    expect(
      textoConflictoEnPlantel({ ...mateo, enConflicto: false, motivo: null, edad: 10 }),
    ).toBeNull();
  });
});

describe("sumar desde candidatos, cumplen o el buscador", () => {
  it("a un candidato se lo agrega", () => {
    expect(accionParaSumar({ motivoExclusion: null, arrastra: false })).toBe("Agregar");
  });

  it("a un excluido o a quien arrastra la exclusión se lo reincorpora", () => {
    expect(accionParaSumar({ motivoExclusion: "No quiere jugar este año", arrastra: false })).toBe(
      "Reincorporar",
    );
    expect(accionParaSumar({ motivoExclusion: null, arrastra: true })).toBe("Reincorporar");
  });

  it("el buscador muestra el motivo de este año o el arrastre del anterior", () => {
    expect(notaDeExclusion({ motivoExclusion: "No quiere jugar este año", arrastra: false })).toBe(
      "Excluido: No quiere jugar este año.",
    );
    expect(notaDeExclusion({ motivoExclusion: null, arrastra: true })).toBe(
      "Excluido el año anterior.",
    );
    expect(notaDeExclusion({ motivoExclusion: null, arrastra: false })).toBeNull();
  });
});
