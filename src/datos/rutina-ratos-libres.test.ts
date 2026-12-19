import { describe, expect, it } from "vitest";
import { resolverPermisosEfectivos } from "@/dominio/permisos-efectivos";
import type { CuerpoPlanInput } from "@/dominio/plan-del-dia";
import {
  guardarRutinaRatosLibres,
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

function mundo() {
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
  const rutinas: RutinaRatosLibresPersistida[] = [];
  let n = 0;

  const almacen: AlmacenRutinaRatosLibres = {
    async jugadorEnPlantelDelAnio(club, personaId, divisionAnioId, anio) {
      return (
        plantel.find(
          (j) =>
            j.clubId === club &&
            j.personaId === personaId &&
            j.divisionAnioId === divisionAnioId &&
            j.anio === anio,
        ) ?? null
      );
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
});
