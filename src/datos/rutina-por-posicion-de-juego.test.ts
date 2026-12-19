import { describe, expect, it } from "vitest";
import {
  MENSAJE_SIN_PERMISO,
  resolverPermisosEfectivos,
} from "@/dominio/permisos-efectivos";
import type { CuerpoPlanInput } from "@/dominio/plan-del-dia";
import {
  guardarRutinaPorPosicionDeJuego,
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
});
