import { describe, expect, it } from "vitest";
import { textoComparteCancha } from "./esquema-semanal";
import {
  divisionesQueCompartenCanchaEnSesion,
  filtroInicial,
  motivoDeSuspension,
  ocurrenciasDelEsquema,
  planAlCambiarEsquema,
  sesionEntraEnFiltro,
  textoFechaSesion,
  validarSesionPuntual,
  type SesionParaPlan,
} from "./sesion-entrenamiento";

describe("sesiones generadas desde el esquema", () => {
  it("repite cada día elegido entre el inicio y el fin, inclusive, con el horario y el lugar", () => {
    const sesiones = ocurrenciasDelEsquema({
      inicio: "2026-03-02",
      fin: "2026-03-12",
      dias: [2, 4],
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: "cancha-1",
      nota: "media cancha norte",
      lugarExterno: null,
    });

    expect(sesiones.map((sesion) => sesion.fecha)).toEqual([
      "2026-03-03",
      "2026-03-05",
      "2026-03-10",
      "2026-03-12",
    ]);
    expect(sesiones[0]).toMatchObject({
      fechaEsquema: "2026-03-03",
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: "cancha-1",
      nota: "media cancha norte",
      lugarExterno: null,
    });
  });
});

function sesion(parcial: Partial<SesionParaPlan> & Pick<SesionParaPlan, "id" | "fecha">): SesionParaPlan {
  return {
    esquemaId: "esq-1",
    origen: "esquema",
    fechaEsquema: parcial.fecha,
    horaInicio: "19:00",
    horaFin: "20:30",
    instalacionId: "cancha-1",
    nota: null,
    lugarExterno: null,
    suspendida: false,
    modificada: false,
    tieneAsistencia: false,
    ...parcial,
  };
}

describe("al cambiar el esquema", () => {
  it("regenera las futuras sin cambios y deja quietas las pasadas, las suspendidas, las modificadas y las que tienen asistencia", () => {
    const deseadas = ocurrenciasDelEsquema({
      inicio: "2026-03-02",
      fin: "2026-03-26",
      dias: [3, 4],
      horaInicio: "18:00",
      horaFin: "19:30",
      instalacionId: "cancha-2",
      nota: null,
      lugarExterno: null,
    });
    const plan = planAlCambiarEsquema({
      esquemaId: "esq-1",
      deseadas,
      hoy: "2026-03-06",
      rellenarPasadas: false,
      existentes: [
        sesion({ id: "pasado-mar", fecha: "2026-03-03" }),
        sesion({ id: "pasado-jue", fecha: "2026-03-05" }),
        sesion({ id: "futuro-mar", fecha: "2026-03-10" }),
        sesion({
          id: "reprogramada",
          fecha: "2026-03-20",
          fechaEsquema: "2026-03-12",
          modificada: true,
          horaInicio: "10:00",
          horaFin: "11:00",
        }),
        sesion({ id: "suspendida", fecha: "2026-03-17", suspendida: true }),
        sesion({ id: "con-asistencia", fecha: "2026-03-19", tieneAsistencia: true }),
        sesion({ id: "jueves-plano", fecha: "2026-03-26" }),
        sesion({
          id: "extra",
          fecha: "2026-03-18",
          esquemaId: null,
          origen: "extra",
          fechaEsquema: null,
        }),
      ],
    });

    expect(plan.crear.map((item) => item.fecha)).toEqual([
      "2026-03-11",
      "2026-03-18",
      "2026-03-25",
    ]);
    expect(plan.crear[0]).toMatchObject({
      horaInicio: "18:00",
      horaFin: "19:30",
      instalacionId: "cancha-2",
    });
    expect(plan.actualizar.map((item) => item.id)).toEqual(["jueves-plano"]);
    expect(plan.actualizar[0]?.ocurrencia).toMatchObject({
      fecha: "2026-03-26",
      horaInicio: "18:00",
      instalacionId: "cancha-2",
    });
    expect(plan.borrar).toEqual(["futuro-mar"]);
    expect(plan.conservar.sort()).toEqual(
      ["con-asistencia", "extra", "pasado-jue", "pasado-mar", "reprogramada", "suspendida"].sort(),
    );
  });

  it("al crear el esquema también deja las ocurrencias ya pasadas del período", () => {
    const deseadas = ocurrenciasDelEsquema({
      inicio: "2026-03-02",
      fin: "2026-03-05",
      dias: [2, 4],
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: null,
      nota: null,
      lugarExterno: "Parque Municipal",
    });
    const plan = planAlCambiarEsquema({
      esquemaId: "esq-nueva",
      deseadas,
      existentes: [],
      hoy: "2026-03-04",
      rellenarPasadas: true,
    });
    expect(plan.crear.map((item) => item.fecha)).toEqual(["2026-03-03", "2026-03-05"]);
    expect(plan.crear[0]?.lugarExterno).toBe("Parque Municipal");
  });
});

