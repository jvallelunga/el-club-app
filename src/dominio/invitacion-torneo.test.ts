import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  divisionAnioSirveParaTorneo,
  equipoJuega,
  jugadoresQueNoCumplen,
  puedeAceptarInvitacion,
  puedeCambiarNombreVisible,
  puedeRechazarInvitacion,
  puedeRetirarInvitacion,
  puedeSacarEquipo,
  validarNombreVisible,
} from "./invitacion-torneo";

const masculinoHasta17: Condicion = {
  conector: "Y",
  items: [
    { campo: "sexo", valor: "M" },
    { campo: "edad", hasta: 17 },
  ],
};

describe("nombre visible", () => {
  it("pide un nombre y no pasa de 80 caracteres", () => {
    expect(validarNombreVisible("  Los Cardos A  ")).toBeNull();
    expect(validarNombreVisible("   ")).toBe("El equipo necesita un nombre visible.");
    expect(validarNombreVisible("a".repeat(81))).toBe(
      "El nombre visible no puede pasar de 80 caracteres.",
    );
  });
});

describe("estados de la invitación", () => {
  it("solo la pendiente se acepta, se rechaza o se retira", () => {
    expect(puedeAceptarInvitacion("pendiente")).toBe(true);
    expect(puedeRechazarInvitacion("pendiente")).toBe(true);
    expect(puedeRetirarInvitacion("pendiente")).toBe(true);
    expect(puedeAceptarInvitacion("rechazada")).toBe(false);
    expect(puedeAceptarInvitacion("retirada")).toBe(false);
    expect(puedeRechazarInvitacion("aceptada")).toBe(false);
    expect(puedeRetirarInvitacion("aceptada")).toBe(false);
  });

  it("solo el equipo aceptado juega", () => {
    expect(equipoJuega("aceptada")).toBe(true);
    expect(equipoJuega("pendiente")).toBe(false);
    expect(equipoJuega("rechazada")).toBe(false);
    expect(equipoJuega("retirada")).toBe(false);
  });

  it("el club que aceptó y el creador cambian el nombre; el rechazo no se renombra", () => {
    expect(puedeCambiarNombreVisible("creador", "pendiente")).toBe(true);
    expect(puedeCambiarNombreVisible("creador", "aceptada")).toBe(true);
    expect(puedeCambiarNombreVisible("club", "aceptada")).toBe(true);
    expect(puedeCambiarNombreVisible("club", "pendiente")).toBe(false);
    expect(puedeCambiarNombreVisible("creador", "rechazada")).toBe(false);
    expect(puedeCambiarNombreVisible("club", "rechazada")).toBe(false);
  });

  it("el equipo aceptado se saca solo si todavía no tiene partidos", () => {
    expect(puedeSacarEquipo("aceptada", false)).toBe(true);
    expect(puedeSacarEquipo("aceptada", true)).toBe(false);
    expect(puedeSacarEquipo("pendiente", false)).toBe(false);
  });
});

describe("anotar una división-año", () => {
  it("tiene que ser del club invitado, del deporte y del año del torneo", () => {
    const torneo = { deporteId: "rugby", anio: 2026 };
    expect(
      divisionAnioSirveParaTorneo(
        { clubId: "cardos", deporteId: "rugby", anio: 2026 },
        torneo,
        "cardos",
      ),
    ).toBe(true);
    expect(
      divisionAnioSirveParaTorneo(
        { clubId: "otro", deporteId: "rugby", anio: 2026 },
        torneo,
        "cardos",
      ),
    ).toBe(false);
    expect(
      divisionAnioSirveParaTorneo(
        { clubId: "cardos", deporteId: "hockey", anio: 2026 },
        torneo,
        "cardos",
      ),
    ).toBe(false);
    expect(
      divisionAnioSirveParaTorneo(
        { clubId: "cardos", deporteId: "rugby", anio: 2025 },
        torneo,
        "cardos",
      ),
    ).toBe(false);
  });

  it("marca a quienes no cumplen y no bloquea la anotación aunque nadie cumpla", () => {
    const plantel = [
      {
        nombre: "Ana",
        apellido: "Pérez",
        sexo: "F" as const,
        fechaNacimiento: "2010-03-01",
      },
      {
        nombre: "Leo",
        apellido: "Díaz",
        sexo: "M" as const,
        fechaNacimiento: "2006-03-01",
      },
      {
        nombre: "Juan",
        apellido: "Ruiz",
        sexo: "M" as const,
        fechaNacimiento: "2010-03-01",
      },
    ];
    expect(jugadoresQueNoCumplen(plantel, masculinoHasta17, 2026)).toEqual([
      "Ana Pérez",
      "Leo Díaz",
    ]);
    expect(jugadoresQueNoCumplen(plantel, CONDICION_VACIA, 2026)).toEqual([]);
    expect(
      jugadoresQueNoCumplen(
        plantel.filter((jugador) => jugador.sexo === "F"),
        masculinoHasta17,
        2026,
      ),
    ).toEqual(["Ana Pérez"]);
  });
});
