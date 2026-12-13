import { describe, expect, it } from "vitest";
import {
  resolverPermisosEfectivos,
  tienePermiso,
} from "./permisos-efectivos";
import {
  armarRolesDeSimulacion,
  filtrarPersonasPorBusqueda,
  parsearCookieSimulacion,
  resumenSimulacion,
  serializarCookieSimulacion,
  textoRolActivoParaLista,
  validarSimulacionRoles,
  type EstadoSimulacion,
  type RolParaSimular,
} from "./simulacion";

const M17 = "da-m17-2026";
const M19 = "da-m19-2026";

const entrenador: RolParaSimular = {
  id: "rol-ent",
  nombre: "Entrenador",
  alcance: "division_anio",
  permisos: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "entrenamientos.tomar_asistencia",
  ],
};

const manager: RolParaSimular = {
  id: "rol-mgr",
  nombre: "Manager",
  alcance: "division_anio",
  permisos: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "divisiones_anio.gestionar_jugadores",
    "entrenamientos.tomar_asistencia",
  ],
};

const secretaria: RolParaSimular = {
  id: "rol-sec",
  nombre: "Secretaría",
  alcance: "club",
  permisos: ["club.ver", "personas.ver", "personas.crear_editar"],
};

const adminClub: RolParaSimular = {
  id: "rol-admin",
  nombre: "Admin de Club",
  alcance: "club",
  permisos: ["club.ver", "club.editar", "sedes.ver", "personas.ver", "roles.ver"],
};

describe("resumenSimulacion", () => {
  it("resume una persona con sus roles y divisiones-año", () => {
    const estado: EstadoSimulacion = {
      clubId: "club-1",
      modo: "persona",
      personaId: "p-ana",
      etiquetaPersona: "Gómez, Ana",
      roles: [
        {
          nombre: "Manager",
          alcance: "division_anio",
          etiquetaDivisionAnio: "M18 2026",
        },
      ],
    };
    expect(resumenSimulacion(estado)).toBe(
      "Gómez, Ana · Manager (M18 2026)",
    );
  });

  it("resume una combinación de roles con división-año", () => {
    const estado: EstadoSimulacion = {
      clubId: "club-1",
      modo: "roles",
      roles: [
        { nombre: "Manager", alcance: "division_anio", etiquetaDivisionAnio: "M18 2026" },
        { nombre: "Secretaría", alcance: "club", etiquetaDivisionAnio: null },
      ],
    };
    expect(resumenSimulacion(estado)).toBe(
      "Manager + Secretaría (M18 2026)",
    );
  });
});

describe("validarSimulacionRoles", () => {
  it("exige al menos un rol", () => {
    expect(validarSimulacionRoles([])).toMatch(/rol/i);
  });

  it("exige división-año para roles de alcance division_anio", () => {
    expect(
      validarSimulacionRoles([
        { rol: entrenador, divisionAnioIds: [] },
      ]),
    ).toMatch(/división-año|division-año/i);
  });

  it("acepta club sin división-año y division_anio con al menos una", () => {
    expect(
      validarSimulacionRoles([
        { rol: secretaria, divisionAnioIds: [] },
        { rol: entrenador, divisionAnioIds: [M17] },
      ]),
    ).toBeNull();
  });
});

describe("armarRolesDeSimulacion", () => {
  it("arma roles sintéticos vigentes para el resolvedor", () => {
    const roles = armarRolesDeSimulacion([
      { rol: entrenador, divisionAnioIds: [M17] },
      { rol: secretaria, divisionAnioIds: [] },
    ]);
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: roles,
    });
    expect(tienePermiso(efectivos, "club.ver")).toBe(true);
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M17)).toBe(
      true,
    );
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M19)).toBe(
      false,
    );
    expect(tienePermiso(efectivos, "club.editar")).toBe(false);
  });

  it("simula Admin de Club a nivel club (caso de prueba AC)", () => {
    const roles = armarRolesDeSimulacion([
      { rol: adminClub, divisionAnioIds: [] },
    ]);
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: true,
      rolesActivos: [],
      override: resolverPermisosEfectivos({
        esSuperAdmin: false,
        rolesActivos: roles,
      }),
    });
    expect(tienePermiso(efectivos, "club.editar")).toBe(true);
    expect(tienePermiso(efectivos, "roles.ver")).toBe(true);
  });

  it("simula Manager + Secretaría con DA (caso de prueba AC)", () => {
    const roles = armarRolesDeSimulacion([
      { rol: manager, divisionAnioIds: [M17] },
      { rol: secretaria, divisionAnioIds: [] },
    ]);
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: true,
      rolesActivos: [],
      override: resolverPermisosEfectivos({
        esSuperAdmin: false,
        rolesActivos: roles,
      }),
    });
    expect(tienePermiso(efectivos, "personas.crear_editar")).toBe(true);
    expect(tienePermiso(efectivos, "divisiones_anio.gestionar_jugadores", M17)).toBe(
      true,
    );
    expect(tienePermiso(efectivos, "divisiones_anio.gestionar_jugadores", M19)).toBe(
      false,
    );
  });
});

describe("filtrarPersonasPorBusqueda", () => {
  const personas = [
    { apellido: "Gómez", nombre: "Ana" },
    { apellido: "Ruiz", nombre: "Pedro" },
  ];

  it("filtra por apellido o nombre", () => {
    expect(filtrarPersonasPorBusqueda(personas, "gómez")).toEqual([
      personas[0],
    ]);
    expect(filtrarPersonasPorBusqueda(personas, "pedro")).toEqual([
      personas[1],
    ]);
  });

  it("sin texto devuelve todas", () => {
    expect(filtrarPersonasPorBusqueda(personas, "  ")).toEqual(personas);
  });
});

describe("textoRolActivoParaLista", () => {
  it("incluye la división-año cuando hay", () => {
    expect(
      textoRolActivoParaLista({
        nombre: "Entrenador",
        etiquetaDivisionAnio: "M17 2026",
      }),
    ).toBe("Entrenador (M17 2026)");
  });
});

describe("cookie de simulación", () => {
  it("serializa y parsea el estado por club", () => {
    const estado: EstadoSimulacion = {
      clubId: "club-1",
      modo: "persona",
      personaId: "p-ana",
      etiquetaPersona: "Gómez, Ana",
      roles: [
        {
          nombre: "Entrenador",
          alcance: "division_anio",
          etiquetaDivisionAnio: "M17 2026",
          rolId: "rol-ent",
          divisionAnioId: M17,
          permisos: entrenador.permisos,
        },
      ],
    };
    const raw = serializarCookieSimulacion(estado);
    expect(parsearCookieSimulacion(raw)).toEqual(estado);
  });

  it("devuelve null si el JSON es inválido", () => {
    expect(parsearCookieSimulacion("no-es-json")).toBeNull();
    expect(parsearCookieSimulacion("")).toBeNull();
  });

  it("devuelve null si el club no coincide (cambiar de club desactiva)", () => {
    const estado: EstadoSimulacion = {
      clubId: "club-1",
      modo: "roles",
      roles: [
        {
          nombre: "Secretaría",
          alcance: "club",
          etiquetaDivisionAnio: null,
          rolId: "rol-sec",
          divisionAnioId: null,
          permisos: secretaria.permisos,
        },
      ],
    };
    const raw = serializarCookieSimulacion(estado);
    expect(parsearCookieSimulacion(raw, "club-2")).toBeNull();
    expect(parsearCookieSimulacion(raw, "club-1")?.clubId).toBe("club-1");
  });
});
