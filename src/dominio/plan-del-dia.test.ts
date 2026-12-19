import { describe, expect, it } from "vitest";
import {
  INTENSIDADES_PLAN,
  resolverVinculosDelPlan,
  validarCuerpoPlan,
  validarFechaPlan,
  type FilaPlanInput,
} from "./plan-del-dia";

const fila = (parcial: Partial<FilaPlanInput> = {}): FilaPlanInput => ({
  bloque: "JUEGO",
  minutos: 15,
  intensidad: "MEDIA",
  objetivo: "Ocupar el espacio",
  actividad: "Juego reducido 7 vs 7",
  puntos: "Hablar poco, mirar al compañero",
  contenidoId: null,
  ...parcial,
});

describe("validarCuerpoPlan", () => {
  it("acepta objetivos del día y filas con bloque, minutos, intensidad, objetivo, actividad y puntos", () => {
    const resultado = validarCuerpoPlan({
      objetivos: ["Salir jugando", "Defender el breakdown"],
      filas: [
        fila({ bloque: "HÁBITOS", minutos: 10, intensidad: "MEDIA" }),
        fila({
          bloque: "JUEGO",
          minutos: 20,
          intensidad: "ALTA",
          contenidoId: "cont-1",
        }),
        fila({
          bloque: "FOWARD",
          minutos: 12,
          intensidad: "POR DIVISIÓN",
          contenidoId: null,
        }),
      ],
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.objetivos).toEqual(["Salir jugando", "Defender el breakdown"]);
    expect(resultado.datos.filas).toHaveLength(3);
    expect(resultado.datos.filas[1]?.contenidoId).toBe("cont-1");
    expect(resultado.datos.filas[2]?.contenidoId).toBeNull();
    expect(resultado.datos.filas[0]).toEqual({
      bloque: "HÁBITOS",
      minutos: 10,
      intensidad: "MEDIA",
      objetivo: "Ocupar el espacio",
      actividad: "Juego reducido 7 vs 7",
      puntos: "Hablar poco, mirar al compañero",
      contenidoId: null,
    });
  });

  it("pide al menos un objetivo del día", () => {
    const resultado = validarCuerpoPlan({ objetivos: ["  "], filas: [fila()] });
    expect(resultado).toEqual({
      ok: false,
      error: "El plan necesita al menos un objetivo del día.",
    });
  });

  it("pide al menos una fila del plan", () => {
    const resultado = validarCuerpoPlan({
      objetivos: ["Salir jugando"],
      filas: [],
    });
    expect(resultado).toEqual({
      ok: false,
      error: "El plan necesita al menos una actividad.",
    });
  });

  it("solo admite las intensidades de la planilla", () => {
    expect(INTENSIDADES_PLAN).toEqual(["MEDIA", "ALTA", "POR DIVISIÓN"]);
    const resultado = validarCuerpoPlan({
      objetivos: ["Salir jugando"],
      filas: [fila({ intensidad: "BAJA" })],
    });
    expect(resultado).toEqual({
      ok: false,
      error: "La intensidad tiene que ser MEDIA, ALTA o POR DIVISIÓN.",
    });
  });

  it("exige minutos enteros mayores a cero", () => {
    expect(
      validarCuerpoPlan({ objetivos: ["Salir jugando"], filas: [fila({ minutos: 0 })] }),
    ).toEqual({ ok: false, error: "Los minutos de cada actividad tienen que ser un entero mayor a cero." });
    expect(
      validarCuerpoPlan({ objetivos: ["Salir jugando"], filas: [fila({ minutos: 1.5 })] }),
    ).toEqual({ ok: false, error: "Los minutos de cada actividad tienen que ser un entero mayor a cero." });
  });

  it("exige bloque, objetivo, actividad y puntos de cada fila", () => {
    expect(
      validarCuerpoPlan({ objetivos: ["Salir jugando"], filas: [fila({ bloque: " " })] }),
    ).toEqual({ ok: false, error: "Cada actividad necesita un bloque." });
    expect(
      validarCuerpoPlan({ objetivos: ["Salir jugando"], filas: [fila({ actividad: "" })] }),
    ).toEqual({ ok: false, error: "Cada fila necesita una actividad." });
  });

  it("no incluye tiempo acumulado en el cuerpo validado", () => {
    const resultado = validarCuerpoPlan({
      objetivos: ["Salir jugando"],
      filas: [fila()],
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.filas[0]).not.toHaveProperty("tiempoAcumulado");
    expect(JSON.stringify(resultado.datos)).not.toMatch(/acumulad/i);
  });
});

describe("validarFechaPlan", () => {
  it("acepta una fecha civil y rechaza una inválida", () => {
    expect(validarFechaPlan("2026-12-21")).toEqual({ ok: true, fecha: "2026-12-21" });
    expect(validarFechaPlan("21/12/2026")).toEqual({
      ok: false,
      error: "La fecha no es válida.",
    });
    expect(validarFechaPlan("2026-02-31")).toEqual({
      ok: false,
      error: "La fecha no es válida.",
    });
  });
});

describe("resolverVinculosDelPlan", () => {
  const m17 = "da-m17";
  const m19 = "da-m19";

  it("vincula la única sesión de cada división-año en esa fecha", () => {
    const resultado = resolverVinculosDelPlan({
      fecha: "2026-12-21",
      divisiones: [
        { divisionAnioId: m17, sesiones: [{ id: "s17", fecha: "2026-12-21" }] },
        { divisionAnioId: m19, sesiones: [{ id: "s19", fecha: "2026-12-21" }] },
      ],
      sesionesElegidas: {},
    });
    expect(resultado).toEqual({
      ok: true,
      vinculos: [
        { divisionAnioId: m17, sesionId: "s17" },
        { divisionAnioId: m19, sesionId: "s19" },
      ],
    });
  });

  it("no guarda si alguna división no tiene sesión en esa fecha", () => {
    const resultado = resolverVinculosDelPlan({
      fecha: "2026-12-21",
      divisiones: [
        { divisionAnioId: m17, sesiones: [{ id: "s17", fecha: "2026-12-21" }] },
        { divisionAnioId: m19, sesiones: [] },
      ],
      sesionesElegidas: {},
    });
    expect(resultado).toEqual({
      ok: false,
      error: "Cada división del plan necesita una sesión en esa fecha.",
    });
  });

  it("si una división tiene más de una sesión, hay que nombrar cuál", () => {
    const sinElegir = resolverVinculosDelPlan({
      fecha: "2026-12-21",
      divisiones: [
        {
          divisionAnioId: m17,
          sesiones: [
            { id: "s17a", fecha: "2026-12-21" },
            { id: "s17b", fecha: "2026-12-21" },
          ],
        },
      ],
      sesionesElegidas: {},
    });
    expect(sinElegir).toEqual({
      ok: false,
      error: "Hay más de una sesión en esa fecha: elegí a cuál se vincula el plan.",
    });

    const elegida = resolverVinculosDelPlan({
      fecha: "2026-12-21",
      divisiones: [
        {
          divisionAnioId: m17,
          sesiones: [
            { id: "s17a", fecha: "2026-12-21" },
            { id: "s17b", fecha: "2026-12-21" },
          ],
        },
      ],
      sesionesElegidas: { [m17]: "s17b" },
    });
    expect(elegida).toEqual({
      ok: true,
      vinculos: [{ divisionAnioId: m17, sesionId: "s17b" }],
    });
  });

  it("pide al menos una división", () => {
    expect(
      resolverVinculosDelPlan({
        fecha: "2026-12-21",
        divisiones: [],
        sesionesElegidas: {},
      }),
    ).toEqual({ ok: false, error: "El plan necesita al menos una división." });
  });
});
