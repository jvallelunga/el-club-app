import { describe, expect, it } from "vitest";
import {
  alcanzaLesionesDe,
  duracionEnDias,
  estadosDeLesion,
  fechaHoraCorta,
  separarLesionesDeLaFicha,
  type LesionAbierta,
} from "./lesionados";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "./permisos-efectivos";

const HOY = "2026-12-13";

const lesion = (parcial: Partial<LesionAbierta>): LesionAbierta => ({
  personaId: "p1",
  estado: "reposo_total",
  fechaInicio: "2026-12-02",
  fechaAltaReal: null,
  ...parcial,
});

describe("estadosDeLesion", () => {
  it("con varias lesiones queda el estado más restrictivo, en cualquier orden", () => {
    const reposo = lesion({});
    const diferenciado = lesion({ estado: "diferenciado" });
    expect(estadosDeLesion([diferenciado, reposo], HOY)).toEqual({ p1: "reposo_total" });
    expect(estadosDeLesion([reposo, diferenciado], HOY)).toEqual({ p1: "reposo_total" });
  });

  it("ignora las lesiones con alta y las que todavía no empezaron", () => {
    expect(
      estadosDeLesion(
        [
          lesion({ estado: "alta", fechaAltaReal: "2026-12-05" }),
          lesion({ personaId: "p2", fechaInicio: "2026-12-20" }),
        ],
        HOY,
      ),
    ).toEqual({});
  });
});

describe("alcanzaLesionesDe", () => {
  const con = (parcial: Partial<RolActivoParaPermisos>) =>
    resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "club",
          permisos: ["lesiones.ver"],
          divisionAnioId: null,
          alta: "2026-01-01",
          baja: null,
          ...parcial,
        },
      ],
    });

  it("con alcance de club llega a todos, también a quien no está en un plantel", () => {
    expect(alcanzaLesionesDe(con({}), [])).toBe(true);
  });

  it("con alcance de división-año llega solo a su plantel", () => {
    const efectivos = con({ alcance: "division_anio", divisionAnioId: "da-m18" });
    expect(alcanzaLesionesDe(efectivos, ["da-m17", "da-m18"])).toBe(true);
    expect(alcanzaLesionesDe(efectivos, ["da-m17"])).toBe(false);
    expect(alcanzaLesionesDe(efectivos, [])).toBe(false);
  });

  it("sin lesiones.ver no llega a nadie", () => {
    expect(alcanzaLesionesDe(con({ permisos: ["personas.ver"] }), ["da-m18"])).toBe(false);
  });
});

describe("ficha de la Persona", () => {
  const base = {
    clubId: "c",
    personaId: "p1",
    estado: "reposo_total" as const,
    zonaCuerpo: "rodilla" as const,
    descripcion: "x",
    lateralidad: null,
    origen: null,
    severidad: null,
    fechaEstimadaAlta: null,
    notas: null,
  };
  it("separa activas (más restrictiva primero) y cerradas (alta más reciente primero)", () => {
    const r = separarLesionesDeLaFicha([
      { ...base, id: "a", estado: "diferenciado", fechaInicio: "2026-11-20", fechaAltaReal: null },
      { ...base, id: "b", estado: "reposo_total", fechaInicio: "2026-12-02", fechaAltaReal: null },
      { ...base, id: "c", estado: "alta", fechaInicio: "2026-05-01", fechaAltaReal: "2026-05-28" },
      { ...base, id: "d", estado: "alta", fechaInicio: "2026-03-10", fechaAltaReal: "2026-03-17" },
    ]);
    expect(r.activas.map((l) => l.id)).toEqual(["b", "a"]);
    expect(r.cerradas.map((l) => l.id)).toEqual(["c", "d"]);
  });

  it("calcula la duración en días entre inicio y alta", () => {
    expect(duracionEnDias("2026-05-01", "2026-05-28")).toBe(27);
    expect(duracionEnDias("2026-03-10", "2026-03-17")).toBe(7);
    expect(duracionEnDias("2026-03-10", "2026-03-10")).toBe(0);
  });
});

describe("fechaHoraCorta", () => {
  it("muestra dd/mm hh:mm en hora de Argentina", () => {
    expect(fechaHoraCorta("2026-12-02T22:10:00Z")).toBe("02/12 19:10");
  });
});
