import { describe, expect, it } from "vitest";
import {
  MENSAJE_DOCUMENTO_EXISTENTE,
  SECCIONES_FICHA,
  eventosTimelineUnificados,
  periodosSeSolapan,
  resumenListadoPersona,
  validarAltaPersona,
} from "./personas";

const baseAlta = {
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30123456",
  nacimiento: "1990-05-10",
  sexo: "M" as const,
  email: "",
  telefono: "",
};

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

  it("acepta un alta con solo los datos personales", () => {
    expect(validarAltaPersona(baseAlta, [])).toEqual({});
  });
});

describe("eventosTimelineUnificados", () => {
  it("arma la línea de tiempo con eventos deportivos y de roles", () => {
    const eventos = eventosTimelineUnificados({
      comoJugador: [
        {
          id: "j1",
          etiqueta: "M18 2026",
          desde: "2026-01-01",
          hasta: null,
        },
      ],
      comoStaff: [
        {
          id: "s1",
          etiqueta: "Entrenador",
          desde: "2026-03-01",
          hasta: null,
        },
      ],
      roles: [
        {
          id: "r1",
          etiqueta: "Secretaría",
          desde: "2026-02-01",
          hasta: null,
        },
      ],
    });

    expect(eventos.map((e) => e.tipo)).toEqual(["jugador", "rol", "staff"]);
    expect(eventos.map((e) => e.titulo)).toEqual([
      "Jugador · M18 2026",
      "Rol · Secretaría",
      "Staff · Entrenador",
    ]);
  });
});

describe("secciones de la ficha", () => {
  it("muestra Datos, Divisiones, Staff, Roles y Lesiones", () => {
    expect(SECCIONES_FICHA).toEqual([
      "Datos",
      "Divisiones",
      "Staff",
      "Roles",
      "Lesiones",
    ]);
  });
});

describe("resumenListadoPersona", () => {
  it("resume la persona sin estado de membresía de socio", () => {
    expect(resumenListadoPersona({ documento: "30123456" })).toBe("DNI 30123456");
    expect(
      resumenListadoPersona({
        documento: "30123456",
        vinculoExterno: "Entrenador · M18 2026",
      }),
    ).toBe("Entrenador · M18 2026");
  });
});

describe("periodosSeSolapan", () => {
  it("detecta solapamiento con un período abierto", () => {
    expect(
      periodosSeSolapan(
        [{ id: "1", alta: "2020-01-01", baja: null }],
        { alta: "2021-01-01", baja: null },
      ),
    ).toBe(true);
  });

  it("permite un período posterior a uno cerrado", () => {
    expect(
      periodosSeSolapan(
        [{ id: "1", alta: "2015-01-01", baja: "2018-06-01" }],
        { alta: "2020-02-01", baja: null },
      ),
    ).toBe(false);
  });
});
