import { describe, expect, it } from "vitest";
import {
  acotarLesionadosAlAlcance,
  agruparLesionadosActivos,
  duracionEnDias,
  filtrarLesionados,
  fechaHoraCorta,
  puedeGestionarLesionesDe,
  opcionesDeFiltroLesionados,
  separarLesionesDeLaFicha,
  type DivisionAnioDeLesionado,
  type LesionActivaFila,
} from "./lesionados";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "./permisos-efectivos";

const HOY = "2026-12-13";
const M18: DivisionAnioDeLesionado = {
  id: "da-m18",
  deporteId: "rugby",
  deporteNombre: "Rugby",
  divisionNombre: "M18",
  anio: 2026,
};
const M17: DivisionAnioDeLesionado = {
  id: "da-m17",
  deporteId: "hockey",
  deporteNombre: "Hockey",
  divisionNombre: "M17",
  anio: 2026,
};

function fila(parcial: Partial<LesionActivaFila> & { lesionId: string; personaId: string }): LesionActivaFila {
  return {
    apellido: "Pérez",
    nombre: "Juan",
    estado: "reposo_total",
    zonaCuerpo: "rodilla",
    descripcion: "Esguince",
    fechaInicio: "2026-12-02",
    fechaEstimadaAlta: null,
    fechaAltaReal: null,
    divisionesAnio: [M18],
    ...parcial,
  };
}

describe("agruparLesionadosActivos", () => {
  it("lista a la Persona una vez y destaca el estado más restrictivo", () => {
    const lista = agruparLesionadosActivos(
      [
        fila({ lesionId: "l1", personaId: "p1", estado: "diferenciado" }),
        fila({ lesionId: "l2", personaId: "p1", estado: "reposo_total" }),
      ],
      HOY,
    );
    expect(lista).toHaveLength(1);
    expect(lista[0].estado).toBe("reposo_total");
    expect(lista[0].lesiones.map((l) => l.lesionId).sort()).toEqual(["l1", "l2"]);
  });

  it("ignora lesiones con alta o que todavía no empezaron", () => {
    const lista = agruparLesionadosActivos(
      [
        fila({ lesionId: "l1", personaId: "p1", estado: "alta", fechaAltaReal: "2026-12-05" }),
        fila({ lesionId: "l2", personaId: "p2", fechaInicio: "2026-12-20" }),
      ],
      HOY,
    );
    expect(lista).toEqual([]);
  });

  it("ordena por apellido y nombre", () => {
    const lista = agruparLesionadosActivos(
      [
        fila({ lesionId: "l1", personaId: "p1", apellido: "López", nombre: "Mateo" }),
        fila({ lesionId: "l2", personaId: "p2", apellido: "Gómez", nombre: "Ana" }),
      ],
      HOY,
    );
    expect(lista.map((l) => l.personaId)).toEqual(["p2", "p1"]);
  });
});

describe("filtrarLesionados", () => {
  const lista = agruparLesionadosActivos(
    [
      fila({ lesionId: "l1", personaId: "p1", divisionesAnio: [M18], estado: "reposo_total" }),
      fila({ lesionId: "l2", personaId: "p2", apellido: "López", divisionesAnio: [M17], estado: "diferenciado" }),
      fila({ lesionId: "l3", personaId: "p3", apellido: "Ruiz", divisionesAnio: [M18], estado: "diferenciado" }),
    ],
    HOY,
  );

  it("sin filtros devuelve todo", () => {
    expect(filtrarLesionados(lista, {})).toHaveLength(3);
  });

  it("filtra por deporte, división-año y estado, combinados", () => {
    expect(filtrarLesionados(lista, { deporteId: "rugby" }).map((l) => l.personaId)).toEqual(["p1", "p3"]);
    expect(filtrarLesionados(lista, { divisionAnioId: "da-m17" }).map((l) => l.personaId)).toEqual(["p2"]);
    expect(filtrarLesionados(lista, { estado: "diferenciado" }).map((l) => l.personaId)).toEqual(["p2", "p3"]);
    expect(
      filtrarLesionados(lista, { deporteId: "rugby", estado: "diferenciado" }).map((l) => l.personaId),
    ).toEqual(["p3"]);
    expect(filtrarLesionados(lista, { deporteId: "hockey", divisionAnioId: "da-m18" })).toEqual([]);
  });

  it("arma las opciones de filtro desde lo que hay en la lista", () => {
    const o = opcionesDeFiltroLesionados(lista);
    expect(o.deportes).toEqual([
      { id: "hockey", nombre: "Hockey" },
      { id: "rugby", nombre: "Rugby" },
    ]);
    expect(o.divisionesAnio.map((d) => d.id)).toEqual(["da-m17", "da-m18"]);
  });
});

