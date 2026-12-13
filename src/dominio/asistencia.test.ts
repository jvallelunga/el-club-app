import { describe, expect, it } from "vitest";
import { planAlCambiarEsquema, type SesionParaPlan } from "./sesion-entrenamiento";
import {
  armarPase,
  conteosDe,
  marcarTodosPresente,
  sesionTieneAsistencia,
  textoAvisoSesionSuspendida,
  textoConteos,
  validarMarcasDeAsistencia,
  type FilaDePase,
  type JugadorParaPase,
} from "./asistencia";

const plantel: JugadorParaPase[] = [
  { socioId: "s-ana", nombre: "Ana Pérez", enConflicto: false },
  { socioId: "s-leo", nombre: "Leo Díaz", enConflicto: true },
  { socioId: "s-noa", nombre: "Noa Ruiz", enConflicto: false },
  { socioId: "s-teo", nombre: "Teo Gil", enConflicto: false },
];

describe("pase de asistencia", () => {
  it("cuenta presentes, ausentes, justificados y sin cargar del plantel", () => {
    const filas = armarPase(plantel, [
      { socioId: "s-ana", estado: "presente", nota: "hizo diferenciado" },
      { socioId: "s-leo", estado: "ausente", nota: null },
      { socioId: "s-noa", estado: "justificado", nota: "avisó por examen" },
      { socioId: "s-ajeno", estado: "presente", nota: null },
    ]);

    expect(filas.map((fila) => fila.socioId)).toEqual(["s-ana", "s-leo", "s-noa", "s-teo"]);
    expect(filas.find((fila) => fila.socioId === "s-leo")?.enConflicto).toBe(true);
    expect(filas.find((fila) => fila.socioId === "s-ana")).toMatchObject({
      estado: "presente",
      nota: "hizo diferenciado",
    });
    expect(filas.find((fila) => fila.socioId === "s-teo")).toMatchObject({
      estado: null,
      nota: "",
    });
    expect(conteosDe(filas)).toEqual({
      presentes: 1,
      ausentes: 1,
      justificados: 1,
      sinCargar: 1,
    });
    expect(textoConteos(conteosDe(filas))).toBe(
      "Presentes 1 · Ausentes 1 · Justificados 1 · Sin cargar 1",
    );
  });

  it("marcar todos presente deja a cada jugador presente y conserva la nota", () => {
    const filas: FilaDePase[] = [
      { socioId: "s-ana", nombre: "Ana Pérez", enConflicto: false, estado: null, nota: "" },
      {
        socioId: "s-leo",
        nombre: "Leo Díaz",
        enConflicto: true,
        estado: "ausente",
        nota: "avisó tarde",
      },
    ];

    expect(marcarTodosPresente(filas)).toEqual([
      { socioId: "s-ana", nombre: "Ana Pérez", enConflicto: false, estado: "presente", nota: "" },
      {
        socioId: "s-leo",
        nombre: "Leo Díaz",
        enConflicto: true,
        estado: "presente",
        nota: "avisó tarde",
      },
    ]);
  });

  it("acepta presente, ausente o justificado con nota opcional, y no lesionado", () => {
    const plantelIds = ["s-ana", "s-leo"];
    expect(
      validarMarcasDeAsistencia({
        plantelIds,
        marcas: [
          { socioId: "s-ana", estado: "presente", nota: "  hizo diferenciado  " },
          { socioId: "s-leo", estado: "justificado", nota: "   " },
        ],
      }),
    ).toEqual({
      ok: true,
      marcas: [
        { socioId: "s-ana", estado: "presente", nota: "hizo diferenciado" },
        { socioId: "s-leo", estado: "justificado", nota: null },
      ],
    });

    expect(
      validarMarcasDeAsistencia({
        plantelIds,
        marcas: [{ socioId: "s-ana", estado: "lesionado", nota: "" }],
      }),
    ).toEqual({
      ok: false,
      error: "El estado tiene que ser Presente, Ausente o Justificado.",
    });
    expect(
      validarMarcasDeAsistencia({
        plantelIds,
        marcas: [{ socioId: "s-staff", estado: "presente", nota: "" }],
      }),
    ).toEqual({
      ok: false,
      error: "La asistencia es solo de jugadores del plantel.",
    });
    expect(
      validarMarcasDeAsistencia({
        plantelIds,
        marcas: [{ socioId: "s-ana", estado: "ausente", nota: "a".repeat(201) }],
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
