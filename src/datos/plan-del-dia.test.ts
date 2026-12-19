import { describe, expect, it } from "vitest";
import { MENSAJE_SIN_PERMISO, resolverPermisosEfectivos } from "@/dominio/permisos-efectivos";
import type { CuerpoPlanInput } from "@/dominio/plan-del-dia";
import {
  guardarPlanDelDia,
  planesDelClub,
  planDeLaSesion,
  type AlmacenPlanDelDia,
  type DivisionAnioDelPlan,
  type PlanDelDiaPersistido,
  type SesionDelPlan,
} from "./plan-del-dia";

const clubId = "club-1";
const fecha = "2026-12-21";

const cuerpo: CuerpoPlanInput = {
  objetivos: ["Salir jugando"],
  filas: [
    {
      bloque: "JUEGO",
      minutos: 20,
      intensidad: "MEDIA",
      objetivo: "Ocupar el espacio",
      actividad: "Juego reducido",
      puntos: "Mirar al compañero",
      contenidoId: null,
    },
  ],
};

function mundo() {
  const divisiones: DivisionAnioDelPlan[] = [
    {
      divisionId: "div-m17",
      divisionAnioId: "da-m17",
      clubId,
      anio: 2026,
      nombre: "M17",
    },
    {
      divisionId: "div-m19",
      divisionAnioId: "da-m19",
      clubId,
      anio: 2026,
      nombre: "M19",
    },
  ];
  const sesiones: SesionDelPlan[] = [
    {
      id: "s17",
      clubId,
      divisionAnioId: "da-m17",
      fecha,
      horaInicio: "19:00",
      horaFin: "20:30",
    },
    {
      id: "s19",
      clubId,
      divisionAnioId: "da-m19",
      fecha,
      horaInicio: "19:00",
      horaFin: "20:30",
    },
  ];
  const planes: PlanDelDiaPersistido[] = [];
  let n = 0;

  const almacen: AlmacenPlanDelDia = {
    async divisionAnioDelAnio(club, divisionId, anio) {
      return (
        divisiones.find(
          (d) => d.clubId === club && d.divisionId === divisionId && d.anio === anio,
        ) ?? null
      );
    },
    async sesionesDeDivisionAnioEnFecha(club, divisionAnioId, fechaBuscada) {
      return sesiones.filter(
        (s) =>
          s.clubId === club &&
          s.divisionAnioId === divisionAnioId &&
          s.fecha === fechaBuscada,
      );
    },
    async contenidoEsDelClub(club, contenidoId) {
      return club === clubId && contenidoId === "cont-1";
    },
    async sesionYaTienePlan(club, sesionId) {
      return planes.some(
        (p) => p.clubId === club && p.vinculos.some((v) => v.sesionId === sesionId),
      );
    },
    async crear(plan) {
      n += 1;
      const id = `plan-${n}`;
      planes.push({ ...plan, id });
      return id;
    },
    async listar(club) {
      return planes.filter((p) => p.clubId === club);
    },
    async porSesion(club, sesionId) {
      return (
        planes.find(
          (p) => p.clubId === club && p.vinculos.some((v) => v.sesionId === sesionId),
        ) ?? null
      );
    },
    async porId(club, id) {
      return planes.find((p) => p.clubId === club && p.id === id) ?? null;
    },
  };

  return { almacen, sesiones, planes };
}

const admin = resolverPermisosEfectivos({
  esSuperAdmin: true,
  rolesActivos: [],
});

const entrenadorM17 = resolverPermisosEfectivos({
  esSuperAdmin: false,
  rolesActivos: [
    {
      alcance: "division_anio",
      permisos: ["entrenamientos.ver_plan", "entrenamientos.gestionar_plan"],
      divisionAnioId: "da-m17",
      alta: "2026-01-01",
      baja: null,
    },
  ],
});

const entrenadorAmbas = resolverPermisosEfectivos({
  esSuperAdmin: false,
  rolesActivos: [
    {
      alcance: "division_anio",
      permisos: ["entrenamientos.ver_plan", "entrenamientos.gestionar_plan"],
      divisionAnioId: "da-m17",
      alta: "2026-01-01",
      baja: null,
    },
    {
      alcance: "division_anio",
      permisos: ["entrenamientos.ver_plan", "entrenamientos.gestionar_plan"],
      divisionAnioId: "da-m19",
      alta: "2026-01-01",
      baja: null,
    },
  ],
});