describe("acotarLesionadosAlAlcance", () => {
  const rol = (r: Partial<RolActivoParaPermisos>): RolActivoParaPermisos => ({
    alcance: "club",
    permisos: ["lesiones.ver"],
    divisionAnioId: null,
    alta: "2026-01-01",
    baja: null,
    ...r,
  });
  const lista = agruparLesionadosActivos(
    [
      fila({ lesionId: "l1", personaId: "p1", divisionesAnio: [M18] }),
      fila({ lesionId: "l2", personaId: "p2", apellido: "López", divisionesAnio: [M17] }),
      fila({ lesionId: "l3", personaId: "p3", apellido: "Ruiz", divisionesAnio: [] }),
    ],
    HOY,
  );

  it("con alcance club ve todo el club", () => {
    const efectivos = resolverPermisosEfectivos({ esSuperAdmin: false, rolesActivos: [rol({})] });
    expect(acotarLesionadosAlAlcance(lista, efectivos)).toHaveLength(3);
  });

  it("con alcance división-año solo ve las de sus divisiones-año", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [rol({ alcance: "division_anio", divisionAnioId: "da-m18" })],
    });
    expect(acotarLesionadosAlAlcance(lista, efectivos).map((l) => l.personaId)).toEqual(["p1"]);
  });

  it("sin lesiones.ver no ve nada", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [rol({ permisos: ["personas.ver"] })],
    });
    expect(acotarLesionadosAlAlcance(lista, efectivos)).toEqual([]);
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

describe("escritura de lesiones", () => {
  const rol = (r: Partial<RolActivoParaPermisos>): RolActivoParaPermisos => ({
    alcance: "club",
    permisos: ["lesiones.ver", "lesiones.gestionar"],
    divisionAnioId: null,
    alta: "2026-01-01",
    baja: null,
    ...r,
  });

  it("gestionar de alcance club alcanza a cualquier Persona", () => {
    const e = resolverPermisosEfectivos({ esSuperAdmin: false, rolesActivos: [rol({})] });
    expect(puedeGestionarLesionesDe(e, [])).toBe(true);
  });

  it("gestionar de división-año solo alcanza a su plantel", () => {
    const e = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [rol({ alcance: "division_anio", divisionAnioId: "da-m18" })],
    });
    expect(puedeGestionarLesionesDe(e, ["da-m18"])).toBe(true);
    expect(puedeGestionarLesionesDe(e, ["da-m17"])).toBe(false);
    expect(puedeGestionarLesionesDe(e, [])).toBe(false);
  });

  it("con solo lesiones.ver no hay acciones de escritura", () => {
    const e = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [rol({ permisos: ["lesiones.ver"] })],
    });
    expect(puedeGestionarLesionesDe(e, ["da-m18"])).toBe(false);
  });
});

describe("fechaHoraCorta", () => {
  it("muestra dd/mm hh:mm en hora de Argentina", () => {
    expect(fechaHoraCorta("2026-12-02T22:10:00Z")).toBe("02/12 19:10");
  });
});
