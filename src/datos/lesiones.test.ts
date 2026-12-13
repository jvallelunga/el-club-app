import { describe, expect, it } from "vitest";
import {
  autorizarSobrePersona,
  estadoOperativoDePersonas,
  listarLesionesDePersona,
  registrarEvolucionDeLesion,
  registrarLesion,
  MENSAJE_LESION_AUSENTE,
  MENSAJE_PERSONA_AUSENTE,
  type AlmacenLesiones,
  type LesionPersistida,
} from "./lesiones";
import { estadoOperativoPorFecha } from "@/dominio/lesiones";
import type { EntradaPersistida } from "@/dominio/lesiones";
import { MENSAJE_SIN_PERMISO } from "@/dominio/permisos-efectivos";

function mundo(personas: Record<string, string[]> = { c1: ["p1", "p2"], c2: ["px"] }) {
  const lesiones: LesionPersistida[] = [];
  const entradas: EntradaPersistida[] = [];
  let n = 0;
  const divisionesPorPersona: Record<string, string[]> = {};
  const almacen: AlmacenLesiones = {
    async personaExiste(clubId, personaId) {
      return (personas[clubId] ?? []).includes(personaId);
    },
    async divisionesAnioDeLaPersona(_clubId, personaId) {
      return divisionesPorPersona[personaId] ?? [];
    },
    async crearLesion(lesion, entrada, autorId) {
      const id = `l${++n}`;
      lesiones.push({ ...lesion, id });
      entradas.push({ ...entrada, lesionId: id, autorId, autorNombre: `Autor ${autorId}` });
      return id;
    },
    async buscarLesion(clubId, lesionId) {
      return lesiones.find((l) => l.id === lesionId && l.clubId === clubId) ?? null;
    },
    async guardarEvolucion(lesion, entrada, autorId) {
      const i = lesiones.findIndex((l) => l.id === lesion.id);
      lesiones[i] = lesion;
      entradas.push({ ...entrada, lesionId: lesion.id, autorId, autorNombre: `Autor ${autorId}` });
    },
    async lesionesDePersona(clubId, personaId) {
      return lesiones.filter((l) => l.clubId === clubId && l.personaId === personaId);
    },
    async evolucionDeLesion(lesionId) {
      return entradas.filter((e) => e.lesionId === lesionId);
    },
    async estadoOperativo(clubId, personaIds, fecha) {
      return estadoOperativoPorFecha(
        personaIds,
        lesiones
          .filter((l) => l.clubId === clubId)
          .map((l) => ({ ...l, evolucion: entradas.filter((e) => e.lesionId === l.id) })),
        fecha,
      );
    },
  };
  return { almacen, lesiones, entradas, divisionesPorPersona };
}

const datos = {
  fechaInicio: "2026-11-01",
  estado: "reposo_total",
  zonaCuerpo: "rodilla",
  descripcion: "Esguince",
};
const ahora = "2026-12-01T10:00:00.000Z";

describe("registrarLesion", () => {
  it("crea la lesión con su entrada inicial y el autor", async () => {
    const m = mundo();
    const r = await registrarLesion(
      { clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos },
      m.almacen,
    );
    expect(r.ok).toBe(true);
    expect(m.lesiones).toHaveLength(1);
    expect(m.lesiones[0]).toMatchObject({ clubId: "c1", personaId: "p1", estado: "reposo_total" });
    expect(m.entradas).toHaveLength(1);
    expect(m.entradas[0]).toMatchObject({
      autorId: "u1",
      fechaHora: ahora,
      estadoAnterior: null,
      estadoNuevo: "reposo_total",
    });
  });

  it("una Persona puede tener dos lesiones abiertas a la vez", async () => {
    const m = mundo();
    await registrarLesion({ clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos }, m.almacen);
    const segunda = await registrarLesion(
      {
        clubId: "c1",
        personaId: "p1",
        autorId: "u1",
        ahora,
        datos: { ...datos, estado: "diferenciado", zonaCuerpo: "hombro" },
      },
      m.almacen,
    );
    expect(segunda.ok).toBe(true);
    const lista = await listarLesionesDePersona({ clubId: "c1", personaId: "p1" }, m.almacen);
    expect(lista.filter((l) => l.estado !== "alta")).toHaveLength(2);
  });

  it("rechaza datos inválidos y personas de otro club sin escribir", async () => {
    const m = mundo();
    const mala = await registrarLesion(
      { clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos: { ...datos, estado: "alta" } },
      m.almacen,
    );
    expect(mala.ok).toBe(false);
    const ajena = await registrarLesion(
      { clubId: "c1", personaId: "px", autorId: "u1", ahora, datos },
      m.almacen,
    );
    expect(ajena).toEqual({ ok: false, error: MENSAJE_PERSONA_AUSENTE });
    expect(m.lesiones).toHaveLength(0);
    expect(m.entradas).toHaveLength(0);
  });
});

