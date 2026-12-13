import { describe, expect, it } from "vitest";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import type { EntradaEsquemaSemanal } from "@/dominio/esquema-semanal";
import { sesionEntraEnFiltro, type EntradaSesionPuntual } from "@/dominio/sesion-entrenamiento";
import {
  eliminarEsquemaEnDivisionAnio,
  guardarEsquemaEnDivisionAnio,
  type AlmacenEsquemaSemanal,
  type AnioDeDivision,
  type EsquemaGuardado,
  type InstalacionDelClub,
} from "./esquema-semanal";
import {
  agregarEntrenamientoExtra,
  listarSesionesDeLaDivisionAnio,
  reprogramarSesionEnDivisionAnio,
  suspenderSesionEnDivisionAnio,
  type AlmacenSesiones,
  type SesionPersistida,
} from "./sesiones";

const division = { id: "div-m18", clubId: "club-1", deporteId: "rugby" };

function entradaEsquema(parcial: Partial<EntradaEsquemaSemanal> = {}): EntradaEsquemaSemanal {
  return {
    inicio: "2026-03-02",
    fin: "2026-03-12",
    dias: [2, 4],
    horaInicio: "19:00",
    horaFin: "20:30",
    modoLugar: "instalacion",
    instalacionId: "cancha-1",
    nota: "media cancha norte",
    lugarExterno: "",
    ...parcial,
  };
}

function entradaPuntual(parcial: Partial<EntradaSesionPuntual> = {}): EntradaSesionPuntual {
  return {
    fecha: "2026-12-20",
    horaInicio: "09:00",
    horaFin: "10:30",
    modoLugar: "externo",
    instalacionId: "",
    nota: "",
    lugarExterno: "Parque Municipal",
    ...parcial,
  };
}

function mundo() {
  const anios: AnioDeDivision[] = [];
  const esquemas: EsquemaGuardado[] = [];
  const sesiones: SesionPersistida[] = [];
  const instalaciones = new Map<string, InstalacionDelClub>([
    [
      "cancha-1",
      { sedeId: "sede-1", sedeNombre: "Sede Central", instalacionNombre: "Cancha 1" },
    ],
    [
      "cancha-2",
      { sedeId: "sede-1", sedeNombre: "Sede Central", instalacionNombre: "Cancha 2" },
    ],
  ]);
  let nEsquema = 0;
  let nSesion = 0;

  const almacenEsquemas: AlmacenEsquemaSemanal = {
    async buscarAnio(divisionId, anio) {
      return anios.find((fila) => fila.divisionId === divisionId && fila.anio === anio) ?? null;
    },
    async nombreDivision(divisionId) {
      if (divisionId === division.id) return "M18";
      if (divisionId === "div-m16") return "M16";
      return null;
    },
    async listarDelClub(clubId) {
      return esquemas.filter((fila) => fila.clubId === clubId);
    },
    async datosDeInstalacion(_clubId, instalacionId) {
      return instalaciones.get(instalacionId) ?? null;
    },
    async insertar(datos) {
      const creada: EsquemaGuardado = { ...datos, id: `esq-${++nEsquema}` };
      esquemas.push(creada);
      return creada;
    },
    async actualizar(esquemaId, divisionAnioId, datos) {
      const fila = esquemas.find(
        (item) => item.id === esquemaId && item.divisionAnioId === divisionAnioId,
      );
      if (!fila) return null;
      Object.assign(fila, datos);
      return fila;
    },
    async borrar(esquemaId, divisionAnioId) {
      const indice = esquemas.findIndex(
        (item) => item.id === esquemaId && item.divisionAnioId === divisionAnioId,
      );
      if (indice < 0) return false;
      esquemas.splice(indice, 1);
      for (const sesion of sesiones) {
        if (sesion.esquemaId === esquemaId) sesion.esquemaId = null;
      }
      return true;
    },
  };

  const almacenSesiones: AlmacenSesiones = {
    buscarAnio: almacenEsquemas.buscarAnio,
    nombreDivision: almacenEsquemas.nombreDivision,
    async listarDelClub(clubId) {
      return sesiones.filter((fila) => fila.clubId === clubId);
    },
    datosDeInstalacion: almacenEsquemas.datosDeInstalacion,
    async insertar(filas) {
      const creadas = filas.map((fila) => {
        const creada: SesionPersistida = { ...fila, id: `ses-${++nSesion}`, tieneAsistencia: false };
        sesiones.push(creada);
        return creada;
      });
      return creadas;
    },
    async actualizarGenerada(id, datos) {
      const fila = sesiones.find((item) => item.id === id);
      if (!fila || fila.modificada || fila.suspendida || fila.tieneAsistencia) return false;
      Object.assign(fila, datos);
      return true;
    },
    async borrar(ids) {
      const sacar = new Set(ids);
      for (let i = sesiones.length - 1; i >= 0; i -= 1) {
        const fila = sesiones[i];
        if (fila && sacar.has(fila.id)) sesiones.splice(i, 1);
      }
    },
    async reprogramar(id, divisionAnioId, datos) {
      const fila = sesiones.find((item) => item.id === id && item.divisionAnioId === divisionAnioId);
      if (!fila) return false;
      Object.assign(fila, datos, { modificada: true });
      return true;
    },
    async fijarSuspension(id, divisionAnioId, suspendida, motivo) {
      const fila = sesiones.find((item) => item.id === id && item.divisionAnioId === divisionAnioId);
      if (!fila) return false;
      fila.suspendida = suspendida;
      fila.motivoSuspension = motivo;
      return true;
    },
  };

  return { anios, sesiones, almacenEsquemas, almacenSesiones };
}

