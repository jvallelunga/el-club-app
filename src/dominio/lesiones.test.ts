import { describe, expect, it } from "vitest";
import {
  ESTADOS_LESION,
  ZONAS_CUERPO,
  estadoOperativoPorFecha,
  type CambioDeEstado,
  lesionCubreLaFecha,
  registrarEvolucion,
  validarAltaLesion,
  type Lesion,
} from "./lesiones";

const base = {
  fechaInicio: "2026-11-01",
  estado: "reposo_total",
  zonaCuerpo: "rodilla",
  descripcion: "Esguince de ligamento",
};

function lesion(parcial: Partial<Lesion> & { evolucion?: CambioDeEstado[] } = {}): Lesion & { evolucion?: CambioDeEstado[] } {
  return {
    id: "l1",
    clubId: "c1",
    personaId: "p1",
    fechaInicio: "2026-11-01",
    estado: "reposo_total",
    zonaCuerpo: "rodilla",
    descripcion: "Esguince",
    lateralidad: null,
    origen: null,
    severidad: null,
    fechaEstimadaAlta: null,
    fechaAltaReal: null,
    notas: null,
    ...parcial,
  };
}

describe("validarAltaLesion", () => {
  it("acepta los obligatorios y deja los opcionales en null", () => {
    const r = validarAltaLesion(base);
    expect(r).toEqual({
      ok: true,
      valor: {
        fechaInicio: "2026-11-01",
        estado: "reposo_total",
        zonaCuerpo: "rodilla",
        descripcion: "Esguince de ligamento",
        lateralidad: null,
        origen: null,
        severidad: null,
        fechaEstimadaAlta: null,
        notas: null,
      },
    });
  });

  it("acepta diferenciado como estado inicial y rechaza alta", () => {
    expect(validarAltaLesion({ ...base, estado: "diferenciado" }).ok).toBe(true);
    const r = validarAltaLesion({ ...base, estado: "alta" });
    expect(r.ok).toBe(false);
    expect(validarAltaLesion({ ...base, estado: "otro" }).ok).toBe(false);
  });

  it("exige fecha de inicio, zona del catálogo y descripción", () => {
    expect(validarAltaLesion({ ...base, fechaInicio: "" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, fechaInicio: "2026-02-31" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, zonaCuerpo: "pelo" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, descripcion: "  " }).ok).toBe(false);
  });

  it("valida los catálogos opcionales y la fecha estimada", () => {
    expect(validarAltaLesion({ ...base, lateralidad: "arriba" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, origen: "casa" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, severidad: "mortal" }).ok).toBe(false);
    expect(validarAltaLesion({ ...base, fechaEstimadaAlta: "2026-10-01" }).ok).toBe(false);
    const r = validarAltaLesion({
      ...base,
      lateralidad: "izquierda",
      origen: "partido",
      severidad: "grave",
      fechaEstimadaAlta: "2026-12-01",
      notas: " ojo ",
    });
    expect(r.ok && r.valor.notas).toBe("ojo");
    expect(r.ok && r.valor.severidad).toBe("grave");
  });

  it("expone los catálogos acordados", () => {
    expect(ESTADOS_LESION).toEqual(["reposo_total", "diferenciado", "alta"]);
    expect(ZONAS_CUERPO).toHaveLength(11);
    expect(ZONAS_CUERPO).toContain("otra");
  });
});

describe("registrarEvolucion", () => {
  const ahora = "2026-12-01T10:00:00.000Z";

  it("pasa de reposo total a diferenciado y deja la entrada con anterior → nuevo", () => {
    const r = registrarEvolucion(lesion(), { estadoNuevo: "diferenciado", nota: "ya trota" }, ahora);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesion.estado).toBe("diferenciado");
    expect(r.lesion.fechaAltaReal).toBeNull();
    expect(r.entrada).toEqual({
      fechaHora: ahora,
      estadoAnterior: "reposo_total",
      estadoNuevo: "diferenciado",
      nota: "ya trota",
    });
  });

  it("permite volver de diferenciado a reposo total", () => {
    const r = registrarEvolucion(lesion({ estado: "diferenciado" }), { estadoNuevo: "reposo_total" }, ahora);
    expect(r.ok && r.lesion.estado).toBe("reposo_total");
  });

  it("solo nota: no cambia el estado y la entrada no trae estados", () => {
    const r = registrarEvolucion(lesion(), { nota: "control con el médico" }, ahora);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesion.estado).toBe("reposo_total");
    expect(r.entrada.estadoAnterior).toBeNull();
    expect(r.entrada.estadoNuevo).toBeNull();
    expect(r.entrada.nota).toBe("control con el médico");
  });

  it("exige algo para registrar y rechaza repetir el mismo estado", () => {
    expect(registrarEvolucion(lesion(), {}, ahora).ok).toBe(false);
    expect(registrarEvolucion(lesion(), { nota: "  " }, ahora).ok).toBe(false);
    expect(registrarEvolucion(lesion(), { estadoNuevo: "reposo_total" }, ahora).ok).toBe(false);
    expect(registrarEvolucion(lesion(), { estadoNuevo: "inventado" }, ahora).ok).toBe(false);
  });

  it("el alta completa fecha_alta_real: hoy por defecto, editable", () => {
    const porDefecto = registrarEvolucion(lesion(), { estadoNuevo: "alta" }, ahora);
    expect(porDefecto.ok && porDefecto.lesion.fechaAltaReal).toBe("2026-12-01");
    const editada = registrarEvolucion(
      lesion(),
      { estadoNuevo: "alta", fechaAltaReal: "2026-11-20" },
      ahora,
    );
    expect(editada.ok && editada.lesion.fechaAltaReal).toBe("2026-11-20");
  });

  it("fecha_alta_real no puede ser anterior al inicio ni inválida", () => {
    expect(
      registrarEvolucion(lesion(), { estadoNuevo: "alta", fechaAltaReal: "2026-10-31" }, ahora).ok,
    ).toBe(false);
    expect(
      registrarEvolucion(lesion(), { estadoNuevo: "alta", fechaAltaReal: "ayer" }, ahora).ok,
    ).toBe(false);
    expect(
      registrarEvolucion(lesion(), { estadoNuevo: "diferenciado", fechaAltaReal: "2026-11-20" }, ahora).ok,
    ).toBe(false);
  });

  it("una lesión con alta no vuelve a abrirse, pero admite notas", () => {
    const cerrada = lesion({ estado: "alta", fechaAltaReal: "2026-11-20" });
    expect(registrarEvolucion(cerrada, { estadoNuevo: "reposo_total" }, ahora).ok).toBe(false);
    const nota = registrarEvolucion(cerrada, { nota: "seguimiento" }, ahora);
    expect(nota.ok && nota.lesion.fechaAltaReal).toBe("2026-11-20");
  });
});

