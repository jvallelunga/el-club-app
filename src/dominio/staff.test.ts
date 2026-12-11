import { describe, expect, it } from "vitest";
import {
  BUCKET_FOTOS_STAFF,
  CLAVE_PUESTOS_STAFF,
  esClavePuestoStaff,
  fichaStaffParaGuardar,
  MENSAJE_ASIGNACION_REPETIDA,
  MENSAJE_DOCUMENTO_DE_SOCIO,
  MENSAJE_PUESTO_INVALIDO,
  PUESTOS_STAFF,
  resolverPersonaStaff,
  rutaFotoStaff,
  textoCantidadStaff,
  textoPuestoStaff,
  validarAsignacionStaff,
  validarFichaStaff,
  type FichaStaffInput,
  type PersonaReferencia,
} from "./staff";

const fichaValida: FichaStaffInput = {
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30111222",
  nacimiento: "1980-05-10",
  sexo: "M",
  email: "",
  telefono: "",
};

describe("puestos del staff", () => {
  it("ofrece los cuatro puestos fijos en orden", () => {
    expect(PUESTOS_STAFF.map((p) => p.clave)).toEqual([
      "entrenador",
      "manager",
      "director_tecnico",
      "preparador_fisico",
    ]);
    expect(CLAVE_PUESTOS_STAFF).toEqual([
      "entrenador",
      "manager",
      "director_tecnico",
      "preparador_fisico",
    ]);
  });

  it("nombra cada puesto para la UI", () => {
    expect(textoPuestoStaff("entrenador")).toBe("Entrenador");
    expect(textoPuestoStaff("director_tecnico")).toBe("Director técnico");
    expect(textoPuestoStaff("preparador_fisico")).toBe("Preparador físico");
    expect(textoPuestoStaff("manager")).toBe("Manager");
  });

  it("reconoce solo las claves fijas", () => {
    expect(esClavePuestoStaff("entrenador")).toBe(true);
    expect(esClavePuestoStaff("otro")).toBe(false);
  });
});

describe("validarFichaStaff", () => {
  it("pide nombre, apellido, documento, nacimiento y sexo", () => {
    const errores = validarFichaStaff(
      {
        ...fichaValida,
        nombre: "  ",
        apellido: "",
        documento: " ",
        nacimiento: "",
        sexo: "",
      },
      { documentosStaff: [], documentosSocios: [] },
    );
    expect(errores.nombre).toBe("Poné el nombre.");
    expect(errores.apellido).toBe("Poné el apellido.");
    expect(errores.documento).toBe("Poné el documento.");
    expect(errores.nacimiento).toBe("Poné la fecha de nacimiento.");
    expect(errores.sexo).toBe("Elegí masculino o femenino.");
  });

  it("rechaza nacimiento futuro", () => {
    expect(
      validarFichaStaff(
        { ...fichaValida, nacimiento: "2999-01-01" },
        { documentosStaff: [], documentosSocios: [] },
      ).nacimiento,
    ).toBe("La fecha no puede ser futura.");
  });

  it("rechaza documento ya usado por otra ficha de staff", () => {
    expect(
      validarFichaStaff(fichaValida, {
        documentosStaff: ["30111222"],
        documentosSocios: [],
      }).documento,
    ).toBe("Ya hay alguien del staff con ese documento.");
  });

  it("marca documento de socio para reutilizarlo (sin ficha paralela)", () => {
    expect(
      validarFichaStaff(fichaValida, {
        documentosStaff: [],
        documentosSocios: ["30111222"],
      }).documento,
    ).toBe(MENSAJE_DOCUMENTO_DE_SOCIO);
  });

  it("al editar, el documento actual no cuenta como repetido", () => {
    expect(
      validarFichaStaff(fichaValida, {
        documentosStaff: ["30111222"],
        documentosSocios: [],
        documentoActual: "30111222",
      }),
    ).toEqual({});
  });

  it("valida email opcional y acepta ficha completa", () => {
    expect(
      validarFichaStaff(
        { ...fichaValida, email: "malo" },
        { documentosStaff: [], documentosSocios: [] },
      ).email,
    ).toBe("Revisá el email, no parece válido.");
    expect(
      validarFichaStaff(
        {
          ...fichaValida,
          email: "juan@club.test",
          telefono: "11 5555-1111",
        },
        { documentosStaff: [], documentosSocios: [] },
      ),
    ).toEqual({});
  });
});

describe("fichaStaffParaGuardar", () => {
  it("recorta textos y normaliza el email", () => {
    expect(
      fichaStaffParaGuardar({
        ...fichaValida,
        nombre: "  Juan ",
        apellido: " Pérez ",
        documento: " 30111222 ",
        email: " Juan@Club.TEST ",
        telefono: " 11 5555 ",
      }),
    ).toEqual({
      nombre: "Juan",
      apellido: "Pérez",
      documento: "30111222",
      nacimiento: "1980-05-10",
      sexo: "M",
      email: "juan@club.test",
      telefono: "11 5555",
    });
  });

  it("deja email y teléfono en null si vienen vacíos", () => {
    expect(fichaStaffParaGuardar(fichaValida).email).toBeNull();
    expect(fichaStaffParaGuardar(fichaValida).telefono).toBeNull();
  });
});