function abrir(anios: AnioDeDivision[], anio = 2026, divisionId = division.id) {
  anios.push({
    id: `anio-${divisionId}-${anio}`,
    divisionId,
    clubId: division.clubId,
    deporteId: division.deporteId,
    anio,
  });
}

const base = {
  divisionId: division.id,
  clubId: division.clubId,
  anio: 2026,
  anioEnCurso: 2026,
  archivado: false,
};

describe("sesiones de la división-año", () => {
  it("genera una sesión por cada día del esquema, con su horario y lugar", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    const guardado = await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-03-06", entrada: entradaEsquema() },
      almacenEsquemas,
      almacenSesiones,
    );
    expect(guardado.ok).toBe(true);

    const lista = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(lista.sesiones.map((sesion) => sesion.fecha)).toEqual([
      "2026-03-03",
      "2026-03-05",
      "2026-03-10",
      "2026-03-12",
    ]);
    expect(lista.sesiones[0]).toMatchObject({
      fechaTexto: "Mar 3/3",
      horaInicio: "19:00",
      horaFin: "20:30",
      lugarTexto: "Sede Central · Cancha 1 (media cancha norte)",
      origen: "esquema",
      modificada: false,
      suspendida: false,
      aviso: null,
    });
    const deMarzo = lista.sesiones.filter((sesion) =>
      sesionEntraEnFiltro(sesion.fecha, { modo: "proximas", mes: "2026-03" }, "2026-03-06"),
    );
    expect(deMarzo.map((sesion) => sesion.fecha)).toEqual(["2026-03-10", "2026-03-12"]);
  });

  it("al editar el esquema actualiza las futuras planas y no toca pasadas, modificadas ni con asistencia", async () => {
    const { anios, sesiones, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    const creado = await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-03-01", entrada: entradaEsquema() },
      almacenEsquemas,
      almacenSesiones,
    );
    if (!creado.ok) throw new Error(creado.error);

    const jueves = sesiones.find((fila) => fila.fecha === "2026-03-12");
    const martes = sesiones.find((fila) => fila.fecha === "2026-03-10");
    if (!jueves || !martes) throw new Error("faltan sesiones");
    const reprogramada = await reprogramarSesionEnDivisionAnio(
      {
        ...base,
        sesionId: jueves.id,
        entrada: entradaPuntual({
          fecha: "2026-03-12",
          horaInicio: "10:00",
          horaFin: "11:00",
          modoLugar: "instalacion",
          instalacionId: "cancha-2",
          nota: "",
          lugarExterno: "",
        }),
      },
      almacenSesiones,
    );
    expect(reprogramada).toEqual({ ok: true });
    martes.tieneAsistencia = true;

    const editado = await guardarEsquemaEnDivisionAnio(
      {
        ...base,
        esquemaId: creado.id,
        hoy: "2026-03-06",
        entrada: entradaEsquema({
          fin: "2026-03-19",
          dias: [4],
          horaInicio: "18:00",
          horaFin: "19:30",
          instalacionId: "cancha-2",
          nota: "",
        }),
      },
      almacenEsquemas,
      almacenSesiones,
    );
    expect(editado.ok).toBe(true);

    const lista = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    const porFecha = Object.fromEntries(lista.sesiones.map((sesion) => [sesion.fecha, sesion]));
    expect(porFecha["2026-03-03"]).toMatchObject({ horaInicio: "19:00", instalacionId: "cancha-1" });
    expect(porFecha["2026-03-05"]).toMatchObject({ horaInicio: "19:00", instalacionId: "cancha-1" });
    expect(porFecha["2026-03-10"]).toMatchObject({
      horaInicio: "19:00",
      instalacionId: "cancha-1",
      modificada: false,
    });
    expect(porFecha["2026-03-12"]).toMatchObject({
      horaInicio: "10:00",
      horaFin: "11:00",
      instalacionId: "cancha-2",
      modificada: true,
      lugarTexto: "Sede Central · Cancha 2",
    });
    expect(porFecha["2026-03-19"]).toMatchObject({
      horaInicio: "18:00",
      horaFin: "19:30",
      instalacionId: "cancha-2",
      origen: "esquema",
    });
    expect(lista.sesiones.map((sesion) => sesion.fecha)).toEqual([
      "2026-03-03",
      "2026-03-05",
      "2026-03-10",
      "2026-03-12",
      "2026-03-19",
    ]);
  });

  it("al borrar el esquema saca las futuras planas y deja las pasadas y las suspendidas", async () => {
    const { anios, sesiones, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    const creado = await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-03-01", entrada: entradaEsquema() },
      almacenEsquemas,
      almacenSesiones,
    );
    if (!creado.ok) throw new Error(creado.error);
    const futura = sesiones.find((fila) => fila.fecha === "2026-03-10");
    if (!futura) throw new Error("falta la del martes");
    await suspenderSesionEnDivisionAnio(
      { ...base, sesionId: futura.id, motivo: "lluvia", suspendida: true },
      almacenSesiones,
    );

    const borrado = await eliminarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: creado.id,
        hoy: "2026-03-06",
      },
      almacenEsquemas,
      almacenSesiones,
    );
    expect(borrado).toEqual({ ok: true });

    const lista = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(lista.sesiones.map((sesion) => sesion.fecha)).toEqual([
      "2026-03-03",
      "2026-03-05",
      "2026-03-10",
    ]);
    expect(lista.sesiones.find((sesion) => sesion.fecha === "2026-03-10")).toMatchObject({
      suspendida: true,
      motivoSuspension: "lluvia",
    });
    expect(lista.sesiones.find((sesion) => sesion.fecha === "2026-03-12")).toBeUndefined();
  });

  it("borrar un esquema de otra división no toca sus sesiones", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    abrir(anios, 2026, "div-m16");
    const ajeno = await guardarEsquemaEnDivisionAnio(
      {
        ...base,
        divisionId: "div-m16",
        esquemaId: null,
        hoy: "2026-03-01",
        entrada: entradaEsquema({ inicio: "2026-03-10", fin: "2026-03-10", dias: [2] }),
      },
      almacenEsquemas,
      almacenSesiones,
    );
    if (!ajeno.ok) throw new Error(ajeno.error);

    const borrado = await eliminarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: ajeno.id,
        hoy: "2026-03-01",
      },
      almacenEsquemas,
      almacenSesiones,
    );
    expect(borrado).toEqual({ ok: false, error: "Ese esquema ya no está en este año." });

    const lista = await listarSesionesDeLaDivisionAnio(
      { ...base, divisionId: "div-m16" },
      almacenSesiones,
    );
    expect(lista.sesiones.map((sesion) => sesion.fecha)).toEqual(["2026-03-10"]);
  });

  it("reprogramar una sesión no cambia las otras", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-03-01", entrada: entradaEsquema() },
      almacenEsquemas,
      almacenSesiones,
    );
    const antes = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    const primera = antes.sesiones[0];
    const segunda = antes.sesiones[1];
    if (!primera || !segunda) throw new Error("faltan sesiones");

    const resultado = await reprogramarSesionEnDivisionAnio(
      {
        ...base,
        sesionId: primera.id,
        entrada: entradaPuntual({ fecha: "2026-03-04", horaInicio: "20:00", horaFin: "21:30" }),
      },
      almacenSesiones,
    );
    expect(resultado).toEqual({ ok: true });

    const despues = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    const movida = despues.sesiones.find((sesion) => sesion.id === primera.id);
    const intacta = despues.sesiones.find((sesion) => sesion.id === segunda.id);
    expect(movida).toMatchObject({
      fecha: "2026-03-04",
      horaInicio: "20:00",
      horaFin: "21:30",
      lugarTexto: "Lugar externo: Parque Municipal",
      modificada: true,
      origen: "esquema",
    });
    expect(intacta).toMatchObject({
      fecha: "2026-03-05",
      horaInicio: "19:00",
      horaFin: "20:30",
      modificada: false,
      instalacionId: "cancha-1",
    });
  });

  it("suspende con motivo opcional y al reactivar vuelve sin ese motivo", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-12-01", entrada: entradaEsquema({
        inicio: "2026-12-14",
        fin: "2026-12-16",
        dias: [2],
      }) },
      almacenEsquemas,
      almacenSesiones,
    );
    const lista = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    const sesion = lista.sesiones[0];
    if (!sesion) throw new Error("falta la sesión");

    const suspendida = await suspenderSesionEnDivisionAnio(
      { ...base, sesionId: sesion.id, motivo: "  ", suspendida: true },
      almacenSesiones,
    );
    expect(suspendida).toEqual({ ok: true });
    const conMarca = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(conMarca.sesiones[0]).toMatchObject({ suspendida: true, motivoSuspension: null });

    await suspenderSesionEnDivisionAnio(
      { ...base, sesionId: sesion.id, motivo: "feriado", suspendida: true },
      almacenSesiones,
    );
    const conMotivo = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(conMotivo.sesiones[0]).toMatchObject({ suspendida: true, motivoSuspension: "feriado" });

    const reactivada = await suspenderSesionEnDivisionAnio(
      { ...base, sesionId: sesion.id, motivo: "feriado", suspendida: false },
      almacenSesiones,
    );
    expect(reactivada).toEqual({ ok: true });
    const final = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(final.sesiones[0]).toMatchObject({
      suspendida: false,
      motivoSuspension: null,
      horaInicio: "19:00",
      modificada: false,
    });
  });

  it("agrega un entrenamiento extra dentro del año y no lo mezcla con el esquema", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    await guardarEsquemaEnDivisionAnio(
      { ...base, esquemaId: null, hoy: "2026-12-01", entrada: entradaEsquema({
        inicio: "2026-12-15",
        fin: "2026-12-15",
        dias: [2],
      }) },
      almacenEsquemas,
      almacenSesiones,
    );
    const extra = await agregarEntrenamientoExtra(
      { ...base, entrada: entradaPuntual() },
      almacenSesiones,
    );
    expect(extra.ok).toBe(true);

    const lista = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(lista.sesiones.map((sesion) => [sesion.fecha, sesion.origen])).toEqual([
      ["2026-12-15", "esquema"],
      ["2026-12-20", "extra"],
    ]);
    expect(lista.sesiones[1]).toMatchObject({
      fechaTexto: "Dom 20/12",
      horaInicio: "09:00",
      horaFin: "10:30",
      lugarTexto: "Lugar externo: Parque Municipal",
      modificada: false,
    });
  });

  it("avisa cancha compartida con otra división-año y no si esa sesión está suspendida", async () => {
    const { anios, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios);
    abrir(anios, 2026, "div-m16");
    await guardarEsquemaEnDivisionAnio(
      {
        ...base,
        divisionId: "div-m16",
        esquemaId: null,
        hoy: "2026-12-01",
        entrada: entradaEsquema({
          inicio: "2026-12-15",
          fin: "2026-12-15",
          dias: [2],
          horaInicio: "20:00",
          horaFin: "21:00",
          nota: "",
        }),
      },
      almacenEsquemas,
      almacenSesiones,
    );
    await guardarEsquemaEnDivisionAnio(
      {
        ...base,
        esquemaId: null,
        hoy: "2026-12-01",
        entrada: entradaEsquema({ inicio: "2026-12-15", fin: "2026-12-15", dias: [2], nota: "" }),
      },
      almacenEsquemas,
      almacenSesiones,
    );

    const conAviso = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(conAviso.sesiones[0]?.aviso).toBe("Comparte cancha con M16");

    const deM16 = await listarSesionesDeLaDivisionAnio(
      { ...base, divisionId: "div-m16" },
      almacenSesiones,
    );
    const ajena = deM16.sesiones[0];
    if (!ajena) throw new Error("falta M16");
    await suspenderSesionEnDivisionAnio(
      { ...base, divisionId: "div-m16", sesionId: ajena.id, motivo: "lluvia", suspendida: true },
      almacenSesiones,
    );
    const sinAviso = await listarSesionesDeLaDivisionAnio(base, almacenSesiones);
    expect(sinAviso.sesiones[0]?.aviso).toBeNull();
  });

  it("en un año pasado no se reprograma, no se suspende y no se agrega un extra", async () => {
    const { anios, sesiones, almacenEsquemas, almacenSesiones } = mundo();
    abrir(anios, 2025);
    const pasado = {
      divisionId: division.id,
      clubId: division.clubId,
      anio: 2025,
      anioEnCurso: 2026,
      archivado: false,
    };
    const guardado = await guardarEsquemaEnDivisionAnio(
      {
        ...pasado,
        esquemaId: null,
        entrada: entradaEsquema({ inicio: "2025-03-04", fin: "2025-03-04", dias: [2] }),
      },
      almacenEsquemas,
      almacenSesiones,
    );
    expect(guardado).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });

    sesiones.push({
      id: "ses-vieja",
      clubId: division.clubId,
      divisionAnioId: "anio-div-m18-2025",
      divisionId: division.id,
      divisionNombre: "M18",
      anio: 2025,
      esquemaId: null,
      origen: "extra",
      fechaEsquema: null,
      fecha: "2025-06-01",
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: "cancha-1",
      nota: null,
      lugarExterno: null,
      sedeId: "sede-1",
      sedeNombre: "Sede Central",
      instalacionNombre: "Cancha 1",
      suspendida: false,
      motivoSuspension: null,
      modificada: false,
      tieneAsistencia: false,
    });

    const reprogramar = await reprogramarSesionEnDivisionAnio(
      { ...pasado, sesionId: "ses-vieja", entrada: entradaPuntual({ fecha: "2025-06-02" }) },
      almacenSesiones,
    );
    const suspender = await suspenderSesionEnDivisionAnio(
      { ...pasado, sesionId: "ses-vieja", motivo: "lluvia", suspendida: true },
      almacenSesiones,
    );
    const extra = await agregarEntrenamientoExtra(
      { ...pasado, entrada: entradaPuntual({ fecha: "2025-06-08" }) },
      almacenSesiones,
    );
    expect(reprogramar).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });
    expect(suspender).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });
    expect(extra).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });

    const lista = await listarSesionesDeLaDivisionAnio(pasado, almacenSesiones);
    expect(lista.sesiones).toHaveLength(1);
    expect(lista.sesiones[0]).toMatchObject({ fecha: "2025-06-01", suspendida: false });
  });
});
