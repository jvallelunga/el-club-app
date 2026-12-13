import { describe, expect, it } from "vitest";
import { estadoOperativoPorFecha, type Lesion } from "@/dominio/lesiones";
import { insigniasDeLesion, type AlmacenInsignias } from "./insignias-lesion";

type L = Pick<
  Lesion,
  "personaId" | "estado" | "zonaCuerpo" | "descripcion" | "fechaInicio" | "fechaEstimadaAlta" | "fechaAltaReal"
> & { evolucion?: { fechaHora: string; estadoNuevo: "reposo_total" | "diferenciado" | "alta" | null }[] };

const lesion = (p: Partial<L> & { personaId: string }): L => ({
  estado: "reposo_total",
  zonaCuerpo: "rodilla",
  descripcion: "Esguince de rodilla",
  fechaInicio: "2026-12-02",
  fechaEstimadaAlta: "2026-12-20",
  fechaAltaReal: null,
  ...p,
});

function mundo(lesiones: L[]) {
  const llamadasDetalle: string[][] = [];
  const almacen: AlmacenInsignias = {
    // Mismo helper de #146 que usa la función SQL: sin duplicar reglas.
    async estadoOperativo(_club, ids, fecha) {
      return estadoOperativoPorFecha(ids, lesiones, fecha);
    },
    async lesionesActivasHasta(_club, ids, fecha) {
      llamadasDetalle.push([...ids]);
      return lesiones.filter((l) => ids.includes(l.personaId) && l.fechaInicio <= fecha);
    },
  };
  return { almacen, llamadasDetalle };
}

const base = { clubId: "c", fecha: "2026-12-15" };

describe("insigniasDeLesion", () => {
  it("sesión pasada durante una lesión hoy cerrada: badge y detalle con el estado de ese día", async () => {
    const { almacen } = mundo([
      lesion({
        personaId: "p1",
        estado: "alta",
        fechaInicio: "2026-12-02",
        fechaAltaReal: "2026-12-20",
        evolucion: [
          { fechaHora: "2026-12-02T10:00:00Z", estadoNuevo: "reposo_total" },
          { fechaHora: "2026-12-10T10:00:00Z", estadoNuevo: "diferenciado" },
          { fechaHora: "2026-12-20T10:00:00Z", estadoNuevo: "alta" },
        ],
      }),
    ]);
    const durante = await insigniasDeLesion({ ...base, fecha: "2026-12-05", personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(durante.p1.estado).toBe("reposo_total");
    expect(durante.p1.detalle?.map((d) => d.estado)).toEqual(["reposo_total"]);
    const tarde = await insigniasDeLesion({ ...base, fecha: "2026-12-15", personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(tarde.p1.estado).toBe("diferenciado");
    const despues = await insigniasDeLesion({ ...base, fecha: "2026-12-20", personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(despues).toEqual({});
  });

  it("jugador sin lesión: sin badge", async () => {
    const { almacen, llamadasDetalle } = mundo([]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(r).toEqual({});
    expect(llamadasDetalle).toEqual([]);
  });

  it("jugador con una lesión: badge con detalle si puede ver", async () => {
    const { almacen } = mundo([lesion({ personaId: "p1", estado: "diferenciado" })]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1", "p2"], puedeVerDetalle: true }, almacen);
    expect(Object.keys(r)).toEqual(["p1"]);
    expect(r.p1.estado).toBe("diferenciado");
    expect(r.p1.detalle).toEqual([
      {
        estado: "diferenciado",
        zonaCuerpo: "rodilla",
        descripcion: "Esguince de rodilla",
        fechaInicio: "2026-12-02",
        fechaEstimadaAlta: "2026-12-20",
      },
    ]);
  });

  it("dos lesiones activas: muestra la más restrictiva y el detalle empieza por ella", async () => {
    const { almacen } = mundo([
      lesion({ personaId: "p1", estado: "diferenciado", zonaCuerpo: "muslo" }),
      lesion({ personaId: "p1", estado: "reposo_total" }),
    ]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(r.p1.estado).toBe("reposo_total");
    expect(r.p1.detalle?.map((d) => d.estado)).toEqual(["reposo_total", "diferenciado"]);
  });

  it("lesión cerrada antes de la sesión: sin badge", async () => {
    const { almacen } = mundo([lesion({ personaId: "p1", estado: "alta", fechaAltaReal: "2026-12-10" })]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(r).toEqual({});
  });

  it("sesión anterior al inicio de la lesión: sin badge", async () => {
    const { almacen } = mundo([lesion({ personaId: "p1", fechaInicio: "2026-12-20" })]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1"], puedeVerDetalle: true }, almacen);
    expect(r).toEqual({});
  });

  it("se evalúa en la fecha pedida, no en hoy", async () => {
    const { almacen } = mundo([lesion({ personaId: "p1", fechaInicio: "2026-12-10" })]);
    const antes = await insigniasDeLesion({ clubId: "c", fecha: "2026-12-05", personaIds: ["p1"], puedeVerDetalle: false }, almacen);
    const despues = await insigniasDeLesion({ clubId: "c", fecha: "2026-12-12", personaIds: ["p1"], puedeVerDetalle: false }, almacen);
    expect(antes).toEqual({});
    expect(despues.p1.estado).toBe("reposo_total");
  });

  it("sin lesiones.ver: badge sí, detalle null, y no se pide ni viaja el diagnóstico", async () => {
    const { almacen, llamadasDetalle } = mundo([lesion({ personaId: "p1" })]);
    const r = await insigniasDeLesion({ ...base, personaIds: ["p1"], puedeVerDetalle: false }, almacen);
    expect(r).toEqual({ p1: { estado: "reposo_total", detalle: null } });
    expect(llamadasDetalle).toEqual([]);
    expect(JSON.stringify(r)).not.toMatch(/rodilla|Esguince|2026-12-02/);
  });
});
