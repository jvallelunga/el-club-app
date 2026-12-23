import { describe, expect, it } from "vitest";
import { todosLosCodigosDePermiso } from "./catalogo-permisos";
import type { SesionApp } from "./permisos";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "./permisos-efectivos";
import {
  administraRolesDelClub,
  pestanasDeEntrenamiento,
  pestanasDelClub,
  seccionesNavDelClub,
  veTodasLasPersonas,
} from "./secciones-del-club";

const SLUG = "club-norte";

function con(permisos: readonly string[], parcial: Partial<RolActivoParaPermisos> = {}) {
  return resolverPermisosEfectivos({
    esSuperAdmin: false,
    rolesActivos: [
      {
        alcance: "club",
        permisos: [...permisos],
        divisionAnioId: null,
        alta: "2026-01-01",
        baja: null,
        ...parcial,
      },
    ],
  });
}

const enM17 = (permisos: readonly string[]) =>
  con(permisos, { alcance: "division_anio", divisionAnioId: "da-m17-2026" });

const sesion = (parcial: Partial<SesionApp> = {}): SesionApp => ({
  usuarioId: "u1",
  nombre: "Usuaria de prueba",
  email: "usuaria@example.com",
  fotoUrl: null,
  esSuperAdmin: false,
  membresias: [],
  ...parcial,
});

describe("seccionesNavDelClub", () => {
  it("el Admin ve las seis secciones, con Club al final", () => {
    expect(seccionesNavDelClub(con(todosLosCodigosDePermiso()), true)).toEqual([
      "inicio",
      "deportes-club",
      "entrenamiento",
      "torneos",
      "personas",
      "club",
    ]);
  });

  it("un Entrenador ve solo Inicio y Deportes", () => {
    const efectivos = enM17([
      "deportes.ver",
      "personas.ver",
      "divisiones_anio.ver",
      "entrenamientos.ver",
    ]);
    expect(seccionesNavDelClub(efectivos, false)).toEqual(["inicio", "deportes-club"]);
  });

  it("Entrenamiento aparece con cualquiera de sus pestañas, en cualquier alcance", () => {
    expect(seccionesNavDelClub(enM17(["entrenamientos.ver_plan"]), false)).toContain("entrenamiento");
    expect(seccionesNavDelClub(enM17(["entrenamientos.ver_contenidos"]), false)).toContain(
      "entrenamiento",
    );
    expect(seccionesNavDelClub(enM17(["entrenamientos.ver"]), false)).not.toContain("entrenamiento");
  });

  it("Personas aparece con lesiones.ver aunque no pueda ver la lista completa", () => {
    const efectivos = enM17(["lesiones.ver"]);
    expect(veTodasLasPersonas(efectivos)).toBe(false);
    expect(seccionesNavDelClub(efectivos, false)).toEqual(["inicio", "personas"]);
  });

  it("los permisos solo-club abren su sección aunque el rol sea de deporte", () => {
    const deporte = (codigo: string) => con([codigo], { alcance: "deporte_club", deporteId: "rugby" });
    expect(seccionesNavDelClub(deporte("club.editar"), false)).toContain("club");
    expect(seccionesNavDelClub(deporte("personas.crear_editar"), false)).toContain("personas");
    expect(seccionesNavDelClub(deporte("roles.asignar_revocar"), false)).toContain("personas");
  });

  it("Club aparece con cualquiera de sus pestañas", () => {
    expect(seccionesNavDelClub(con(["club.ver"]), false)).toContain("club");
    expect(seccionesNavDelClub(con(["roles.ver"]), false)).toContain("club");
    expect(seccionesNavDelClub(con(["personas.ver"]), true)).toContain("club");
    expect(seccionesNavDelClub(con(["personas.ver"]), false)).not.toContain("club");
  });
});

describe("pestanasDeEntrenamiento", () => {
  it("van en orden Planes, Rutinas, Contenidos", () => {
    const efectivos = con(["entrenamientos.ver_contenidos", "entrenamientos.ver_plan"]);
    expect(pestanasDeEntrenamiento(SLUG, efectivos)).toEqual([
      { clave: "planes", etiqueta: "Planes", href: "/c/club-norte/entrenamiento/planes" },
      { clave: "rutinas", etiqueta: "Rutinas", href: "/c/club-norte/entrenamiento/rutinas" },
      { clave: "contenidos", etiqueta: "Contenidos", href: "/c/club-norte/entrenamiento/contenidos" },
    ]);
  });

  it("la primera habilitada es Contenidos sin permiso de planes", () => {
    const efectivos = con(["entrenamientos.ver_contenidos"]);
    expect(pestanasDeEntrenamiento(SLUG, efectivos).map((p) => p.clave)).toEqual(["contenidos"]);
  });
});

describe("pestanasDelClub", () => {
  it("van en orden General, Sedes, Accesos", () => {
    expect(pestanasDelClub(SLUG, con(["roles.ver", "club.ver"]), false)).toEqual([
      { clave: "general", etiqueta: "General", href: "/c/club-norte/club/general" },
      { clave: "sedes", etiqueta: "Sedes", href: "/c/club-norte/club/sedes" },
      { clave: "accesos", etiqueta: "Accesos", href: "/c/club-norte/club/accesos" },
    ]);
  });

  it("con roles.ver o administrando roles alcanza para entrar a Accesos", () => {
    expect(pestanasDelClub(SLUG, con(["roles.ver"]), false).map((p) => p.clave)).toEqual(["accesos"]);
    expect(pestanasDelClub(SLUG, con([]), true).map((p) => p.clave)).toEqual(["accesos"]);
    expect(pestanasDelClub(SLUG, con([]), false)).toEqual([]);
  });
});

describe("administraRolesDelClub", () => {
  const base = { clubId: "c1", simulando: false };

  it("lo hacen el Super Admin y el Admin del club", () => {
    const efectivos = con([]);
    expect(
      administraRolesDelClub({ ...base, efectivos, sesion: sesion({ esSuperAdmin: true }) }),
    ).toBe(true);
    expect(administraRolesDelClub({ ...base, efectivos, sesion: sesion() })).toBe(false);
  });

  it("al simular, solo si lo simulado es un Admin", () => {
    const superAdmin = sesion({ esSuperAdmin: true });
    expect(
      administraRolesDelClub({
        ...base,
        simulando: true,
        sesion: superAdmin,
        efectivos: con(["roles.ver", "club.ver"]),
      }),
    ).toBe(false);
    expect(
      administraRolesDelClub({
        ...base,
        simulando: true,
        sesion: superAdmin,
        efectivos: con(todosLosCodigosDePermiso()),
      }),
    ).toBe(true);
  });
});