describe("lista de sesiones", () => {
  const hoy = "2026-12-13";

  it("arranca en las próximas del mes actual, y en un año pasado muestra diciembre como pasadas", () => {
    expect(filtroInicial(2026, hoy)).toEqual({ modo: "proximas", mes: "2026-12" });
    expect(filtroInicial(2027, hoy)).toEqual({ modo: "proximas", mes: "2027-01" });
    expect(filtroInicial(2025, hoy)).toEqual({ modo: "pasadas", mes: "2025-12" });
  });

  it("filtra por mes y por próximas o pasadas; hoy todavía es próxima", () => {
    const diciembre = { modo: "proximas" as const, mes: "2026-12" };
    expect(sesionEntraEnFiltro("2026-12-15", diciembre, hoy)).toBe(true);
    expect(sesionEntraEnFiltro("2026-12-13", diciembre, hoy)).toBe(true);
    expect(sesionEntraEnFiltro("2026-12-01", diciembre, hoy)).toBe(false);
    expect(sesionEntraEnFiltro("2026-11-30", diciembre, hoy)).toBe(false);
    expect(sesionEntraEnFiltro("2026-12-01", { modo: "pasadas", mes: "2026-12" }, hoy)).toBe(true);
    expect(sesionEntraEnFiltro("2026-12-13", { modo: "pasadas", mes: "2026-12" }, hoy)).toBe(false);
  });

  it("muestra el día y la fecha corta", () => {
    expect(textoFechaSesion("2026-12-15")).toBe("Mar 15/12");
    expect(textoFechaSesion("2026-12-20")).toBe("Dom 20/12");
  });
});

describe("cancha compartida entre sesiones", () => {
  const m18 = {
    id: "s-m18",
    divisionAnioId: "anio-m18",
    divisionNombre: "M18",
    fecha: "2026-12-15",
    horaInicio: "19:00",
    horaFin: "20:30",
    instalacionId: "cancha-1",
    suspendida: false,
  };

  it("avisa si otra división-año se pisa en fecha, instalación y horario, y no bloquea un borde exacto", () => {
    const nombres = divisionesQueCompartenCanchaEnSesion(m18, [
      {
        ...m18,
        id: "s-m16",
        divisionAnioId: "anio-m16",
        divisionNombre: "M16",
        horaInicio: "20:00",
        horaFin: "21:00",
      },
      {
        ...m18,
        id: "s-borde",
        divisionAnioId: "anio-m14",
        divisionNombre: "M14",
        horaInicio: "20:30",
        horaFin: "21:30",
      },
    ]);
    expect(textoComparteCancha(nombres)).toBe("Comparte cancha con M16");
  });

  it("no avisa si la otra está suspendida, es lugar externo o es la misma división", () => {
    expect(
      divisionesQueCompartenCanchaEnSesion(m18, [
        {
          ...m18,
          id: "s-lluvia",
          divisionAnioId: "anio-m16",
          divisionNombre: "M16",
          suspendida: true,
        },
        {
          ...m18,
          id: "s-misma",
          divisionNombre: "M18 bis",
        },
        {
          ...m18,
          id: "s-externa",
          divisionAnioId: "anio-m14",
          divisionNombre: "M14",
          instalacionId: null,
        },
      ]),
    ).toEqual([]);
  });
});

describe("sesión puntual", () => {
  it("acepta un extra dentro del año con hora de inicio anterior al fin y un solo lugar", () => {
    const decision = validarSesionPuntual({
      anio: 2026,
      instalacionEsDelClub: true,
      entrada: {
        fecha: "2026-12-20",
        horaInicio: "9:00",
        horaFin: "10:30",
        modoLugar: "instalacion",
        instalacionId: "cancha-2",
        nota: "cancha entera",
        lugarExterno: "",
      },
    });
    expect(decision).toEqual({
      ok: true,
      sesion: {
        fecha: "2026-12-20",
        horaInicio: "09:00",
        horaFin: "10:30",
        instalacionId: "cancha-2",
        nota: "cancha entera",
        lugarExterno: null,
      },
    });
  });

  it("rechaza fecha de otro año, horario invertido y lugar vacío", () => {
    expect(
      validarSesionPuntual({
        anio: 2026,
        instalacionEsDelClub: true,
        entrada: {
          fecha: "2027-01-02",
          horaInicio: "19:00",
          horaFin: "20:00",
          modoLugar: "externo",
          instalacionId: "",
          nota: "",
          lugarExterno: "Parque",
        },
      }),
    ).toEqual({ ok: false, error: "La fecha tiene que estar dentro de 2026." });

    expect(
      validarSesionPuntual({
        anio: 2026,
        instalacionEsDelClub: true,
        entrada: {
          fecha: "2026-12-20",
          horaInicio: "20:00",
          horaFin: "19:00",
          modoLugar: "externo",
          instalacionId: "",
          nota: "",
          lugarExterno: "Parque",
        },
      }).ok,
    ).toBe(false);
  });

  it("el motivo de suspensión es opcional", () => {
    expect(motivoDeSuspension("  lluvia  ")).toEqual({ ok: true, motivo: "lluvia" });
    expect(motivoDeSuspension("   ")).toEqual({ ok: true, motivo: null });
  });
});
