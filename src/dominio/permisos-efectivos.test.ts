import { describe, expect, it } from "vitest";
import {
  errorSiNoTienePermiso,
  mensajeAccesoRestringido,
  resolverPermisosEfectivos,
  rolesParaUsuarioEnClub,
  seccionesNavDelClub,
  tienePermiso,
  type RolActivoParaPermisos,
} from "./permisos-efectivos";
import { todosLosCodigosDePermiso } from "./catalogo-permisos";

const M17 = "da-m17-2026";
const M19 = "da-m19-2026";

const entrenadorM17: RolActivoParaPermisos = {
  alcance: "division_anio",
  permisos: [
    "deportes.ver",
    "personas.ver",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "entrenamientos.tomar_asistencia",
  ],
  divisionAnioId: M17,
  alta: "2026-01-01",
  baja: null,
};

const adminClub: RolActivoParaPermisos = {
  alcance: "club",
  permisos: todosLosCodigosDePermiso(),
  divisionAnioId: null,
  alta: "2026-01-01",
  baja: null,
};

const secretaria: RolActivoParaPermisos = {
  alcance: "club",
  permisos: [
    "club.ver",
    "deportes.ver",
    "personas.ver",
    "personas.crear_editar",
    "personas.gestionar_membresia",
    "divisiones_anio.ver",
    "entrenamientos.ver",
    "roles.ver",
    "roles.habilitar_acceso",
  ],
  divisionAnioId: null,
  alta: "2026-01-01",
  baja: null,
};

