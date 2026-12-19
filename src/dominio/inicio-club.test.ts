import { describe, expect, it } from "vitest";
import { permisosVacios, type PermisosEfectivos } from "./permisos-efectivos";
import {
  cantidadJugadoresUnicos,
  divisionesAnioParaJugadores,
  proximasSesionesDeLaSemana,
  textoCuandoSesion,
  type SesionParaInicio,
} from "./inicio-club";

function clubCon(...codigos: string[]): PermisosEfectivos {
  return { club: new Set(codigos), porDivisionAnio: new Map() };
}

function alcance(divisionAnioId: string, ...codigos: string[]): PermisosEfectivos {
  return {
    club: new Set(),
    porDivisionAnio: new Map([[divisionAnioId, new Set(codigos)]]),
  };
}

const sesiones: SesionParaInicio[] = [
  {
    id: "pasada",
    divisionAnioId: "da-m16",
    divisionId: "m16",
    deporteId: "rugby",
    divisionNombre: "M16",
    fecha: "2026-12-18",
    horaInicio: "10:00",
    horaFin: "11:30",
    lugar: "Cancha 1",
    suspendida: false,
  },
  {
    id: "hoy",
    divisionAnioId: "da-m16",
    divisionId: "m16",
    deporteId: "rugby",
    divisionNombre: "M16",
    fecha: "2026-12-18",
    horaInicio: "18:00",
    horaFin: "19:30",
    lugar: "Cancha 1",
    suspendida: false,
  },
  {
    id: "manana",
    divisionAnioId: "da-m18",
    divisionId: "m18",
    deporteId: "rugby",
    divisionNombre: "M18",
    fecha: "2026-12-19",
    horaInicio: "19:30",
    horaFin: "21:00",
    lugar: "Cancha 2",
    suspendida: false,
  },
  {
    id: "suspendida",
    divisionAnioId: "da-m18",
    divisionId: "m18",
    deporteId: "rugby",
    divisionNombre: "M18",
    fecha: "2026-12-20",
    horaInicio: "10:00",
    horaFin: "11:30",
    lugar: "Cancha 1",
    suspendida: true,
  },
  {
    id: "proxima-semana",
    divisionAnioId: "da-sup",
    divisionId: "sup",
    deporteId: "rugby",
    divisionNombre: "Plantel superior",
    fecha: "2026-12-21",
    horaInicio: "10:00",
    horaFin: "12:00",
    lugar: "Cancha 1",
    suspendida: false,
  },
];

describe("próximas sesiones de la semana", () => {
  it("deja las que todavía no terminaron, de hoy al domingo, sin las suspendidas", () => {
    const proximas = proximasSesionesDeLaSemana(sesiones, {
      fecha: "2026-12-18",
      hora: "12:00",
    });

    expect(proximas.map((sesion) => sesion.id)).toEqual(["hoy", "manana"]);
  });

  it("el domingo no arrastra sesiones de la semana siguiente", () => {
    const proximas = proximasSesionesDeLaSemana(sesiones, {
      fecha: "2026-12-20",
      hora: "08:00",
    });

    expect(proximas.map((sesion) => sesion.id)).toEqual([]);
  });
});

describe("cuándo se lee una sesión", () => {
  it("dice hoy, mañana o el día corto, con la hora de inicio", () => {
    expect(textoCuandoSesion("2026-12-18", "18:00", "2026-12-18")).toBe("Hoy 18:00");
    expect(textoCuandoSesion("2026-12-19", "19:30", "2026-12-18")).toBe("Mañana 19:30");
    expect(textoCuandoSesion("2026-12-20", "10:00", "2026-12-18")).toBe("Dom 10:00");
  });
});

describe("jugadores del inicio", () => {
  it("cuenta cada persona una vez en el año, aunque esté en dos planteles", () => {
    expect(
      cantidadJugadoresUnicos(
        [
          { personaId: "a", divisionAnioId: "da-m16", anio: 2026 },
          { personaId: "a", divisionAnioId: "da-m18", anio: 2026 },
          { personaId: "b", divisionAnioId: "da-m16", anio: 2026 },
          { personaId: "c", divisionAnioId: "da-m16", anio: 2025 },
        ],
        2026,
        null,
      ),
    ).toBe(2);
  });

  it("acota a las división-año que el usuario puede ver", () => {
    expect(
      cantidadJugadoresUnicos(
        [
          { personaId: "a", divisionAnioId: "da-m16", anio: 2026 },
          { personaId: "b", divisionAnioId: "da-m18", anio: 2026 },
        ],
        2026,
        new Set(["da-m16"]),
      ),
    ).toBe(1);
  });

  it("ve todos los planteles si el permiso es de club", () => {
    expect(divisionesAnioParaJugadores(clubCon("deportes.ver"))).toBeNull();
  });

  it("ve solo sus división-año si el permiso es de alcance", () => {
    expect([...divisionesAnioParaJugadores(alcance("da-m16", "entrenamientos.ver"))!]).toEqual([
      "da-m16",
    ]);
  });

  it("no muestra el conteo si no puede ver deportes", () => {
    expect(divisionesAnioParaJugadores(permisosVacios())).toEqual(new Set());
  });
});