describe("estado operativo por fecha", () => {
  it("la lesión cubre desde fecha_inicio hasta antes de fecha_alta_real", () => {
    const abierta = lesion();
    expect(lesionCubreLaFecha(abierta, "2026-10-31")).toBe(false);
    expect(lesionCubreLaFecha(abierta, "2026-11-01")).toBe(true);
    expect(lesionCubreLaFecha(abierta, "2027-05-01")).toBe(true);
    const cerrada = lesion({ estado: "alta", fechaAltaReal: "2026-11-10" });
    expect(lesionCubreLaFecha(cerrada, "2026-11-09")).toBe(true);
    expect(lesionCubreLaFecha(cerrada, "2026-11-10")).toBe(false);
  });

  it("reposo_total gana sobre diferenciado entre varias lesiones activas", () => {
    const r = estadoOperativoPorFecha(
      ["p1", "p2", "p3"],
      [
        lesion({ id: "a", personaId: "p1", estado: "diferenciado" }),
        lesion({ id: "b", personaId: "p1", estado: "reposo_total" }),
        lesion({ id: "c", personaId: "p2", estado: "diferenciado" }),
        lesion({ id: "d", personaId: "p3", estado: "alta", fechaAltaReal: "2026-11-05" }),
      ],
      "2026-12-01",
    );
    expect(r).toEqual({ p1: "reposo_total", p2: "diferenciado", p3: null });
  });

  describe("lesión hoy cerrada (histórico)", () => {
    const cerrada = lesion({
      estado: "alta",
      fechaInicio: "2026-11-01",
      fechaAltaReal: "2026-11-10",
      evolucion: [
        { fechaHora: "2026-11-01T12:00:00.000Z", estadoNuevo: "reposo_total" },
        { fechaHora: "2026-11-06T12:00:00.000Z", estadoNuevo: "diferenciado" },
        { fechaHora: "2026-11-10T12:00:00.000Z", estadoNuevo: "alta" },
      ],
    });

    it("sesión pasada durante la lesión: da badge con el estado de ese día", () => {
      expect(estadoOperativoPorFecha(["p1"], [cerrada], "2026-11-05")).toEqual({ p1: "reposo_total" });
      expect(estadoOperativoPorFecha(["p1"], [cerrada], "2026-11-09")).toEqual({ p1: "diferenciado" });
    });

    it("cerrada antes de la sesión: sin badge", () => {
      expect(estadoOperativoPorFecha(["p1"], [cerrada], "2026-11-10")).toEqual({ p1: null });
      expect(estadoOperativoPorFecha(["p1"], [cerrada], "2026-12-01")).toEqual({ p1: null });
    });

    it("sesión antes del inicio: sin badge", () => {
      expect(estadoOperativoPorFecha(["p1"], [cerrada], "2026-10-31")).toEqual({ p1: null });
    });

    it("cargada con inicio pasado: usa el primer estado registrado", () => {
      const tarde = lesion({
        estado: "alta",
        fechaInicio: "2026-11-01",
        fechaAltaReal: "2026-11-20",
        evolucion: [{ fechaHora: "2026-11-15T12:00:00.000Z", estadoNuevo: "diferenciado" }],
      });
      expect(estadoOperativoPorFecha(["p1"], [tarde], "2026-11-03")).toEqual({ p1: "diferenciado" });
    });
  });

  it("ignora lesiones de personas fuera de la lista y de fechas futuras", () => {
    const r = estadoOperativoPorFecha(
      ["p1"],
      [
        lesion({ personaId: "p9" }),
        lesion({ id: "z", personaId: "p1", fechaInicio: "2027-01-01" }),
      ],
      "2026-12-01",
    );
    expect(r).toEqual({ p1: null });
  });
});