describe("resolverPermisosEfectivos", () => {
  it("da al Super Admin todos los permisos del catálogo a nivel club", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: true,
      rolesActivos: [],
    });
    for (const codigo of todosLosCodigosDePermiso()) {
      expect(tienePermiso(efectivos, codigo)).toBe(true);
      expect(tienePermiso(efectivos, codigo, M17)).toBe(true);
    }
  });

  it("suma los permisos de varios roles activos del club", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [secretaria, entrenadorM17],
    });
    expect(tienePermiso(efectivos, "personas.crear_editar")).toBe(true);
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M17)).toBe(
      true,
    );
    expect(tienePermiso(efectivos, "roles.habilitar_acceso")).toBe(true);
  });

  it("un permiso de rol división-año solo aplica en esa división-año", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M17)).toBe(
      true,
    );
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M19)).toBe(
      false,
    );
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia")).toBe(false);
    expect(tienePermiso(efectivos, "club.editar")).toBe(false);
  });

  it("un rol de actividad aplica en todas las divisiones-año de esa actividad", () => {
    const infantil = "act-infantil";
    const m8 = "da-m8-2026";
    const m10 = "da-m10-2026";
    const hockey = "da-hockey-2026";
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "actividad",
          permisos: ["entrenamientos.tomar_asistencia"],
          divisionAnioId: null,
          actividadId: infantil,
          alta: "2026-01-01",
          baja: null,
        },
      ],
      divisionesAnio: [
        { id: m8, actividadId: infantil, deporteId: "rugby" },
        { id: m10, actividadId: infantil, deporteId: "rugby" },
        { id: hockey, actividadId: "act-hockey", deporteId: "hockey" },
      ],
    });
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", m8)).toBe(
      true,
    );
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", m10)).toBe(
      true,
    );
    expect(
      tienePermiso(efectivos, "entrenamientos.tomar_asistencia", hockey),
    ).toBe(false);
  });

  it("un rol de deporte del club aplica en las actividades de ese deporte y sus divisiones-año", () => {
    const m8 = "da-m8-2026";
    const m18 = "da-m18-2026";
    const hockey = "da-hockey-2026";
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "deporte_club",
          permisos: ["divisiones_anio.gestionar_jugadores"],
          divisionAnioId: null,
          deporteId: "rugby",
          alta: "2026-01-01",
          baja: null,
        },
      ],
      divisionesAnio: [
        { id: m8, actividadId: "act-infantil", deporteId: "rugby" },
        { id: m18, actividadId: "act-juvenil", deporteId: "rugby" },
        { id: hockey, actividadId: "act-hockey", deporteId: "hockey" },
      ],
    });
    expect(
      tienePermiso(efectivos, "divisiones_anio.gestionar_jugadores", m8),
    ).toBe(true);
    expect(
      tienePermiso(efectivos, "divisiones_anio.gestionar_jugadores", m18),
    ).toBe(true);
    expect(
      tienePermiso(efectivos, "divisiones_anio.gestionar_jugadores", hockey),
    ).toBe(false);
  });

  it("un permiso solo del club en un rol de deporte o actividad vale en todo el club", () => {
    const rugby = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "deporte_club",
          permisos: ["torneos.gestionar", "deportes.ver"],
          divisionAnioId: null,
          deporteId: "rugby",
          alta: "2026-01-01",
          baja: null,
        },
      ],
      divisionesAnio: [
        { id: M17, actividadId: "act-juvenil", deporteId: "rugby" },
      ],
    });
    expect(tienePermiso(rugby, "torneos.gestionar")).toBe(true);
    expect(tienePermiso(rugby, "deportes.ver")).toBe(false);
    expect(tienePermiso(rugby, "deportes.ver", M17)).toBe(true);

    const actividad = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "actividad",
          permisos: ["club.editar"],
          divisionAnioId: null,
          actividadId: "act-infantil",
          alta: "2026-01-01",
          baja: null,
        },
      ],
    });
    expect(tienePermiso(actividad, "club.editar")).toBe(true);
  });

  it("suma los permisos de roles de distintos niveles", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "actividad",
          permisos: ["entrenamientos.tomar_asistencia"],
          divisionAnioId: null,
          actividadId: "act-infantil",
          alta: "2026-01-01",
          baja: null,
        },
        secretaria,
      ],
      divisionesAnio: [
        { id: "da-m8-2026", actividadId: "act-infantil", deporteId: "rugby" },
      ],
    });
    expect(tienePermiso(efectivos, "personas.crear_editar")).toBe(true);
    expect(
      tienePermiso(efectivos, "entrenamientos.tomar_asistencia", "da-m8-2026"),
    ).toBe(true);
  });

  it("un permiso de rol club aplica en todo el club y en cualquier división-año", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [adminClub],
    });
    expect(tienePermiso(efectivos, "club.editar")).toBe(true);
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M19)).toBe(
      true,
    );
  });

  it("ignora roles revocados o aún no vigentes", () => {
    const revocado: RolActivoParaPermisos = {
      ...entrenadorM17,
      baja: "2026-06-01",
    };
    const futuro: RolActivoParaPermisos = {
      ...secretaria,
      alta: "2027-01-01",
      baja: null,
    };
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [revocado, futuro],
      hoy: "2026-12-13",
    });
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M17)).toBe(
      false,
    );
    expect(tienePermiso(efectivos, "personas.crear_editar")).toBe(false);
  });

  it("permite sustituir los permisos efectivos (gancho para simulación)", () => {
    const reales = resolverPermisosEfectivos({
      esSuperAdmin: true,
      rolesActivos: [],
    });
    const simulados = resolverPermisosEfectivos({
      esSuperAdmin: true,
      rolesActivos: [],
      override: resolverPermisosEfectivos({
        esSuperAdmin: false,
        rolesActivos: [entrenadorM17],
      }),
    });
    expect(tienePermiso(reales, "club.editar")).toBe(true);
    expect(tienePermiso(simulados, "club.editar")).toBe(false);
    expect(tienePermiso(simulados, "entrenamientos.tomar_asistencia", M17)).toBe(
      true,
    );
  });
});

describe("errorSiNoTienePermiso", () => {
  it("devuelve null si tiene el permiso", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [secretaria],
    });
    expect(errorSiNoTienePermiso(efectivos, "personas.ver")).toBeNull();
  });

  it("devuelve un mensaje limpio si no lo tiene", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(errorSiNoTienePermiso(efectivos, "club.editar")).toBe(
      "No tenés permiso para esta acción.",
    );
  });
});

describe("mensajeAccesoRestringido", () => {
  it("nombra la sección y el club genérico", () => {
    expect(
      mensajeAccesoRestringido({
        seccion: "Sedes e instalaciones",
        nombreClub: "Club Atlético Ejemplo",
      }),
    ).toBe(
      "No tenés permiso para ver «Sedes e instalaciones» en Club Atlético Ejemplo.",
    );
  });
});

