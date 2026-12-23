import { describe, expect, it, vi } from "vitest";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "@/dominio/permisos-efectivos";
import {
  estadosDeLesionDelClub,
  personasConLesionDelClub,
  type AlmacenLesionados,
} from "./lesionados-activos";

const HOY = "2026-12-13";

const plantel = (personaId: string, divisionAnioId: string, division: string) => ({
  personaId,
  divisionAnioId,
  anio: 2026,
  deporteId: "rugby",
  deporte: "Rugby",
  divisionId: `div-${division}`,
  division,
});

function almacenDePrueba() {
  return {
    lesionesAbiertas: vi.fn<AlmacenLesionados["lesionesAbiertas"]>(async () => [
      { personaId: "p1", estado: "reposo_total", fechaInicio: "2026-12-02", fechaAltaReal: null },
      { personaId: "p2", estado: "diferenciado", fechaInicio: "2026-12-05", fechaAltaReal: null },
    ]),
    divisionesAnio: vi.fn<AlmacenLesionados["divisionesAnio"]>(async () => ({
      p1: ["da-m18"],
      p2: ["da-m17"],
    })),
    personasConLesion: vi.fn<AlmacenLesionados["personasConLesion"]>(async () => [
      { id: "p1", apellido: "Pérez", nombre: "Juan", planteles: [plantel("p1", "da-m18", "M18")] },
      { id: "p2", apellido: "López", nombre: "Mateo", planteles: [plantel("p2", "da-m17", "M17")] },
      { id: "p3", apellido: "Sosa", nombre: "Bruno", planteles: [plantel("p3", "da-m17", "M17")] },
    ]),
  };
}

const con = (parcial: Partial<RolActivoParaPermisos> = {}) =>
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

const enM17 = con({ alcance: "division_anio", divisionAnioId: "da-m17" });
const sinPermiso = con({ permisos: ["personas.ver"] });

describe("estadosDeLesionDelClub", () => {
  it("con alcance de club devuelve a todos sin buscar los planteles", async () => {
    const almacen = almacenDePrueba();
    expect(
      await estadosDeLesionDelClub({ clubId: "c", efectivos: con(), hoy: HOY }, almacen),
    ).toEqual({ p1: "reposo_total", p2: "diferenciado" });
    expect(almacen.divisionesAnio).not.toHaveBeenCalled();
  });

  it("con alcance de división-año devuelve solo a los suyos", async () => {
    expect(
      await estadosDeLesionDelClub(
        { clubId: "c", efectivos: enM17, hoy: HOY },
        almacenDePrueba(),
      ),
    ).toEqual({ p2: "diferenciado" });
  });

  it("sin lesiones.ver no consulta nada", async () => {
    const almacen = almacenDePrueba();
    expect(
      await estadosDeLesionDelClub({ clubId: "c", efectivos: sinPermiso, hoy: HOY }, almacen),
    ).toEqual({});
    expect(almacen.lesionesAbiertas).not.toHaveBeenCalled();
  });
});

describe("personasConLesionDelClub", () => {
  const entrada = { clubId: "c", efectivos: con(), hoy: HOY, personaPedidaId: null };

  it("trae solo a quienes tienen una lesión activa", async () => {
    const personas = await personasConLesionDelClub(entrada, almacenDePrueba());
    expect(personas.map((p) => [p.id, p.estado])).toEqual([
      ["p1", "reposo_total"],
      ["p2", "diferenciado"],
    ]);
  });

  it("suma a la Persona del link aunque ya tenga el alta, si está al alcance", async () => {
    const pedidas = async (personaPedidaId: string) =>
      (
        await personasConLesionDelClub(
          { ...entrada, efectivos: enM17, personaPedidaId },
          almacenDePrueba(),
        )
      ).map((p) => p.id);
    expect(await pedidas("p3")).toEqual(["p2", "p3"]);
    expect(await pedidas("p1")).toEqual(["p2"]);
  });

  it("sin lesiones.ver no consulta nada", async () => {
    const almacen = almacenDePrueba();
    expect(
      await personasConLesionDelClub({ ...entrada, efectivos: sinPermiso }, almacen),
    ).toEqual([]);
    expect(almacen.personasConLesion).not.toHaveBeenCalled();
  });
});
