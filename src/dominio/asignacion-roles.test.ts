import { describe, expect, it } from "vitest";
import {
  MENSAJE_ASIGNAR_ROL_PRIMERO,
  MENSAJE_BAJA_ANTES_DE_ALTA,
  MENSAJE_DIVISION_ANIO_REQUERIDA,
  MENSAJE_EMAIL_VINCULADO,
  MENSAJE_NO_AUTO_BORRAR,
  MENSAJE_NO_AUTO_REVOCAR,
  MENSAJE_ROL_CLUB_SIN_DIVISION,
  MENSAJE_SOLAPE_MISMO_ROL,
  altaPorDefecto,
  claveRolDesdePuestoStaff,
  errorSiActuaSobreSiMismo,
  hayRolActivo,
  validarAltaAsignacion,
  validarHabilitarAcceso,
  validarRevocacion,
  type PeriodoAsignacion,
} from "./asignacion-roles";

const hoy = "2026-12-13";

function periodo(
  parcial: Partial<PeriodoAsignacion> & Pick<PeriodoAsignacion, "id">,
): PeriodoAsignacion {
  return {
    rolId: "rol-coord",
    divisionAnioId: null,
    alta: "2026-03-01",
    baja: null,
    ...parcial,
  };
}

describe("altaPorDefecto", () => {
  it("usa hoy si no hay fecha de inicio", () => {
    expect(altaPorDefecto("", hoy)).toBe("2026-12-13");
    expect(altaPorDefecto("  ", hoy)).toBe("2026-12-13");
  });

  it("respeta una fecha de inicio explícita", () => {
    expect(altaPorDefecto("2026-03-01", hoy)).toBe("2026-03-01");
  });
});

describe("validarAltaAsignacion", () => {
  it("acepta un rol de club sin división-año", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "club",
          rolId: "rol-coord",
          divisionAnioId: null,
          alta: "2026-03-01",
        },
        [],
        hoy,
      ),
    ).toBeNull();
  });

  it("rechaza un rol de club con división-año", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "club",
          rolId: "rol-coord",
          divisionAnioId: "da-1",
          alta: hoy,
        },
        [],
        hoy,
      ),
    ).toBe(MENSAJE_ROL_CLUB_SIN_DIVISION);
  });

  it("exige división-año para un rol de alcance division_anio", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "division_anio",
          rolId: "rol-manager",
          divisionAnioId: null,
          alta: hoy,
        },
        [],
        hoy,
      ),
    ).toBe(MENSAJE_DIVISION_ANIO_REQUERIDA);
  });

  it("no permite dos períodos abiertos del mismo rol de club", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "club",
          rolId: "rol-coord",
          divisionAnioId: null,
          alta: hoy,
        },
        [periodo({ id: "1", rolId: "rol-coord", baja: null })],
        hoy,
      ),
    ).toBe(MENSAJE_SOLAPE_MISMO_ROL);
  });

  it("permite otro rol de club al mismo tiempo", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "club",
          rolId: "rol-secretaria",
          divisionAnioId: null,
          alta: hoy,
        },
        [periodo({ id: "1", rolId: "rol-coord", baja: null })],
        hoy,
      ),
    ).toBeNull();
  });

  it("permite reasignar un rol revocado sin perder el período anterior", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "club",
          rolId: "rol-coord",
          divisionAnioId: null,
          alta: "2026-01-01",
        },
        [
          periodo({
            id: "1",
            rolId: "rol-coord",
            alta: "2023-02-01",
            baja: "2024-12-31",
          }),
        ],
        hoy,
      ),
    ).toBeNull();
  });

  it("no solapa el mismo rol de división-año en la misma división-año", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "division_anio",
          rolId: "rol-manager",
          divisionAnioId: "da-m18-2026",
          alta: hoy,
        },
        [
          periodo({
            id: "1",
            rolId: "rol-manager",
            divisionAnioId: "da-m18-2026",
            baja: null,
          }),
        ],
        hoy,
      ),
    ).toBe(MENSAJE_SOLAPE_MISMO_ROL);
  });

  it("permite el mismo rol en otra división-año", () => {
    expect(
      validarAltaAsignacion(
        {
          alcance: "division_anio",
          rolId: "rol-manager",
          divisionAnioId: "da-m16-2026",
          alta: hoy,
        },
        [
          periodo({
            id: "1",
            rolId: "rol-manager",
            divisionAnioId: "da-m18-2026",
            baja: null,
          }),
        ],
        hoy,
      ),
    ).toBeNull();
  });
});