describe("rolesParaUsuarioEnClub + Admin histórico", () => {
  it("el Admin por club_miembro conserva todos los permisos del seed", () => {
    const roles = rolesParaUsuarioEnClub({
      esAdminMiembro: true,
      asignaciones: [],
    });
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: roles,
    });
    for (const codigo of todosLosCodigosDePermiso()) {
      expect(tienePermiso(efectivos, codigo)).toBe(true);
    }
  });

  it("sin membresía admin solo cuenta las asignaciones de la Persona", () => {
    const roles = rolesParaUsuarioEnClub({
      esAdminMiembro: false,
      asignaciones: [entrenadorM17],
    });
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: roles,
    });
    expect(tienePermiso(efectivos, "club.editar")).toBe(false);
    expect(tienePermiso(efectivos, "entrenamientos.tomar_asistencia", M17)).toBe(
      true,
    );
  });
});

describe("seccionesNavDelClub", () => {
  it("el Admin ve todas las secciones del panel", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [adminClub],
    });
    expect(seccionesNavDelClub(efectivos)).toEqual([
      "inicio",
      "club",
      "sedes",
      "deportes-club",
      "torneos",
      "contenidos",
      "planes",
      "rutinas",
      "personas",
      "lesiones",
      "admins",
    ]);
  });

  it("Planes del día aparece con ver_plan en cualquier alcance y no sin él", () => {
    const conVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        { ...entrenadorM17, permisos: [...entrenadorM17.permisos, "entrenamientos.ver_plan"] },
      ],
    });
    expect(seccionesNavDelClub(conVer)).toContain("planes");
    expect(seccionesNavDelClub(conVer)).toContain("rutinas");
    const sinVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(seccionesNavDelClub(sinVer)).not.toContain("planes");
    expect(seccionesNavDelClub(sinVer)).not.toContain("rutinas");
  });

  it("Contenidos aparece con ver_contenidos en cualquier alcance y no sin él", () => {
    const conVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        { ...entrenadorM17, permisos: [...entrenadorM17.permisos, "entrenamientos.ver_contenidos"] },
      ],
    });
    expect(seccionesNavDelClub(conVer)).toContain("contenidos");
    const sinVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(seccionesNavDelClub(sinVer)).not.toContain("contenidos");
  });

  it("Lesionados activos aparece con lesiones.ver en cualquier alcance y no sin él", () => {
    const conVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [{ ...entrenadorM17, permisos: [...entrenadorM17.permisos, "lesiones.ver"] }],
    });
    expect(seccionesNavDelClub(conVer)).toContain("lesiones");
    const sinVer = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(seccionesNavDelClub(sinVer)).not.toContain("lesiones");
  });

  it("el Entrenador solo ve Inicio y Deportes (sin Sedes, Personas ni Roles)", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [entrenadorM17],
    });
    expect(seccionesNavDelClub(efectivos)).toEqual(["inicio", "deportes-club"]);
  });

  it("un solo-club de editar club o personas abre esas secciones aunque el rol sea de deporte", () => {
    const club = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "deporte_club",
          permisos: ["club.editar"],
          divisionAnioId: null,
          deporteId: "rugby",
          alta: "2026-01-01",
          baja: null,
        },
      ],
    });
    expect(seccionesNavDelClub(club)).toContain("club");
    expect(seccionesNavDelClub(club)).toContain("sedes");

    const personas = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "actividad",
          permisos: ["personas.crear_editar"],
          divisionAnioId: null,
          actividadId: "act-infantil",
          alta: "2026-01-01",
          baja: null,
        },
      ],
    });
    expect(seccionesNavDelClub(personas)).toContain("personas");
  });

  it("quien gestiona accesos ve Personas aunque el rol no sea de club", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [
        {
          alcance: "deporte_club",
          permisos: ["roles.asignar_revocar"],
          divisionAnioId: null,
          deporteId: "rugby",
          alta: "2026-01-01",
          baja: null,
        },
      ],
    });
    expect([...efectivos.club]).toContain("roles.asignar_revocar");
    expect(seccionesNavDelClub(efectivos)).toContain("personas");
  });
});
