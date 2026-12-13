import { describe, expect, it } from "vitest";
import {
  rangoDelAnio,
  rangoDelFiltro,
  rangoDelMes,
  resumenDeAsistencia,
  textoPorcentaje,
  textoResumenAsistencia,
} from "./resumen-asistencia";

const plantel = [
  { personaId: "s-ana", nombre: "Ana Pérez" },
  { personaId: "s-leo", nombre: "Leo Díaz" },
  { personaId: "s-noa", nombre: "Noa Ruiz" },
];

describe("resumen de asistencia de la división-año", () => {
  it("cuenta presentes, ausentes y justificados solo en sesiones computadas del plantel", () => {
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
        { sesionId: "s1", personaId: "s-ana", estado: "presente" },
        { sesionId: "s1", personaId: "s-leo", estado: "ausente" },
        { sesionId: "s1", personaId: "s-noa", estado: "justificado" },
        { sesionId: "s2", personaId: "s-ana", estado: "presente" },
        { sesionId: "s2", personaId: "s-leo", estado: "presente" },
        { sesionId: "s2", personaId: "s-noa", estado: "ausente" },
        { sesionId: "s5", personaId: "s-ana", estado: "presente" },
        { sesionId: "s5", personaId: "s-leo", estado: "ausente" },
        { sesionId: "s5", personaId: "s-baja", estado: "presente" },
        { sesionId: "s6", personaId: "s-ana", estado: "ausente" },
      ],
      rango: rangoDelAnio(2026),
    });

    expect(filas).toEqual([
      {
        personaId: "s-ana",
        nombre: "Ana Pérez",
        presentes: 3,
        ausentes: 1,
        justificados: 0,
        computadas: 4,
        porcentaje: 75,
      },
      {
        personaId: "s-leo",
        nombre: "Leo Díaz",
        presentes: 1,
        ausentes: 2,
        justificados: 0,
        computadas: 4,
        porcentaje: 25,
      },
      {
        personaId: "s-noa",
        nombre: "Noa Ruiz",
        presentes: 0,
        ausentes: 1,
        justificados: 1,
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
    const marcas = [
      { sesionId: "s1", personaId: "s-ana", estado: "presente" as const },
      { sesionId: "s1", personaId: "s-leo", estado: "ausente" as const },
      { sesionId: "s1", personaId: "s-noa", estado: "justificado" as const },
      { sesionId: "s2", personaId: "s-ana", estado: "presente" as const },
      { sesionId: "s2", personaId: "s-leo", estado: "presente" as const },
      { sesionId: "s2", personaId: "s-noa", estado: "ausente" as const },
      { sesionId: "s5", personaId: "s-ana", estado: "presente" as const },
      { sesionId: "s5", personaId: "s-leo", estado: "ausente" as const },
      { sesionId: "s6", personaId: "s-ana", estado: "ausente" as const },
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
    expect(textoResumenAsistencia(febrero[0]!)).toBe("0 P · 0 A · 0 J · —");
  });
});
