import { describe, expect, it } from "vitest";
import { planAlCambiarEsquema, type SesionParaPlan } from "./sesion-entrenamiento";
import {
  aEstadoLegacy,
  armarPase,
  conteosDe,
  desdeEstadoLegacy,
  marcarTodosPresente,
  sesionTieneAsistencia,
  textoAvisoSesionSuspendida,
  textoConteos,
  validarCoherenciaDeMarca,
  validarMarcasDeAsistencia,
  validarMarcasLegacyDeAsistencia,
  type FilaDePase,
  type JugadorParaPase,
} from "./asistencia";

const plantel: JugadorParaPase[] = [
  { personaId: "s-ana", nombre: "Ana Pérez", enConflicto: false },
  { personaId: "s-leo", nombre: "Leo Díaz", enConflicto: true },
  { personaId: "s-noa", nombre: "Noa Ruiz", enConflicto: false },
  { personaId: "s-teo", nombre: "Teo Gil", enConflicto: false },
];

describe("pase de asistencia", () => {
  it("mapea el estado legacy de #128 al modelo de presencia y participación", () => {
    expect(desdeEstadoLegacy("presente")).toEqual({
      presencia: "presente",
      participacion: "normal",
      justificada: false,
    });
    expect(desdeEstadoLegacy("ausente")).toEqual({
      presencia: "ausente",
      participacion: null,
      justificada: false,
    });
    expect(desdeEstadoLegacy("justificado")).toEqual({
      presencia: "ausente",
      participacion: null,
      justificada: true,
    });
    expect(aEstadoLegacy({ presencia: "presente", justificada: false })).toBe("presente");
    expect(aEstadoLegacy({ presencia: "presente", justificada: null })).toBe("presente");
    expect(aEstadoLegacy({ presencia: "ausente", justificada: false })).toBe("ausente");
    expect(aEstadoLegacy({ presencia: "ausente", justificada: true })).toBe("justificado");
  });

  it("cuenta presentes con desglose de participación y ausentes justificados o no", () => {
    const filas = armarPase(plantel, [
      {
        personaId: "s-ana",
        presencia: "presente",
        participacion: "diferenciado",
        justificada: false,
        nota: "hizo diferenciado",
      },
      {
        personaId: "s-leo",
        presencia: "ausente",
        participacion: null,
        justificada: false,
        nota: null,
      },
      {
        personaId: "s-noa",
        presencia: "ausente",
        participacion: null,
        justificada: true,
        nota: "avisó por examen",
      },
      {
        personaId: "s-ajeno",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: null,
      },
    ]);

    expect(filas.map((fila) => fila.personaId)).toEqual(["s-ana", "s-leo", "s-noa", "s-teo"]);
    expect(filas.find((fila) => fila.personaId === "s-leo")?.enConflicto).toBe(true);
    expect(filas.find((fila) => fila.personaId === "s-ana")).toMatchObject({
      estado: "presente",
      presencia: "presente",
      participacion: "diferenciado",
      nota: "hizo diferenciado",
    });
    expect(filas.find((fila) => fila.personaId === "s-teo")).toMatchObject({
      estado: null,
      presencia: null,
      nota: "",
    });
    expect(conteosDe(filas)).toEqual({
      presentes: 1,
      normales: 0,
      diferenciados: 1,
      noEntreno: 0,
      ausentes: 1,
      justificados: 1,
      sinJustificar: 1,
      sinCargar: 1,
    });
    expect(textoConteos(conteosDe(filas))).toBe(
      "Presentes 1 · Ausentes 1 · Justificados 1 · Sin cargar 1",
    );
  });

  it("el desglose separa normal, diferenciado y no entrenó entre los presentes", () => {
    const filas: Pick<FilaDePase, "presencia" | "participacion" | "justificada">[] = [
      { presencia: "presente", participacion: "normal", justificada: false },
      { presencia: "presente", participacion: "diferenciado", justificada: null },
      { presencia: "presente", participacion: "no_entreno", justificada: false },
      { presencia: "ausente", participacion: null, justificada: true },
      { presencia: "ausente", participacion: null, justificada: false },
      { presencia: null, participacion: null, justificada: null },
    ];
    expect(conteosDe(filas)).toEqual({
      presentes: 3,
      normales: 1,
      diferenciados: 1,
      noEntreno: 1,
      ausentes: 1,
      justificados: 1,
      sinJustificar: 1,
      sinCargar: 1,
    });
  });

  it("marcar todos presente deja Normal y conserva la nota", () => {
    const filas: FilaDePase[] = [
      {
        personaId: "s-ana",
        nombre: "Ana Pérez",
        enConflicto: false,
        estado: null,
        presencia: null,
        participacion: null,
        justificada: null,
        nota: "",
      },
      {
        personaId: "s-leo",
        nombre: "Leo Díaz",
        enConflicto: true,
        estado: "ausente",
        presencia: "ausente",
        participacion: null,
        justificada: false,
        nota: "avisó tarde",
      },
    ];

    expect(marcarTodosPresente(filas)).toEqual([
      {
        personaId: "s-ana",
        nombre: "Ana Pérez",
        enConflicto: false,
        estado: "presente",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: "",
      },
      {
        personaId: "s-leo",
        nombre: "Leo Díaz",
        enConflicto: true,
        estado: "presente",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: "avisó tarde",
      },
    ]);
  });

  it("acepta marcas coherentes con nota opcional en Presente o Ausente", () => {
    const plantelIds = ["s-ana", "s-leo", "s-noa"];
    expect(
      validarMarcasDeAsistencia({
        plantelIds,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "presente",
            participacion: "diferenciado",
            justificada: false,
            nota: "  hizo diferenciado  ",
          },
          {
            personaId: "s-leo",
            presencia: "ausente",
            participacion: null,
            justificada: true,
            nota: "   ",
          },
          {
            personaId: "s-noa",
            presencia: "presente",
            participacion: "no_entreno",
            justificada: null,
            nota: "",
          },
        ],
      }),
    ).toEqual({
      ok: true,
      marcas: [
        {
          personaId: "s-ana",
          presencia: "presente",
          participacion: "diferenciado",
          justificada: false,
          nota: "hizo diferenciado",
        },
        {
          personaId: "s-leo",
          presencia: "ausente",
          participacion: null,
          justificada: true,
          nota: null,
        },
        {
          personaId: "s-noa",
          presencia: "presente",
          participacion: "no_entreno",
          justificada: null,
          nota: null,
        },
      ],
    });
  });

  it("rechaza cada incoherencia de presencia, participación y justificación", () => {
    expect(
      validarCoherenciaDeMarca({
        presencia: "presente",
        participacion: null,
        justificada: false,
      }),
    ).toEqual({
      ok: false,
      error: "Si está Presente, la participación tiene que ser Normal, Diferenciado o No entrenó.",
    });
    expect(
      validarCoherenciaDeMarca({
        presencia: "presente",
        participacion: "invalid",
        justificada: false,
      }),
    ).toEqual({
      ok: false,
      error: "Si está Presente, la participación tiene que ser Normal, Diferenciado o No entrenó.",
    });
    expect(
      validarCoherenciaDeMarca({
        presencia: "presente",
        participacion: "normal",
        justificada: true,
      }),
    ).toEqual({
      ok: false,
      error: "Si está Presente, no puede quedar Justificado.",
    });
    expect(
      validarCoherenciaDeMarca({
        presencia: "ausente",
        participacion: "normal",
        justificada: false,
      }),
    ).toEqual({
      ok: false,
      error: "Si está Ausente, no puede tener participación.",
    });
    expect(
      validarCoherenciaDeMarca({
        presencia: "ausente",
        participacion: null,
        justificada: null,
      }),
    ).toEqual({
      ok: false,
      error: "Si está Ausente, hay que indicar si está Justificado o Sin justificar.",
    });
    expect(
      validarCoherenciaDeMarca({
        presencia: "lesionado",
        participacion: null,
        justificada: false,
      }),
    ).toEqual({
      ok: false,
      error: "La presencia tiene que ser Presente o Ausente.",
    });
  });

  it("la carga legacy de #128 sigue validando Presente, Ausente o Justificado", () => {
    const plantelIds = ["s-ana", "s-leo"];
    expect(
      validarMarcasLegacyDeAsistencia({
        plantelIds,
        marcas: [
          { personaId: "s-ana", estado: "presente", nota: "  hizo diferenciado  " },
          { personaId: "s-leo", estado: "justificado", nota: "   " },
        ],
      }),
    ).toEqual({
      ok: true,
      marcas: [
        {
          personaId: "s-ana",
          presencia: "presente",
          participacion: "normal",
          justificada: false,
          nota: "hizo diferenciado",
        },
        {
          personaId: "s-leo",
          presencia: "ausente",
          participacion: null,
          justificada: true,
          nota: null,
        },
      ],
    });

    expect(
      validarMarcasLegacyDeAsistencia({
        plantelIds,
        marcas: [{ personaId: "s-ana", estado: "lesionado", nota: "" }],
      }),
    ).toEqual({
      ok: false,
      error: "El estado tiene que ser Presente, Ausente o Justificado.",
    });
    expect(
      validarMarcasLegacyDeAsistencia({
        plantelIds,
        marcas: [{ personaId: "s-staff", estado: "presente", nota: "" }],
      }),
    ).toEqual({
      ok: false,
      error: "La asistencia es solo de jugadores del plantel.",
    });
    expect(
      validarMarcasLegacyDeAsistencia({
        plantelIds,
        marcas: [{ personaId: "s-ana", estado: "ausente", nota: "a".repeat(201) }],
      }),
    ).toEqual({
      ok: false,
      error: "La nota puede tener hasta 200 caracteres.",
    });
  });

  it("avisa que una sesión suspendida no se pasa, con el motivo si lo hay", () => {
    expect(textoAvisoSesionSuspendida("lluvia")).toBe(
      "Sesión suspendida (lluvia). No se pasa asistencia.",
    );
    expect(textoAvisoSesionSuspendida(null)).toBe(
      "Sesión suspendida. No se pasa asistencia.",
    );
  });

  it("una marca guardada deja la sesión fuera de la regeneración", () => {
    const base: SesionParaPlan = {
      id: "ses-mar",
      esquemaId: "esq-1",
      origen: "esquema",
      fechaEsquema: "2026-03-17",
      fecha: "2026-03-17",
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: "cancha-1",
      nota: null,
      lugarExterno: null,
      lugarExternoMapsUrl: null,
      suspendida: false,
      modificada: false,
      tieneAsistencia: false,
    };
    const deseada = {
      fechaEsquema: "2026-03-17",
      fecha: "2026-03-17",
      horaInicio: "18:00",
      horaFin: "19:00",
      instalacionId: "cancha-2",
      nota: null,
      lugarExterno: null,
      lugarExternoMapsUrl: null,
    };

    const conMarca = planAlCambiarEsquema({
      esquemaId: "esq-1",
      deseadas: [deseada],
      existentes: [{ ...base, tieneAsistencia: sesionTieneAsistencia(1) }],
      hoy: "2026-03-01",
      rellenarPasadas: false,
    });
    expect(conMarca.conservar).toEqual(["ses-mar"]);
    expect(conMarca.actualizar).toEqual([]);
    expect(conMarca.borrar).toEqual([]);

    const sinMarca = planAlCambiarEsquema({
      esquemaId: "esq-1",
      deseadas: [deseada],
      existentes: [{ ...base, tieneAsistencia: sesionTieneAsistencia(0) }],
      hoy: "2026-03-01",
      rellenarPasadas: false,
    });
    expect(sinMarca.actualizar.map((item) => item.id)).toEqual(["ses-mar"]);
  });
});