describe("guardarPlanDelDia", () => {
  it("guarda un plan de varias divisiones vinculado a la sesión de cada una", async () => {
    const { almacen, sesiones } = mundo();
    const resultado = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17", "div-m19"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardado = await almacen.porId(clubId, resultado.id);
    expect(guardado?.fecha).toBe(fecha);
    expect(guardado?.vinculos).toEqual([
      { divisionAnioId: "da-m17", sesionId: "s17" },
      { divisionAnioId: "da-m19", sesionId: "s19" },
    ]);
    expect(sesiones).toHaveLength(2);
    expect(guardado?.cuerpo.filas[0]?.contenidoId).toBeNull();
  });

  it("no guarda ni crea sesión si alguna división no entrena ese día", async () => {
    const { almacen, sesiones } = mundo();
    sesiones.splice(1, 1);
    const resultado = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17", "div-m19"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "Cada división del plan necesita una sesión en esa fecha.",
    });
    expect(await almacen.listar(clubId)).toEqual([]);
    expect(sesiones).toHaveLength(1);
  });

  it("si hay dos sesiones, guarda solo cuando se nombra cuál", async () => {
    const { almacen, sesiones } = mundo();
    sesiones.push({
      id: "s17-extra",
      clubId,
      divisionAnioId: "da-m17",
      fecha,
      horaInicio: "08:00",
      horaFin: "09:00",
    });
    const sinElegir = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(sinElegir.ok).toBe(false);

    const elegido = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17"],
        sesionesElegidas: { "div-m17": "s17-extra" },
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(elegido.ok).toBe(true);
    if (!elegido.ok) return;
    const guardado = await almacen.porId(clubId, elegido.id);
    expect(guardado?.vinculos).toEqual([{ divisionAnioId: "da-m17", sesionId: "s17-extra" }]);
  });

  it("permite asociar una actividad a un contenido del club o dejarla sin contenido", async () => {
    const { almacen } = mundo();
    const conContenido = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17"],
        sesionesElegidas: {},
        cuerpo: {
          objetivos: ["Salir jugando"],
          filas: [
            { ...cuerpo.filas[0]!, contenidoId: "cont-1" },
            { ...cuerpo.filas[0]!, actividad: "Sin video", contenidoId: null },
          ],
        },
        efectivos: admin,
      },
      almacen,
    );
    expect(conContenido.ok).toBe(true);
    if (!conContenido.ok) return;
    const guardado = await almacen.porId(clubId, conContenido.id);
    expect(guardado?.cuerpo.filas.map((f) => f.contenidoId)).toEqual(["cont-1", null]);
  });

  it("rechaza un contenido que no es del club", async () => {
    const { almacen } = mundo();
    const resultado = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17"],
        sesionesElegidas: {},
        cuerpo: {
          objetivos: ["Salir jugando"],
          filas: [{ ...cuerpo.filas[0]!, contenidoId: "ajeno" }],
        },
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "El contenido asociado tiene que ser de la base del club.",
    });
  });

  it("pide gestionar_plan en cada división-año del plan, o a nivel club", async () => {
    const { almacen } = mundo();
    const parcial = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17", "div-m19"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: entrenadorM17,
      },
      almacen,
    );
    expect(parcial).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });

    const ambas = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17", "div-m19"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: entrenadorAmbas,
      },
      almacen,
    );
    expect(ambas.ok).toBe(true);
  });

  it("resuelve cada división a su división-año del año de la fecha", async () => {
    const { almacen } = mundo();
    const resultado = await guardarPlanDelDia(
      {
        clubId,
        fecha: "2025-12-21",
        divisionIds: ["div-m17"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "Cada división del plan necesita una sesión en esa fecha.",
    });
  });
});

describe("planesDelClub y planDeLaSesion", () => {
  it("lista los planes que la persona puede ver en todas sus divisiones-año", async () => {
    const { almacen } = mundo();
    await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17", "div-m19"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(await planesDelClub({ clubId, efectivos: entrenadorM17 }, almacen)).toEqual([]);
    const visibles = await planesDelClub({ clubId, efectivos: entrenadorAmbas }, almacen);
    expect(visibles).toHaveLength(1);
    expect(visibles[0]?.vinculos).toHaveLength(2);
  });

  it("devuelve el plan vinculado a una sesión", async () => {
    const { almacen } = mundo();
    const creado = await guardarPlanDelDia(
      {
        clubId,
        fecha,
        divisionIds: ["div-m17"],
        sesionesElegidas: {},
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(creado.ok).toBe(true);
    if (!creado.ok) return;
    const plan = await planDeLaSesion({ clubId, sesionId: "s17", efectivos: admin }, almacen);
    expect(plan?.id).toBe(creado.id);
    expect(await planDeLaSesion({ clubId, sesionId: "s19", efectivos: admin }, almacen)).toBeNull();
  });
});