describe("resolverPersonaStaff", () => {
  const socios: PersonaReferencia[] = [
    { id: "socio-1", documento: "30111222", nombre: "Ana", apellido: "López" },
  ];
  const fichas: PersonaReferencia[] = [
    { id: "ficha-1", documento: "40999888", nombre: "Luis", apellido: "Gómez" },
  ];

  it("usa el socio si el documento ya está en el padrón", () => {
    expect(
      resolverPersonaStaff(
        { modo: "ficha", ficha: fichaValida, puesto: "entrenador" },
        { socios, fichasStaff: fichas },
      ),
    ).toEqual({ tipo: "socio", socioId: "socio-1" });
  });

  it("reutiliza la ficha de staff si el documento ya existe", () => {
    expect(
      resolverPersonaStaff(
        {
          modo: "ficha",
          ficha: { ...fichaValida, documento: "40999888" },
          puesto: "manager",
        },
        { socios, fichasStaff: fichas },
      ),
    ).toEqual({ tipo: "staff_existente", staffPersonaId: "ficha-1" });
  });

  it("prepara una ficha nueva si el documento es libre", () => {
    const resultado = resolverPersonaStaff(
      {
        modo: "ficha",
        ficha: { ...fichaValida, documento: "50111222", email: "a@b.co" },
        puesto: "entrenador",
      },
      { socios, fichasStaff: fichas },
    );
    expect(resultado).toEqual({
      tipo: "ficha_nueva",
      ficha: {
        nombre: "Juan",
        apellido: "Pérez",
        documento: "50111222",
        nacimiento: "1980-05-10",
        sexo: "M",
        email: "a@b.co",
        telefono: null,
      },
    });
  });

  it("elige un socio por id cuando el modo es socio", () => {
    expect(
      resolverPersonaStaff(
        { modo: "socio", socioId: "socio-1", puesto: "manager" },
        { socios, fichasStaff: fichas },
      ),
    ).toEqual({ tipo: "socio", socioId: "socio-1" });
  });

  it("rechaza un socio que no está en el club", () => {
    expect(
      resolverPersonaStaff(
        { modo: "socio", socioId: "inexistente", puesto: "manager" },
        { socios, fichasStaff: fichas },
      ),
    ).toEqual({ tipo: "error", error: "Ese socio no está en el club." });
  });

  it("rechaza una ficha inválida cuando el documento es libre", () => {
    const resultado = resolverPersonaStaff(
      {
        modo: "ficha",
        ficha: { ...fichaValida, documento: "50111222", nombre: "" },
        puesto: "entrenador",
      },
      { socios, fichasStaff: fichas },
    );
    expect(resultado.tipo).toBe("error");
    if (resultado.tipo === "error") {
      expect(resultado.error).toBe("Poné el nombre.");
    }
  });
});

describe("validarAsignacionStaff", () => {
  it("pide un puesto de la lista fija", () => {
    expect(
      validarAsignacionStaff({
        puesto: "otro",
        persona: { tipo: "socio", socioId: "s1" },
        asignaciones: [],
      }),
    ).toBe(MENSAJE_PUESTO_INVALIDO);
  });

  it("rechaza la misma persona con el mismo puesto en la división", () => {
    expect(
      validarAsignacionStaff({
        puesto: "entrenador",
        persona: { tipo: "socio", socioId: "s1" },
        asignaciones: [
          { puesto: "entrenador", socioId: "s1", staffPersonaId: null },
        ],
      }),
    ).toBe(MENSAJE_ASIGNACION_REPETIDA);
  });

  it("permite la misma persona con otro puesto o en otra persona", () => {
    expect(
      validarAsignacionStaff({
        puesto: "manager",
        persona: { tipo: "socio", socioId: "s1" },
        asignaciones: [
          { puesto: "entrenador", socioId: "s1", staffPersonaId: null },
        ],
      }),
    ).toBeNull();
    expect(
      validarAsignacionStaff({
        puesto: "entrenador",
        persona: { tipo: "staff_persona", staffPersonaId: "f1" },
        asignaciones: [
          { puesto: "entrenador", socioId: "s1", staffPersonaId: null },
        ],
      }),
    ).toBeNull();
  });
});

describe("textos y foto del staff", () => {
  it("cuenta integrantes", () => {
    expect(textoCantidadStaff(0)).toBe("0 del staff");
    expect(textoCantidadStaff(1)).toBe("1 del staff");
    expect(textoCantidadStaff(3)).toBe("3 del staff");
  });

  it("guarda la foto en un bucket propio con ruta del club", () => {
    expect(BUCKET_FOTOS_STAFF).toBe("fotos-staff");
    expect(rutaFotoStaff("club-1", "persona-1", "image/png")).toBe(
      "club-1/persona-1.png",
    );
  });
});
