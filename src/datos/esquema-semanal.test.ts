import { describe, expect, it } from "vitest";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA } from "@/dominio/archivado";
import { periodoEfectivoDeDivisionAnio } from "@/dominio/division-anio";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import type { EntradaEsquemaSemanal } from "@/dominio/esquema-semanal";
import {
  eliminarEsquemaEnDivisionAnio,
  guardarEsquemaEnDivisionAnio,
  listarEsquemasDeLaDivisionAnio,
  type AlmacenEsquemaSemanal,
  type AnioDeDivision,
  type EsquemaGuardado,
  type InstalacionDelClub,
} from "./esquema-semanal";
import type { AlmacenSesiones } from "./sesiones";

/** El calendario se prueba en sesiones.test.ts. Acá el esquema no deja rastro. */
const sesiones: AlmacenSesiones = {
  async buscarAnio() {
    return null;
  },
  async nombreDivision() {
    return null;
  },
  async listarDelClub() {
    return [];
  },
  async datosDeInstalacion() {
    return null;
  },
  async insertar(filas) {
    return filas.map((fila, indice) => ({ ...fila, id: `olvidada-${indice}`, tieneAsistencia: false }));
  },
  async actualizarGenerada() {
    return true;
  },
  async borrar() {},
  async reprogramar() {
    return false;
  },
  async fijarSuspension() {
    return false;
  },
};

const division = { id: "div-m18", clubId: "club-1", deporteId: "rugby" };

function entrada(parcial: Partial<EntradaEsquemaSemanal> = {}): EntradaEsquemaSemanal {
  return {
    dias: [2, 4],
    horaInicio: "19:00",
    horaFin: "20:30",
    modoLugar: "instalacion",
    instalacionId: "cancha-1",
    nota: "media cancha norte",
    lugarExterno: "",
    lugarExternoMapsUrl: "",
    ...parcial,
  };
}

function mundo() {
  const anios: AnioDeDivision[] = [];
  const esquemas: EsquemaGuardado[] = [];
  const instalaciones = new Map<string, InstalacionDelClub>([
    [
      "cancha-1",
      { sedeId: "sede-1", sedeNombre: "Sede Central", instalacionNombre: "Cancha 1" },
    ],
  ]);
  let n = 0;

  const almacen: AlmacenEsquemaSemanal = {
    async buscarAnio(divisionId, anio) {
      return anios.find((fila) => fila.divisionId === divisionId && fila.anio === anio) ?? null;
    },
    async nombreDivision(divisionId) {
      if (divisionId === division.id) return "M18";
      if (divisionId === "div-m16") return "M16";
      return null;
    },
    async listarDelClub(clubId) {
      return esquemas
        .filter((fila) => fila.clubId === clubId)
        .map((fila) => {
          const anio = anios.find((item) => item.id === fila.divisionAnioId);
          const periodo = periodoEfectivoDeDivisionAnio({
            anio: fila.anio,
            inicio: anio?.inicioActividades ?? null,
            fin: anio?.finActividades ?? null,
          });
          return { ...fila, periodo: { inicio: periodo.inicio, fin: periodo.fin } };
        });
    },
    async fijarPeriodo(divisionAnioId, inicio, fin) {
      const anio = anios.find((fila) => fila.id === divisionAnioId);
      if (!anio) return false;
      anio.inicioActividades = inicio;
      anio.finActividades = fin;
      return true;
    },
    async datosDeInstalacion(_clubId, instalacionId) {
      return instalaciones.get(instalacionId) ?? null;
    },
    async insertar(datos) {
      const creada: EsquemaGuardado = { ...datos, id: `esq-${++n}` };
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
      return true;
    },
  };

  return { anios, esquemas, almacen };
}

function abrir(anios: AnioDeDivision[], anio = 2026, divisionId = division.id) {
  const fila: AnioDeDivision = {
    id: `anio-${divisionId}-${anio}`,
    divisionId,
    clubId: division.clubId,
    deporteId: division.deporteId,
    anio,
    inicioActividades: null,
    finActividades: null,
  };
  anios.push(fila);
  return fila;
}

