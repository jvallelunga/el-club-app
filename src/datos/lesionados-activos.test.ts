import { describe, expect, it } from "vitest";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "@/dominio/permisos-efectivos";
import { lesionadosActivosDelClub, type AlmacenLesionados } from "./lesionados-activos";

const M18 = { id: "da-m18", deporteId: "rugby", deporteNombre: "Rugby", divisionNombre: "M18", anio: 2026 };
const M17 = { id: "da-m17", deporteId: "hockey", deporteNombre: "Hockey", divisionNombre: "M17", anio: 2026 };

const almacen: AlmacenLesionados = {
  async lesionesAbiertas() {
    return [
      { lesionId: "l1", personaId: "p1", estado: "reposo_total", zonaCuerpo: "rodilla", descripcion: "Esguince", fechaInicio: "2026-12-02", fechaEstimadaAlta: null, fechaAltaReal: null },
      { lesionId: "l2", personaId: "p2", estado: "diferenciado", zonaCuerpo: "muslo", descripcion: "Contractura", fechaInicio: "2026-12-05", fechaEstimadaAlta: null, fechaAltaReal: null },
    ];
  },
  async personas() {
    return [
      { id: "p1", apellido: "Pérez", nombre: "Juan" },
      { id: "p2", apellido: "López", nombre: "Mateo" },
    ];
  },
  async planteles() {
    return { p1: [M18], p2: [M17] };
  },
};

const rol = (r: Partial<RolActivoParaPermisos>): RolActivoParaPermisos => ({
  alcance: "club",
  permisos: ["lesiones.ver"],
  divisionAnioId: null,
  alta: "2026-01-01",
  baja: null,
  ...r,
});

describe("lesionadosActivosDelClub", () => {
  it("con alcance club devuelve todos los lesionados del club", async () => {
    const efectivos = resolverPermisosEfectivos({ esSuperAdmin: false, rolesActivos: [rol({})] });
    const r = await lesionadosActivosDelClub({ clubId: "c", efectivos, hoy: "2026-12-13" }, almacen);
    expect(r.map((l) => l.personaId)).toEqual(["p2", "p1"]);
    expect(r[1].divisionesAnio).toEqual([M18]);
  });

  it("con alcance división-año solo devuelve a los de sus divisiones-año", async () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [rol({ alcance: "division_anio", divisionAnioId: "da-m17" })],
    });
    const r = await lesionadosActivosDelClub({ clubId: "c", efectivos, hoy: "2026-12-13" }, almacen);
    expect(r.map((l) => l.personaId)).toEqual(["p2"]);
  });

  it("sin lesiones.ver no consulta nada", async () => {
    let consultas = 0;
    const efectivos = resolverPermisosEfectivos({ esSuperAdmin: false, rolesActivos: [rol({ permisos: [] })] });
    const r = await lesionadosActivosDelClub(
      { clubId: "c", efectivos, hoy: "2026-12-13" },
      { ...almacen, lesionesAbiertas: async () => { consultas++; return []; } },
    );
    expect(r).toEqual([]);
    expect(consultas).toBe(0);
  });
});
