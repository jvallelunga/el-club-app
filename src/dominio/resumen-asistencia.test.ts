import { describe, expect, it } from "vitest";
import {
  rangoDelAnio,
  rangoDelFiltro,
  rangoDelMes,
  resumenDeAsistencia,
  textoPorcentaje,
  textoResumenAsistencia,
  type MarcaParaResumen,
} from "./resumen-asistencia";

const plantel = [
  { personaId: "s-ana", nombre: "Ana Pérez" },
  { personaId: "s-leo", nombre: "Leo Díaz" },
  { personaId: "s-noa", nombre: "Noa Ruiz" },
];

function marca(
  sesionId: string,
  personaId: string,
  presencia: MarcaParaResumen["presencia"],
  extras: Partial<Pick<MarcaParaResumen, "participacion" | "justificada">> = {},
): MarcaParaResumen {
  if (presencia === "presente") {
    return {
      sesionId,
      personaId,
      presencia,
      participacion: extras.participacion ?? "normal",
      justificada: extras.justificada ?? false,
    };
  }
  return {
    sesionId,
    personaId,
    presencia,
    participacion: null,
    justificada: extras.justificada ?? false,
  };
}

describe("resumen de asistencia de la división-año", () => {
  it("el % cuenta todos los Presente, también no entrenó, sobre sesiones computadas", () => {
    const filas = resumenDeAsistencia({
      plantel,
      sesiones: [
        { id: "s1", fecha: "2026-03-03", suspendida: false },
        { id: "s2", fecha: "2026-03-10", suspendida: false },
        { id: "s3", fecha: "2026-03-17", suspendida: true },
        { id: "s4", fecha: "2026-03-24", suspendida: false },
        { id: "s5", fecha: "2026-04-07", suspendida: false },
        { id: "s6", fecha: "2026-01-05", suspendida: false },
      ],
      marcas: [
        marca("s1", "s-ana", "presente"),
        marca("s1", "s-leo", "ausente"),
        marca("s1", "s-noa", "ausente", { justificada: true }),
        marca("s2", "s-ana", "presente", { participacion: "diferenciado" }),
        marca("s2", "s-leo", "presente"),
        marca("s2", "s-noa", "ausente"),
        marca("s5", "s-ana", "presente", { participacion: "no_entreno" }),
        marca("s5", "s-leo", "ausente"),
        marca("s5", "s-baja", "presente"),
        marca("s6", "s-ana", "ausente"),
      ],
      rango: rangoDelAnio(2026),
    });

    // s1, s2, s5, s6 computadas (s3 suspendida, s4 sin marcas). Ana: 3 presentes / 4.
    expect(filas).toEqual([
      {
        personaId: "s-ana",
        nombre: "Ana Pérez",
        presentes: 3,
        normales: 1,
        diferenciados: 1,
        noEntreno: 1,
        ausentes: 1,
        justificados: 0,
        sinJustificar: 1,
        computadas: 4,
        porcentaje: 75,
      },
      {
        personaId: "s-leo",
        nombre: "Leo Díaz",
        presentes: 1,
        normales: 1,
        diferenciados: 0,
        noEntreno: 0,
        ausentes: 2,
        justificados: 0,
        sinJustificar: 2,
        computadas: 4,
        porcentaje: 25,
      },
      {
        personaId: "s-noa",
        nombre: "Noa Ruiz",
        presentes: 0,
        normales: 0,
        diferenciados: 0,
        noEntreno: 0,
        ausentes: 1,
        justificados: 1,
        sinJustificar: 1,
        computadas: 4,
        porcentaje: 0,
      },
    ]);
    expect(textoPorcentaje(75)).toBe("75 %");
    expect(filas.map((fila) => fila.personaId)).not.toContain("s-baja");
  });

  it("un mes o un rango recalculan, y sin computadas el porcentaje queda vacío", () => {
    const sesiones = [
      { id: "s1", fecha: "2026-03-03", suspendida: false },
      { id: "s2", fecha: "2026-03-10", suspendida: false },
      { id: "s3", fecha: "2026-03-17", suspendida: true },
      { id: "s4", fecha: "2026-03-24", suspendida: false },
      { id: "s5", fecha: "2026-04-07", suspendida: false },
      { id: "s6", fecha: "2026-01-05", suspendida: false },
    ];
    const marcas: MarcaParaResumen[] = [
      marca("s1", "s-ana", "presente"),
      marca("s1", "s-leo", "ausente"),
      marca("s1", "s-noa", "ausente", { justificada: true }),
      marca("s2", "s-ana", "presente"),
      marca("s2", "s-leo", "presente"),
      marca("s2", "s-noa", "ausente"),
      marca("s5", "s-ana", "presente"),
      marca("s5", "s-leo", "ausente"),
      marca("s6", "s-ana", "ausente"),
    ];

    const marzo = rangoDelFiltro(2026, { tipo: "mes", mes: 3 });
    expect(marzo).toEqual({ ok: true, rango: rangoDelMes(2026, 3) });
    if (!marzo.ok) return;
    expect(rangoDelMes(2026, 3)).toEqual({ desde: "2026-03-01", hasta: "2026-03-31" });
    expect(rangoDelMes(2024, 2)).toEqual({ desde: "2024-02-01", hasta: "2024-02-29" });

    const deMarzo = resumenDeAsistencia({ plantel, sesiones, marcas, rango: marzo.rango });
    expect(deMarzo.find((fila) => fila.personaId === "s-ana")).toMatchObject({
      presentes: 2,
      ausentes: 0,
      justificados: 0,
      computadas: 2,
      porcentaje: 100,
    });
    expect(deMarzo.find((fila) => fila.personaId === "s-leo")).toMatchObject({
      presentes: 1,
      ausentes: 1,
      computadas: 2,
      porcentaje: 50,
    });

    const rango = rangoDelFiltro(2026, {
      tipo: "rango",
      desde: "2026-03-10",
      hasta: "2026-04-07",
    });
    expect(rango).toEqual({
      ok: true,
      rango: { desde: "2026-03-10", hasta: "2026-04-07" },
    });
    if (!rango.ok) return;
    const delRango = resumenDeAsistencia({ plantel, sesiones, marcas, rango: rango.rango });
    expect(delRango.find((fila) => fila.personaId === "s-ana")).toMatchObject({
      presentes: 2,
      ausentes: 0,
      computadas: 2,
      porcentaje: 100,
    });
    expect(delRango.find((fila) => fila.personaId === "s-noa")).toMatchObject({
      presentes: 0,
      ausentes: 1,
      justificados: 0,
      computadas: 2,
      porcentaje: 0,
    });

    const anio = rangoDelFiltro(2026, { tipo: "anio" });
    expect(anio).toEqual({ ok: true, rango: { desde: "2026-01-01", hasta: "2026-12-31" } });

    const invertido = rangoDelFiltro(2026, {
      tipo: "rango",
      desde: "2026-04-01",
      hasta: "2026-03-01",
    });
    expect(invertido).toEqual({
      ok: false,
      error: "La fecha desde tiene que ser anterior o igual a la fecha hasta.",
    });

    const febrero = resumenDeAsistencia({
      plantel,
      sesiones,
      marcas,
      rango: rangoDelMes(2026, 2),
    });
    expect(febrero[0]).toMatchObject({
      presentes: 0,
      ausentes: 0,
      justificados: 0,
      computadas: 0,
      porcentaje: null,
    });
    expect(textoPorcentaje(null)).toBe("—");
    expect(textoResumenAsistencia(febrero[0]!)).toBe(
      "— (0 de 0) · Presentes 0 (N 0 · D 0 · No 0) · Ausentes 0 (J 0 · S 0)",
    );
  });

  it("el texto del resumen de Persona incluye % y desglose completo (#151)", () => {
    expect(
      textoResumenAsistencia({
        presentes: 42,
        normales: 30,
        diferenciados: 9,
        noEntreno: 3,
        ausentes: 3,
        justificados: 5,
        sinJustificar: 3,
        computadas: 50,
        porcentaje: 84,
      }),
    ).toBe(
      "84 % (42 de 50) · Presentes 42 (N 30 · D 9 · No 3) · Ausentes 8 (J 5 · S 3)",
    );
  });
});