describe("esquemas de la división-año", () => {
  it("materializa el año al guardar el primer esquema y lo deja colgado de ese año", async () => {
    const { anios, esquemas, almacen } = mundo();
    const resultado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
      async () => {
        abrir(anios);
      },
    );

    expect(resultado).toEqual({ ok: true, id: "esq-1" });
    expect(esquemas).toHaveLength(1);
    expect(esquemas[0]?.divisionAnioId).toBe("anio-div-m18-2026");
    expect(esquemas[0]?.anio).toBe(2026);
    expect(esquemas[0]?.instalacionId).toBe("cancha-1");
    expect(esquemas[0]?.nota).toBe("media cancha norte");
  });

  it("no guarda un esquema si el año no existe", async () => {
    const { esquemas, almacen } = mundo();
    const resultado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    expect(resultado).toEqual({
      ok: false,
      error: "Esa división-año no está abierta.",
    });
    expect(esquemas).toHaveLength(0);
  });

  it("no guarda en un año pasado ni en uno archivado", async () => {
    const { anios, almacen } = mundo();
    abrir(anios, 2025);
    const pasado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2025,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    expect(pasado).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });

    abrir(anios, 2026);
    const archivado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: true,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    expect(archivado).toEqual({ ok: false, error: MENSAJE_ARCHIVADO_SOLO_LECTURA });
  });

  it("guarda igual si comparte cancha y el listado avisa sin frenar", async () => {
    const { anios, almacen } = mundo();
    const m18 = abrir(anios, 2026, division.id);
    const m16 = abrir(anios, 2026, "div-m16");
    await guardarEsquemaEnDivisionAnio(
      {
        divisionId: "div-m16",
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );

    const guardado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    expect(guardado.ok).toBe(true);

    const vista = await listarEsquemasDeLaDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026 },
      almacen,
    );
    expect(vista.esquemas.map((fila) => fila.aviso)).toEqual(["Comparte cancha con M16"]);
    expect(vista.otros.map((fila) => fila.divisionAnioId)).toEqual([m16.id]);
    expect(vista.esquemas[0]?.divisionAnioId).toBe(m18.id);
  });

  it("un lugar externo no genera aviso", async () => {
    const { anios, almacen } = mundo();
    abrir(anios);
    abrir(anios, 2026, "div-m16");
    const externo: EntradaEsquemaSemanal = entrada({
      modoLugar: "externo",
      instalacionId: "",
      nota: "",
      lugarExterno: "Parque Municipal",
    });
    await guardarEsquemaEnDivisionAnio(
      {
        divisionId: "div-m16",
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: externo,
      },
      almacen,
      sesiones,
    );
    await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: externo,
      },
      almacen,
      sesiones,
    );
    const vista = await listarEsquemasDeLaDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026 },
      almacen,
    );
    expect(vista.esquemas[0]?.aviso).toBeNull();
    expect(vista.esquemas[0]?.lugarExterno).toBe("Parque Municipal");
  });

  it("edita el esquema con las mismas validaciones", async () => {
    const { anios, almacen } = mundo();
    abrir(anios);
    const creado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    if (!creado.ok) throw new Error(creado.error);

    const editado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: creado.id,
        entrada: entrada({ dias: [6], horaInicio: "10:00", horaFin: "12:00" }),
      },
      almacen,
      sesiones,
    );
    expect(editado).toEqual({ ok: true, id: creado.id });

    const invalido = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: creado.id,
        entrada: entrada({ dias: [] }),
      },
      almacen,
      sesiones,
    );
    expect(invalido.ok).toBe(false);

    const vista = await listarEsquemasDeLaDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026 },
      almacen,
    );
    expect(vista.esquemas[0]?.dias).toEqual([6]);
    expect(vista.esquemas[0]?.horaInicio).toBe("10:00");
  });

  it("borra el esquema de ese año y no toca otro", async () => {
    const { anios, esquemas, almacen } = mundo();
    abrir(anios);
    abrir(anios, 2026, "div-m16");
    const propio = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada({ modoLugar: "externo", lugarExterno: "Parque", instalacionId: "" }),
      },
      almacen,
      sesiones,
    );
    const ajeno = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: "div-m16",
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada(),
      },
      almacen,
      sesiones,
    );
    if (!propio.ok || !ajeno.ok) throw new Error("no se crearon");

    const borrado = await eliminarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: propio.id,
      },
      almacen,
      sesiones,
    );
    expect(borrado).toEqual({ ok: true });
    expect(esquemas.map((fila) => fila.id)).toEqual([ajeno.id]);

    const enPasado = await eliminarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2025,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: ajeno.id,
      },
      almacen,
      sesiones,
    );
    expect(enPasado).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });
    expect(esquemas).toHaveLength(1);
  });

  it("rechaza una instalación que no es del club", async () => {
    const { anios, esquemas, almacen } = mundo();
    abrir(anios);
    const resultado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        archivado: false,
        esquemaId: null,
        entrada: entrada({ instalacionId: "cancha-ajena" }),
      },
      almacen,
      sesiones,
    );
    expect(resultado).toEqual({ ok: false, error: "Esa instalación no es del club." });
    expect(esquemas).toHaveLength(0);
  });
});