describe("registrarEvolucionDeLesion", () => {
  async function conLesion() {
    const m = mundo();
    await registrarLesion({ clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos }, m.almacen);
    return m;
  }

  it("agrega una entrada por cada cambio de estado o nota, sin tocar las anteriores", async () => {
    const m = await conLesion();
    const antes = [...m.entradas];
    await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u2", ahora, entrada: { estadoNuevo: "diferenciado" } },
      m.almacen,
    );
    await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u2", ahora, entrada: { nota: "mejora" } },
      m.almacen,
    );
    expect(m.entradas).toHaveLength(3);
    expect(m.entradas.slice(0, 1)).toEqual(antes);
    expect(m.entradas[1]).toMatchObject({ estadoAnterior: "reposo_total", estadoNuevo: "diferenciado", autorId: "u2" });
    expect(m.entradas[2]).toMatchObject({ estadoAnterior: null, estadoNuevo: null, nota: "mejora" });
  });

  it("el alta completa fecha_alta_real y deja la lesión cerrada", async () => {
    const m = await conLesion();
    const r = await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u2", ahora, entrada: { estadoNuevo: "alta" } },
      m.almacen,
    );
    expect(r.ok).toBe(true);
    expect(m.lesiones[0]).toMatchObject({ estado: "alta", fechaAltaReal: "2026-12-01" });
  });

  it("no escribe si la regla de dominio falla ni si la lesión es de otro club", async () => {
    const m = await conLesion();
    const mala = await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u2", ahora, entrada: {} },
      m.almacen,
    );
    expect(mala.ok).toBe(false);
    const ajena = await registrarEvolucionDeLesion(
      { clubId: "c2", personaId: "p1", lesionId: "l1", autorId: "u2", ahora, entrada: { nota: "x" } },
      m.almacen,
    );
    expect(ajena).toEqual({ ok: false, error: MENSAJE_LESION_AUSENTE });
    expect(m.entradas).toHaveLength(1);
    const otraPersona = await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p2", lesionId: "l1", autorId: "u2", ahora, entrada: { nota: "x" } },
      m.almacen,
    );
    expect(otraPersona).toEqual({ ok: false, error: MENSAJE_LESION_AUSENTE });
  });
});

describe("listarLesionesDePersona", () => {
  it("devuelve cada lesión con su evolución en orden cronológico", async () => {
    const m = mundo();
    await registrarLesion({ clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos }, m.almacen);
    await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u1", ahora: "2026-12-02T10:00:00.000Z", entrada: { nota: "b" } },
      m.almacen,
    );
    await registrarEvolucionDeLesion(
      { clubId: "c1", personaId: "p1", lesionId: "l1", autorId: "u1", ahora: "2026-12-01T12:00:00.000Z", entrada: { nota: "a" } },
      m.almacen,
    );
    const [lesion] = await listarLesionesDePersona({ clubId: "c1", personaId: "p1" }, m.almacen);
    expect(lesion.evolucion.map((e) => e.nota)).toEqual([null, "a", "b"]);
  });

  it("no mezcla clubes", async () => {
    const m = mundo();
    await registrarLesion({ clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos }, m.almacen);
    expect(await listarLesionesDePersona({ clubId: "c2", personaId: "p1" }, m.almacen)).toEqual([]);
  });
});

describe("estadoOperativoDePersonas", () => {
  it("resuelve el badge sin diagnóstico", async () => {
    const m = mundo();
    await registrarLesion({ clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos }, m.almacen);
    await registrarLesion(
      { clubId: "c1", personaId: "p1", autorId: "u1", ahora, datos: { ...datos, estado: "diferenciado" } },
      m.almacen,
    );
    const r = await estadoOperativoDePersonas(
      { clubId: "c1", personaIds: ["p1", "p2"], fecha: "2026-12-05" },
      m.almacen,
    );
    expect(r).toEqual({ p1: "reposo_total", p2: null });
    expect(JSON.stringify(r)).not.toContain("Esguince");
  });
});

describe("autorizarSobrePersona", () => {
  it("alcanza el permiso de club sin mirar divisiones", async () => {
    const m = mundo();
    const llamadas: (string | null)[] = [];
    const error = await autorizarSobrePersona(
      { clubId: "c1", personaId: "p1", exigir: async (da) => (llamadas.push(da), null) },
      m.almacen,
    );
    expect(error).toBeNull();
    expect(llamadas).toEqual([null]);
  });

  it("con alcance división-año, alcanza tenerlo en alguna del plantel de la Persona", async () => {
    const m = mundo();
    m.divisionesPorPersona.p1 = ["da1", "da2"];
    const exigir = async (da: string | null) => (da === "da2" ? null : MENSAJE_SIN_PERMISO);
    expect(await autorizarSobrePersona({ clubId: "c1", personaId: "p1", exigir }, m.almacen)).toBeNull();
    m.divisionesPorPersona.p2 = ["da9"];
    expect(await autorizarSobrePersona({ clubId: "c1", personaId: "p2", exigir }, m.almacen)).toBe(
      MENSAJE_SIN_PERMISO,
    );
    expect(await autorizarSobrePersona({ clubId: "c1", personaId: "pz", exigir }, m.almacen)).toBe(
      MENSAJE_SIN_PERMISO,
    );
  });
});
