import { describe, expect, it } from "vitest";
import {
  MENSAJE_DOCUMENTO_EXISTENTE,
  SECCIONES_FICHA,
  eventosTimelineUnificados,
  periodosSeSolapan,
  resumenListadoPersona,
  staffDeAsignacionesParaFicha,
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

  it("suma al historial de la ficha el alta o la baja de una posición de juego", () => {
    const eventos = eventosTimelineUnificados({
      comoJugador: [],
      comoStaff: [],
      posiciones: [
        {
          id: "p1",
          fecha: "2026-04-02",
          titulo: "Sumó Wing",
          detalle: "Rugby · Ana Pérez",
        },
      ],
    });
    expect(eventos).toEqual([
      {
        id: "p1-posiciones",
        fecha: "2026-04-02",
        tipo: "posiciones_de_juego",
        titulo: "Sumó Wing",
        detalle: "Rugby · Ana Pérez",
      },
    ]);
  });
});

describe("secciones de la ficha", () => {
  it("muestra Datos, Divisiones, Staff, Roles y Lesiones", () => {
    expect(SECCIONES_FICHA).toEqual([
      "Datos",
      "Divisiones",
      "Posiciones de juego",
      "Staff",
      "Roles",
      "Lesiones",
    ]);
  });
});

describe("staffDeAsignacionesParaFicha", () => {
  it("arma el staff de la ficha con un rol propio de división-año, no solo los puestos seed", () => {
    expect(
      staffDeAsignacionesParaFicha([
        {
          id: "as-coord-div",
          nombreRol: "Coordinador de división",
          alcance: "division_anio",
          etiquetaDivisionAnio: "Rugby · M18 · 2026",
          alta: "2026-03-01",
          baja: null,
        },
      ]),
    ).toEqual([
      {
        id: "as-coord-div",
        etiqueta: "Coordinador de división · Rugby · M18 · 2026 · 01/03/2026 → hoy",
        desde: "2026-03-01",
        hasta: null,
      },
    ]);
  });

  it("incluye asignaciones pasadas y deja afuera los roles de club", () => {
    expect(
      staffDeAsignacionesParaFicha([
        {
          id: "as-club",
          nombreRol: "Coordinador de inferiores",
          alcance: "club",
          etiquetaDivisionAnio: null,
          alta: "2025-02-01",
          baja: null,
        },
        {
          id: "as-pasado",
          nombreRol: "Entrenador",
          alcance: "division_anio",
          etiquetaDivisionAnio: "Rugby · M15 · 2025",
          alta: "2025-03-01",
          baja: "2025-11-30",
        },
      ]),
    ).toEqual([
      {
        id: "as-pasado",
        etiqueta: "Entrenador · Rugby · M15 · 2025 · 01/03/2025 → 30/11/2025",
        desde: "2025-03-01",
        hasta: "2025-11-30",
      },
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