describe("validarRevocacion", () => {
  it("rechaza una baja anterior al alta", () => {
    expect(
      validarRevocacion(periodo({ id: "1", alta: "2026-03-01" }), "2026-02-01"),
    ).toBe(MENSAJE_BAJA_ANTES_DE_ALTA);
  });

  it("acepta revocar el mismo día del alta", () => {
    expect(
      validarRevocacion(periodo({ id: "1", alta: "2026-03-01" }), "2026-03-01"),
    ).toBeNull();
  });
});

describe("hayRolActivo", () => {
  it("es verdadero si hay un período vigente", () => {
    expect(hayRolActivo([periodo({ id: "1", baja: null })], hoy)).toBe(true);
    expect(
      hayRolActivo(
        [periodo({ id: "1", alta: "2023-02-01", baja: "2024-12-31" })],
        hoy,
      ),
    ).toBe(false);
  });
});

describe("validarHabilitarAcceso", () => {
  it("exige al menos un rol activo", () => {
    expect(
      validarHabilitarAcceso({
        email: "ana@ejemplo.com",
        tieneRolActivo: false,
        emailsVinculados: [],
      }),
    ).toBe(MENSAJE_ASIGNAR_ROL_PRIMERO);
  });

  it("rechaza un email inválido", () => {
    expect(
      validarHabilitarAcceso({
        email: "no-es-email",
        tieneRolActivo: true,
        emailsVinculados: [],
      }),
    ).toMatch(/email|válido/i);
  });

  it("rechaza un email ya vinculado a otra persona del club", () => {
    expect(
      validarHabilitarAcceso({
        email: "ana@ejemplo.com",
        tieneRolActivo: true,
        emailsVinculados: ["ana@ejemplo.com"],
      }),
    ).toBe(MENSAJE_EMAIL_VINCULADO);
  });

  it("acepta un email libre con rol activo", () => {
    expect(
      validarHabilitarAcceso({
        email: "ana@ejemplo.com",
        tieneRolActivo: true,
        emailsVinculados: ["pedro@ejemplo.com"],
      }),
    ).toBeNull();
  });
});

describe("errorSiActuaSobreSiMismo", () => {
  const yo = "user-ana";

  it("impide revocarse o borrarse a sí mismo", () => {
    expect(
      errorSiActuaSobreSiMismo({
        actorUsuarioId: yo,
        objetivoUsuarioId: yo,
        accion: "revocar",
      }),
    ).toBe(MENSAJE_NO_AUTO_REVOCAR);
    expect(
      errorSiActuaSobreSiMismo({
        actorUsuarioId: yo,
        objetivoUsuarioId: yo,
        accion: "borrar",
      }),
    ).toBe(MENSAJE_NO_AUTO_BORRAR);
  });

  it("permite actuar sobre otra cuenta", () => {
    expect(
      errorSiActuaSobreSiMismo({
        actorUsuarioId: yo,
        objetivoUsuarioId: "user-pedro",
        accion: "revocar",
      }),
    ).toBeNull();
  });

  it("no aplica si la persona no tiene cuenta", () => {
    expect(
      errorSiActuaSobreSiMismo({
        actorUsuarioId: yo,
        objetivoUsuarioId: null,
        accion: "borrar",
      }),
    ).toBeNull();
  });
});

describe("claveRolDesdePuestoStaff", () => {
  it("mapea los puestos #124 a las claves seed de división-año", () => {
    expect(claveRolDesdePuestoStaff("entrenador")).toBe("entrenador");
    expect(claveRolDesdePuestoStaff("manager")).toBe("manager");
    expect(claveRolDesdePuestoStaff("director_tecnico")).toBe("dt");
    expect(claveRolDesdePuestoStaff("preparador_fisico")).toBe("pf");
  });
});
