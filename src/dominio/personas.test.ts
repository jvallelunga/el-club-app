import { describe, expect, it } from "vitest";
import {
  clasificarPersona,
  MENSAJE_DOCUMENTO_EXISTENTE,
  MENSAJE_PERIODOS_SOLAPADOS,
  MENSAJE_BAJA_ANTES_DE_ALTA,
  MENSAJE_SIN_PERIODO_ACTIVO,
  MENSAJE_YA_ES_SOCIO_ACTIVO,
  periodosSeSolapan,
  validarAltaPersona,
  validarBajaMembresia,
  validarPeriodoMembresia,
  validarReAltaMembresia,
  type PeriodoMembresia,
} from "./personas";

const baseAlta = {
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30123456",
  nacimiento: "1990-05-10",
  sexo: "M" as const,
  email: "",
  telefono: "",
  comoSocio: true,
  fechaAlta: "2020-03-01",
};

describe("clasificarPersona", () => {
  it("marca socio activo si hay un período sin baja", () => {
    const periodos: PeriodoMembresia[] = [
      { id: "1", alta: "2020-01-01", baja: null, motivoBaja: null },
    ];
    expect(clasificarPersona(periodos, "2026-12-13")).toBe("activos");
  });

  it("marca ex-socio si hubo períodos cerrados y ninguno activo", () => {
    const periodos: PeriodoMembresia[] = [
      { id: "1", alta: "2015-01-01", baja: "2018-06-01", motivoBaja: "mudanza" },
    ];
    expect(clasificarPersona(periodos, "2026-12-13")).toBe("ex");
  });

  it("marca externo si nunca tuvo membresía", () => {
    expect(clasificarPersona([], "2026-12-13")).toBe("externos");
  });

  it("un período con baja futura sigue activo hasta esa fecha", () => {
    const periodos: PeriodoMembresia[] = [
      { id: "1", alta: "2020-01-01", baja: "2026-12-31", motivoBaja: null },
    ];
    expect(clasificarPersona(periodos, "2026-12-13")).toBe("activos");
  });
});

describe("periodosSeSolapan / validarPeriodoMembresia", () => {
  it("rechaza baja anterior al alta", () => {
    expect(
      validarPeriodoMembresia({
        alta: "2020-05-01",
        baja: "2020-04-01",
        motivoBaja: null,
      }),
    ).toBe(MENSAJE_BAJA_ANTES_DE_ALTA);
  });

  it("detecta solapamiento con un período abierto", () => {
    const existentes: PeriodoMembresia[] = [
      { id: "1", alta: "2020-01-01", baja: null, motivoBaja: null },
    ];
    expect(
      periodosSeSolapan(existentes, { alta: "2021-01-01", baja: null }),
    ).toBe(true);
  });

  it("permite un período posterior a uno cerrado", () => {
    const existentes: PeriodoMembresia[] = [
      { id: "1", alta: "2015-01-01", baja: "2018-06-01", motivoBaja: null },
    ];
    expect(
      periodosSeSolapan(existentes, { alta: "2020-02-01", baja: null }),
    ).toBe(false);
    expect(
      validarPeriodoMembresia(
        { alta: "2020-02-01", baja: null, motivoBaja: null },
        existentes,
      ),
    ).toBeNull();
  });

  it("rechaza solapamiento parcial entre períodos cerrados", () => {
    const existentes: PeriodoMembresia[] = [
      { id: "1", alta: "2015-01-01", baja: "2018-06-01", motivoBaja: null },
    ];
    expect(
      validarPeriodoMembresia(
        { alta: "2017-01-01", baja: "2019-01-01", motivoBaja: null },
        existentes,
      ),
    ).toBe(MENSAJE_PERIODOS_SOLAPADOS);
  });
});

describe("validarAltaPersona", () => {
  it("pide los campos obligatorios", () => {
    const errores = validarAltaPersona(
      {
        ...baseAlta,
        nombre: "  ",
        apellido: "",
        documento: "",
        nacimiento: "",
        sexo: "",
      },
      [],
    );
    expect(errores.nombre).toBe("Poné el nombre.");
    expect(errores.apellido).toBe("Poné el apellido.");
    expect(errores.documento).toBe("Poné el documento.");
    expect(errores.nacimiento).toBe("Poné la fecha de nacimiento.");
    expect(errores.sexo).toBe("Elegí masculino o femenino.");
  });

  it("avisa si el documento ya existe en el club", () => {
    expect(validarAltaPersona(baseAlta, ["30123456"]).documento).toBe(
      MENSAJE_DOCUMENTO_EXISTENTE,
    );
  });

  it("exige fecha de alta si entra como socio", () => {
    expect(
      validarAltaPersona({ ...baseAlta, fechaAlta: "" }, []).fechaAlta,
    ).toBe("Poné la fecha de alta.");
  });

  it("acepta un externo sin fecha de alta", () => {
    expect(
      validarAltaPersona({ ...baseAlta, comoSocio: false, fechaAlta: "" }, []),
    ).toEqual({});
  });
});

describe("validarBajaMembresia / validarReAltaMembresia", () => {
  const activo: PeriodoMembresia[] = [
    { id: "1", alta: "2020-01-01", baja: null, motivoBaja: null },
  ];
  const ex: PeriodoMembresia[] = [
    { id: "1", alta: "2015-01-01", baja: "2018-06-01", motivoBaja: "mudanza" },
  ];

  it("la baja exige un período activo y fecha ≥ alta", () => {
    expect(validarBajaMembresia([], "2026-12-13")).toBe(MENSAJE_SIN_PERIODO_ACTIVO);
    expect(validarBajaMembresia(activo, "2019-12-01")).toBe(
      MENSAJE_BAJA_ANTES_DE_ALTA,
    );
    expect(validarBajaMembresia(activo, "2026-12-13")).toBeNull();
  });

  it("la re-alta exige no estar activo y no solaparse", () => {
    expect(validarReAltaMembresia(activo, "2026-12-13")).toBe(
      MENSAJE_YA_ES_SOCIO_ACTIVO,
    );
    expect(validarReAltaMembresia(ex, "2020-02-01")).toBeNull();
    expect(validarReAltaMembresia([], "2020-02-01")).toBeNull();
  });
});
