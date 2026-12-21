import { describe, expect, it } from "vitest";
import type { SesionApp } from "@/dominio/permisos";
import {
  MENSAJE_DIVISION_ANIO_SIMULACION,
  MENSAJE_SIN_ROLES_SIMULACION,
  parsearCookieSimulacion,
  resumenSimulacion,
} from "@/dominio/simulacion";
import {
  MENSAJE_SOLO_SUPER_ADMIN_SIMULAR,
  activarSimulacionPersona,
  activarSimulacionRoles,
  errorSiNoPuedeSimular,
  salirDeSimulacion,
  type JarSimulacion,
  type PersonaParaSimular,
  type RolCatalogoSimulacion,
} from "./simulacion";

const clubId = "club-1";

function sesion(esSuperAdmin: boolean): SesionApp {
  return {
    usuarioId: "u-1",
    email: "sa@ejemplo.com",
    nombre: "SA",
    esSuperAdmin,
    membresias: [],
  };
}

function jarMemoria(): JarSimulacion & { valor: string | null } {
  const jar = {
    valor: null as string | null,
    get() {
      return jar.valor;
    },
    set(valor: string) {
      jar.valor = valor;
    },
    clear() {
      jar.valor = null;
    },
  };
  return jar;
}

const entrenador: RolCatalogoSimulacion = {
  id: "rol-ent",
  nombre: "Entrenador",
  alcance: "division_anio",
  permisos: ["entrenamientos.tomar_asistencia", "deportes.ver"],
  fijo: false,
};

const secretaria: RolCatalogoSimulacion = {
  id: "rol-sec",
  nombre: "Secretaría",
  alcance: "club",
  permisos: ["personas.ver", "club.ver"],
  fijo: false,
};

const ana: PersonaParaSimular = {
  id: "p-ana",
  apellido: "Gómez",
  nombre: "Ana",
  rolesActivos: [
    {
      rolId: "rol-mgr",
      nombre: "Manager",
      alcance: "division_anio",
      divisionAnioId: "da-m18",
      deporteId: null,
      actividadId: null,
      etiquetaDivisionAnio: "M18 2026",
      permisos: ["divisiones_anio.gestionar_jugadores"],
    },
  ],
};

describe("errorSiNoPuedeSimular", () => {
  it("rechaza si no hay sesión", () => {
    expect(errorSiNoPuedeSimular(null)).toMatch(/ingresar/i);
  });

  it("rechaza a un usuario común (no Super Admin)", () => {
    expect(errorSiNoPuedeSimular(sesion(false))).toBe(
      MENSAJE_SOLO_SUPER_ADMIN_SIMULAR,
    );
  });

  it("permite al Super Admin real", () => {
    expect(errorSiNoPuedeSimular(sesion(true))).toBeNull();
  });
});

describe("activarSimulacionPersona", () => {
  it("rechaza a un usuario común y no escribe la cookie", async () => {
    const jar = jarMemoria();
    const r = await activarSimulacionPersona(
      {
        sesion: sesion(false),
        clubId,
        persona: ana,
      },
      jar,
    );
    expect(r).toEqual({ ok: false, error: MENSAJE_SOLO_SUPER_ADMIN_SIMULAR });
    expect(jar.valor).toBeNull();
  });

  it("guarda la simulación de la persona en la cookie de sesión", async () => {
    const jar = jarMemoria();
    const r = await activarSimulacionPersona(
      {
        sesion: sesion(true),
        clubId,
        persona: ana,
      },
      jar,
    );
    expect(r).toEqual({ ok: true });
    const estado = parsearCookieSimulacion(jar.valor, clubId);
    expect(estado?.modo).toBe("persona");
    expect(estado?.personaId).toBe("p-ana");
    expect(resumenSimulacion(estado!)).toBe(
      "Gómez, Ana · Manager (M18 2026)",
    );
  });
});

describe("activarSimulacionRoles", () => {
  it("rechaza sin roles o sin DA cuando hace falta", async () => {
    const jar = jarMemoria();
    expect(
      await activarSimulacionRoles(
        { sesion: sesion(true), clubId, selecciones: [], etiquetasDa: {} },
        jar,
      ),
    ).toEqual({ ok: false, error: MENSAJE_SIN_ROLES_SIMULACION });

    expect(
      await activarSimulacionRoles(
        {
          sesion: sesion(true),
          clubId,
          selecciones: [{ rol: entrenador, divisionAnioIds: [] }],
          etiquetasDa: {},
        },
        jar,
      ),
    ).toEqual({ ok: false, error: MENSAJE_DIVISION_ANIO_SIMULACION });
    expect(jar.valor).toBeNull();
  });

  it("guarda la combinación Manager + Secretaría", async () => {
    const jar = jarMemoria();
    const manager: RolCatalogoSimulacion = {
      id: "rol-mgr",
      nombre: "Manager",
      alcance: "division_anio",
      permisos: ["divisiones_anio.gestionar_jugadores"],
      fijo: false,
    };
    const r = await activarSimulacionRoles(
      {
        sesion: sesion(true),
        clubId,
        selecciones: [
          { rol: manager, divisionAnioIds: ["da-m18"] },
          { rol: secretaria, divisionAnioIds: [] },
        ],
        etiquetasDa: { "da-m18": "M18 2026" },
      },
      jar,
    );
    expect(r).toEqual({ ok: true });
    const estado = parsearCookieSimulacion(jar.valor, clubId);
    expect(resumenSimulacion(estado!)).toBe(
      "Manager + Secretaría (M18 2026)",
    );
  });
});

describe("salirDeSimulacion", () => {
  it("limpia la cookie aunque no sea Super Admin (salir es seguro)", async () => {
    const jar = jarMemoria();
    jar.set("lo-que-sea");
    const r = await salirDeSimulacion({ sesion: sesion(false) }, jar);
    expect(r).toEqual({ ok: true });
    expect(jar.valor).toBeNull();
  });
});
