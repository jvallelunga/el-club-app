import { describe, expect, it } from "vitest";
import {
  MENSAJE_SIN_PERMISO,
  resolverPermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import type { CuerpoPlanInput } from "@/dominio/plan-del-dia";
import {
  guardarRutinaPorPosicionDeJuego,
  rutinasPorPosicionDelClub,
  type AlmacenRutinaPorPosicionDeJuego,
  type DivisionDelAnioParaRutina,
  type JugadorDelPlantelConPosiciones,
  type RutinaPorPosicionPersistida,
} from "./rutina-por-posicion-de-juego";

const clubId = "club-1";
const anioEnCurso = 2026;

const cuerpo: CuerpoPlanInput = {
  objetivos: ["Mejorar el pase"],
  filas: [
    {
      bloque: "HÁBITOS",
      minutos: 15,
      intensidad: "MEDIA",
      objetivo: "Pasar con precisión",
      actividad: "Pases cortos",
      puntos: "Mirar al receptor",
      contenidoId: null,
    },
  ],
};

function mundo(opciones?: {
  excluidos?: readonly { personaId: string; divisionAnioId: string }[];
  archivadas?: readonly string[];
}) {
  const divisiones: DivisionDelAnioParaRutina[] = [
    {
      divisionAnioId: "da-m17",
      clubId,
      anio: 2026,
      deporteId: "rugby",
      nombre: "M17",
      archivada: false,
    },
    {
      divisionAnioId: "da-m19",
      clubId,
      anio: 2026,
      deporteId: "rugby",
      nombre: "M19",
      archivada: false,
    },
    {
      divisionAnioId: "da-hockey",
      clubId,
      anio: 2026,
      deporteId: "hockey",
      nombre: "Hockey",
      archivada: false,
    },
  ];
  const plantel: JugadorDelPlantelConPosiciones[] = [
    {
      personaId: "p-ana",
      divisionAnioId: "da-m17",
      nombre: "Ana Pérez",
      divisionNombre: "M17",
      posicionesIds: ["pos-wing", "pos-centro"],
    },
    {
      personaId: "p-mia",
      divisionAnioId: "da-m17",
      nombre: "Mia Ruiz",
      divisionNombre: "M17",
      posicionesIds: ["pos-apertura"],
    },
    {
      personaId: "p-leo",
      divisionAnioId: "da-m19",
      nombre: "Leo Díaz",
      divisionNombre: "M19",
      posicionesIds: ["pos-wing"],
    },
    {
      personaId: "p-sol",
      divisionAnioId: "da-m19",
      nombre: "Sol Vega",
      divisionNombre: "M19",
      posicionesIds: [],
    },
  ];
  const posiciones = [
    { id: "pos-wing", deporteId: "rugby" },
    { id: "pos-centro", deporteId: "rugby" },
    { id: "pos-apertura", deporteId: "rugby" },
    { id: "pos-delantero", deporteId: "hockey" },
  ];
  const excluidos = opciones?.excluidos ?? [];
  const archivadas = new Set(opciones?.archivadas ?? []);
  const rutinas: RutinaPorPosicionPersistida[] = [];
  let n = 0;

  const almacen: AlmacenRutinaPorPosicionDeJuego = {
    async divisionDelAnio(club, divisionAnioId, anio) {
      const fila =
        divisiones.find(
          (d) => d.clubId === club && d.divisionAnioId === divisionAnioId && d.anio === anio,
        ) ?? null;
      if (!fila) return null;
      if (archivadas.has(divisionAnioId)) return { ...fila, archivada: true };
      return fila;
    },
    async posicionDelDeporte(deporteId, posicionId) {
      return posiciones.find((p) => p.deporteId === deporteId && p.id === posicionId) ?? null;
    },
    async plantelActualConPosiciones(club, divisionAnioId, deporteId, anio) {
      if (club !== clubId || anio !== anioEnCurso) return [];
      return plantel
        .filter((j) => j.divisionAnioId === divisionAnioId)
        .filter(
          (j) =>
            !excluidos.some(
              (e) => e.personaId === j.personaId && e.divisionAnioId === j.divisionAnioId,
            ),
        )
        .map((j) => ({ ...j, deporteId }));
    },
    async contenidoEsDelClub(club, contenidoId) {
      return club === clubId && contenidoId === "cont-1";
    },
    async crear(rutina) {
      n += 1;
      const id = `rutina-pos-${n}`;
      rutinas.push({ ...rutina, id });
      return id;
    },
    async listar(club) {
      return rutinas.filter((r) => r.clubId === club);
    },
    async porId(club, id) {
      return rutinas.find((r) => r.clubId === club && r.id === id) ?? null;
    },
  };

  return { almacen, rutinas };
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

describe("guardarRutinaPorPosicionDeJuego", () => {
  it("guarda una rutina de una posición con el cuerpo del plan, sin fecha ni sesión", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardada = await almacen.porId(clubId, resultado.id);
    expect(guardada?.posicionesIds).toEqual(["pos-wing"]);
    expect(guardada?.divisionAnioIds).toEqual(["da-m17"]);
    expect(guardada?.jugadores).toEqual([
      {
        personaId: "p-ana",
        divisionAnioId: "da-m17",
        posicionesQueCorresponden: ["pos-wing"],
      },
    ]);
    expect(guardada?.cuerpo.objetivos).toEqual(["Mejorar el pase"]);
    expect(guardada).not.toHaveProperty("fecha");
    expect(guardada).not.toHaveProperty("vinculos");
    expect(guardada).not.toHaveProperty("sesionId");
  });

  it("alcanza a quien tiene alguna de las posiciones, en varias divisiones, y guarda a qué posiciones suyas corresponde", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-wing", "pos-centro"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardada = await almacen.porId(clubId, resultado.id);
    expect(guardada?.jugadores).toEqual([
      {
        personaId: "p-ana",
        divisionAnioId: "da-m17",
        posicionesQueCorresponden: ["pos-wing", "pos-centro"],
      },
      {
        personaId: "p-leo",
        divisionAnioId: "da-m19",
        posicionesQueCorresponden: ["pos-wing"],
      },
    ]);
    expect(guardada?.jugadores[0]).not.toHaveProperty("principal");
  });

  it("si el mismo jugador está en dos divisiones, le llega en cada una", async () => {
    const { almacen } = mundo();
    const original = almacen.plantelActualConPosiciones.bind(almacen);
    almacen.plantelActualConPosiciones = async (club, divisionAnioId, deporteId, anio) => {
      const filas = await original(club, divisionAnioId, deporteId, anio);
      if (divisionAnioId !== "da-m19") return filas;
      return [
        ...filas,
        {
          personaId: "p-ana",
          divisionAnioId: "da-m19",
          nombre: "Ana Pérez",
          divisionNombre: "M19",
          posicionesIds: ["pos-wing", "pos-centro"],
          deporteId,
        },
      ];
    };
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardada = await almacen.porId(clubId, resultado.id);
    expect(guardada?.jugadores).toEqual([
      {
        personaId: "p-ana",
        divisionAnioId: "da-m17",
        posicionesQueCorresponden: ["pos-wing"],
      },
      {
        personaId: "p-leo",
        divisionAnioId: "da-m19",
        posicionesQueCorresponden: ["pos-wing"],
      },
      {
        personaId: "p-ana",
        divisionAnioId: "da-m19",
        posicionesQueCorresponden: ["pos-wing"],
      },
    ]);
  });

  it("no guarda si una división elegida no tiene jugadores con esas posiciones", async () => {
    const { almacen, rutinas } = mundo();
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-apertura"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error:
        "M19 no tiene jugadores con esas posiciones de juego. La rutina no se guarda vacía.",
    });
    expect(rutinas).toEqual([]);
  });

  it("no alcanza a un jugador excluido ni a una división archivada", async () => {
    const { almacen } = mundo({
      excluidos: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
    });
    const excluida = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(excluida).toEqual({
      ok: false,
      error:
        "M17 no tiene jugadores con esas posiciones de juego. La rutina no se guarda vacía.",
    });

    const { almacen: otro } = mundo({ archivadas: ["da-m17"] });
    const archivada = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      otro,
    );
    expect(archivada).toEqual({
      ok: false,
      error: "Cada división tiene que ser del año en curso y no estar archivada.",
    });
  });

  it("rechaza divisiones de otro año o de otro deporte, y una posición que no es de ese deporte", async () => {
    const { almacen } = mundo();
    const otroAnio = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso: 2025,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(otroAnio).toEqual({
      ok: false,
      error: "Cada división tiene que ser del año en curso y no estar archivada.",
    });

    const mixto = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-hockey"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(mixto).toEqual({
      ok: false,
      error: "Las divisiones de la rutina tienen que ser del mismo deporte.",
    });

    const ajena = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-delantero"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(ajena).toEqual({
      ok: false,
      error: "Cada posición de juego tiene que ser del deporte de esas divisiones.",
    });
  });

  it("permite asociar una actividad a un contenido del club o dejarla sin contenido", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17"],
        posicionesIds: ["pos-wing"],
        cuerpo: {
          objetivos: ["Mejorar el pase"],
          filas: [
            { ...cuerpo.filas[0]!, contenidoId: "cont-1" },
            { ...cuerpo.filas[0]!, actividad: "Sin video", contenidoId: null },
          ],
        },
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardada = await almacen.porId(clubId, resultado.id);
    expect(guardada?.cuerpo.filas.map((f) => f.contenidoId)).toEqual(["cont-1", null]);
  });

  it("pide gestionar_plan en cada división-año alcanzada, o a nivel club", async () => {
    const { almacen } = mundo();
    const parcial = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: entrenadorM17,
      },
      almacen,
    );
    expect(parcial).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });

    const sinPermisoAunqueVacia = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-apertura"],
        cuerpo,
        efectivos: entrenadorM17,
      },
      almacen,
    );
    expect(sinPermisoAunqueVacia).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });

    const ambas = await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: entrenadorAmbas,
      },
      almacen,
    );
    expect(ambas.ok).toBe(true);
  });
});

describe("rutinasPorPosicionDelClub", () => {
  it("lista las rutinas que la persona puede ver en todas las divisiones-año alcanzadas", async () => {
    const { almacen } = mundo();
    await guardarRutinaPorPosicionDeJuego(
      {
        clubId,
        anioEnCurso,
        divisionAnioIds: ["da-m17", "da-m19"],
        posicionesIds: ["pos-wing"],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(await rutinasPorPosicionDelClub({ clubId, efectivos: entrenadorM17 }, almacen)).toEqual(
      [],
    );
    const visibles = await rutinasPorPosicionDelClub(
      { clubId, efectivos: entrenadorAmbas },
      almacen,
    );
    expect(visibles).toHaveLength(1);
    expect(visibles[0]?.jugadores).toHaveLength(2);
  });
});
