import { describe, expect, it } from "vitest";
import {
  MENSAJE_SIN_PERMISO,
  resolverPermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import type { CuerpoPlanInput } from "@/dominio/plan-del-dia";
import {
  guardarRutinaRatosLibres,
  rutinasDelClub,
  type AlmacenRutinaRatosLibres,
  type JugadorEnPlantelDelAnio,
  type RutinaRatosLibresPersistida,
} from "./rutina-ratos-libres";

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
}) {
  const plantel: JugadorEnPlantelDelAnio[] = [
    {
      personaId: "p-ana",
      divisionAnioId: "da-m17",
      clubId,
      anio: 2026,
      nombre: "Ana Pérez",
      divisionNombre: "M17",
    },
    {
      personaId: "p-leo",
      divisionAnioId: "da-m19",
      clubId,
      anio: 2026,
      nombre: "Leo Díaz",
      divisionNombre: "M19",
    },
  ];
  const excluidos = opciones?.excluidos ?? [];
  const rutinas: RutinaRatosLibresPersistida[] = [];
  let n = 0;

  const almacen: AlmacenRutinaRatosLibres = {
    async jugadorEnPlantelDelAnio(club, personaId, divisionAnioId, anio) {
      const enPlantel =
        plantel.find(
          (j) =>
            j.clubId === club &&
            j.personaId === personaId &&
            j.divisionAnioId === divisionAnioId &&
            j.anio === anio,
        ) ?? null;
      if (!enPlantel) return null;
      const excluido = excluidos.some(
        (fila) => fila.personaId === personaId && fila.divisionAnioId === divisionAnioId,
      );
      if (excluido) return null;
      return enPlantel;
    },
    async contenidoEsDelClub(club, contenidoId) {
      return club === clubId && contenidoId === "cont-1";
    },
    async crear(rutina) {
      n += 1;
      const id = `rutina-${n}`;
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

describe("guardarRutinaRatosLibres", () => {
  it("guarda una rutina de un jugador con el cuerpo del plan y sin fecha ni sesión", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardada = await almacen.porId(clubId, resultado.id);
    expect(guardada?.jugadores).toEqual([
      { personaId: "p-ana", divisionAnioId: "da-m17" },
    ]);
    expect(guardada?.cuerpo.objetivos).toEqual(["Mejorar el pase"]);
    expect(guardada).not.toHaveProperty("fecha");
    expect(guardada).not.toHaveProperty("vinculos");
    expect(guardada).not.toHaveProperty("sesionId");
  });

  it("guarda jugadores de varias divisiones y no reutiliza ese grupo en la siguiente rutina", async () => {
    const { almacen } = mundo();
    const primera = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [
          { personaId: "p-ana", divisionAnioId: "da-m17" },
          { personaId: "p-leo", divisionAnioId: "da-m19" },
        ],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(primera.ok).toBe(true);
    const segunda = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [{ personaId: "p-leo", divisionAnioId: "da-m19" }],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(segunda.ok).toBe(true);
    if (!primera.ok || !segunda.ok) return;
    const a = await almacen.porId(clubId, primera.id);
    const b = await almacen.porId(clubId, segunda.id);
    expect(a?.jugadores).toEqual([
      { personaId: "p-ana", divisionAnioId: "da-m17" },
      { personaId: "p-leo", divisionAnioId: "da-m19" },
    ]);
    expect(b?.jugadores).toEqual([{ personaId: "p-leo", divisionAnioId: "da-m19" }]);
  });

  it("rechaza un jugador que no está en el plantel del año en curso", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso: 2025,
        jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "Cada jugador tiene que estar en el plantel del año en curso de su división.",
    });
  });

  it("rechaza un jugador excluido del plantel del año en curso", async () => {
    const { almacen } = mundo({
      excluidos: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
    });
    const resultado = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "Cada jugador tiene que estar en el plantel del año en curso de su división.",
    });
  });

  it("permite asociar una actividad a un contenido del club o dejarla sin contenido", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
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

  it("rechaza un contenido que no es del club", async () => {
    const { almacen } = mundo();
    const resultado = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [{ personaId: "p-ana", divisionAnioId: "da-m17" }],
        cuerpo: {
          objetivos: ["Mejorar el pase"],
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

  it("pide gestionar_plan en cada división-año de los jugadores, o a nivel club", async () => {
    const { almacen } = mundo();
    const parcial = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [
          { personaId: "p-ana", divisionAnioId: "da-m17" },
          { personaId: "p-leo", divisionAnioId: "da-m19" },
        ],
        cuerpo,
        efectivos: entrenadorM17,
      },
      almacen,
    );
    expect(parcial).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });

    const ambas = await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [
          { personaId: "p-ana", divisionAnioId: "da-m17" },
          { personaId: "p-leo", divisionAnioId: "da-m19" },
        ],
        cuerpo,
        efectivos: entrenadorAmbas,
      },
      almacen,
    );
    expect(ambas.ok).toBe(true);
  });
});

describe("rutinasDelClub", () => {
  it("lista las rutinas que la persona puede ver en todas las divisiones-año de sus jugadores", async () => {
    const { almacen } = mundo();
    await guardarRutinaRatosLibres(
      {
        clubId,
        anioEnCurso,
        jugadores: [
          { personaId: "p-ana", divisionAnioId: "da-m17" },
          { personaId: "p-leo", divisionAnioId: "da-m19" },
        ],
        cuerpo,
        efectivos: admin,
      },
      almacen,
    );
    expect(await rutinasDelClub({ clubId, efectivos: entrenadorM17 }, almacen)).toEqual([]);
    const visibles = await rutinasDelClub({ clubId, efectivos: entrenadorAmbas }, almacen);
    expect(visibles).toHaveLength(1);
    expect(visibles[0]?.jugadores).toHaveLength(2);
  });
});

