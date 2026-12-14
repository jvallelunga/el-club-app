import { describe, expect, it } from "vitest";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA } from "@/dominio/archivado";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import { planAlCambiarEsquema, type SesionParaPlan } from "@/dominio/sesion-entrenamiento";
import { rangoDelAnio, resumenDeAsistencia } from "@/dominio/resumen-asistencia";
import {
  abrirPaseDeAsistencia,
  cargarResumenDeAsistencia,
  conteosGuardadosDeSesiones,
  guardarAsistenciaDeSesion,
  type AlmacenAsistencia,
  type MarcaPersistida,
  type SesionDePase,
} from "./asistencia";

const sesionBase: SesionDePase = {
  id: "ses-1",
  clubId: "club-1",
  divisionId: "div-m18",
  divisionAnioId: "anio-1",
  divisionNombre: "M18",
  anio: 2026,
  fecha: "2026-12-15",
  horaInicio: "19:00",
  horaFin: "20:30",
  lugarTexto: "Sede Central · Cancha 1",
  suspendida: false,
  motivoSuspension: null,
};

function mundo() {
  const sesiones: SesionDePase[] = [{ ...sesionBase }];
  const plantel = [
    { personaId: "s-ana", nombre: "Ana Pérez", enConflicto: false },
    { personaId: "s-leo", nombre: "Leo Díaz", enConflicto: true },
    { personaId: "s-noa", nombre: "Noa Ruiz", enConflicto: false },
  ];
  const marcas: MarcaPersistida[] = [];

  const almacen: AlmacenAsistencia = {
    async buscarSesion(clubId, divisionId, anio, sesionId) {
      return (
        sesiones.find(
          (fila) =>
            fila.id === sesionId &&
            fila.clubId === clubId &&
            fila.divisionId === divisionId &&
            fila.anio === anio,
        ) ?? null
      );
    },
    async jugadoresDelPlantel(divisionAnioId) {
      if (divisionAnioId !== "anio-1") return [];
      return plantel.map((jugador) => ({ ...jugador }));
    },
    async marcasDeSesion(sesionId) {
      return marcas
        .filter((marca) => marca.sesionId === sesionId)
        .map(({ personaId, presencia, participacion, justificada, nota }) => ({
          personaId,
          presencia,
          participacion,
          justificada,
          nota,
        }));
    },
    async marcasDeLaDivisionAnio(divisionAnioId) {
      const ids = new Set(
        sesiones.filter((fila) => fila.divisionAnioId === divisionAnioId).map((fila) => fila.id),
      );
      return marcas
        .filter((marca) => ids.has(marca.sesionId))
        .map(({ sesionId, personaId, presencia, participacion, justificada }) => ({
          sesionId,
          personaId,
          presencia,
          participacion,
          justificada,
        }));
    },
    async sesionesDeLaDivisionAnio(divisionAnioId) {
      return sesiones
        .filter((fila) => fila.divisionAnioId === divisionAnioId)
        .map((fila) => ({ id: fila.id, fecha: fila.fecha, suspendida: fila.suspendida }));
    },
    async reemplazarMarcasDelPlantel(input) {
      const quedan = marcas.filter(
        (marca) =>
          marca.sesionId !== input.sesionId || !input.plantelIds.includes(marca.personaId),
      );
      marcas.splice(0, marcas.length, ...quedan);
      for (const marca of input.marcas) {
        marcas.push({
          sesionId: input.sesionId,
          clubId: input.clubId,
          personaId: marca.personaId,
          presencia: marca.presencia,
          participacion: marca.participacion,
          justificada: marca.justificada,
          nota: marca.nota,
        });
      }
    },
  };

  return { sesiones, plantel, marcas, almacen };
}

const pedido = {
  clubId: "club-1",
  divisionId: "div-m18",
  anio: 2026,
  anioEnCurso: 2026,
  archivado: false,
  sesionId: "ses-1",
};

describe("pase de asistencia de la sesión", () => {
  it("abre el plantel, también en conflicto, y quien no está no aparece", async () => {
    const { marcas, almacen } = mundo();
    marcas.push({
      sesionId: "ses-1",
      clubId: "club-1",
      personaId: "s-staff",
      presencia: "presente",
      participacion: "normal",
      justificada: false,
      nota: null,
    });

    const abierto = await abrirPaseDeAsistencia(pedido, almacen);
    if (!abierto.ok) throw new Error(abierto.error);

    expect(abierto.pase.filas.map((fila) => fila.nombre)).toEqual([
      "Ana Pérez",
      "Leo Díaz",
      "Noa Ruiz",
    ]);
    expect(abierto.pase.filas.find((fila) => fila.personaId === "s-leo")?.enConflicto).toBe(true);
    expect(abierto.pase.filas.every((fila) => fila.presencia === null)).toBe(true);
    expect(abierto.pase.conteos).toEqual({
      presentes: 0,
      normales: 0,
      diferenciados: 0,
      noEntreno: 0,
      ausentes: 0,
      justificados: 0,
      sinJustificar: 0,
      sinCargar: 3,
    });
    expect(abierto.pase.soloLectura).toBe(false);
    expect(abierto.pase.avisoSuspension).toBeNull();
  });

  it("guarda y reabre con presencia, participación y justificación", async () => {
    const { almacen } = mundo();
    const guardado = await guardarAsistenciaDeSesion(
      {
        ...pedido,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "presente",
            participacion: "normal",
            justificada: false,
            nota: "  hizo diferenciado ",
          },
          {
            personaId: "s-leo",
            presencia: "ausente",
            participacion: null,
            justificada: false,
            nota: "",
          },
        ],
      },
      almacen,
    );
    expect(guardado).toEqual({ ok: true });

    const abierto = await abrirPaseDeAsistencia(pedido, almacen);
    if (!abierto.ok) throw new Error(abierto.error);
    expect(
      abierto.pase.filas.map((fila) => ({
        id: fila.personaId,
        presencia: fila.presencia,
        participacion: fila.participacion,
        justificada: fila.justificada,
        nota: fila.nota,
      })),
    ).toEqual([
      {
        id: "s-ana",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: "hizo diferenciado",
      },
      {
        id: "s-leo",
        presencia: "ausente",
        participacion: null,
        justificada: false,
        nota: "",
      },
      {
        id: "s-noa",
        presencia: null,
        participacion: null,
        justificada: null,
        nota: "",
      },
    ]);
    expect(abierto.pase.conteos).toMatchObject({
      presentes: 1,
      ausentes: 1,
      justificados: 0,
      sinCargar: 1,
    });
    expect(abierto.pase.tieneAsistencia).toBe(true);

    const corregido = await guardarAsistenciaDeSesion(
      {
        ...pedido,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "ausente",
            participacion: null,
            justificada: true,
            nota: "avisó por examen",
          },
          {
            personaId: "s-noa",
            presencia: "presente",
            participacion: "normal",
            justificada: false,
            nota: "",
          },
        ],
      },
      almacen,
    );
    expect(corregido).toEqual({ ok: true });
    const deNuevo = await abrirPaseDeAsistencia(pedido, almacen);
    if (!deNuevo.ok) throw new Error(deNuevo.error);
    expect(
      deNuevo.pase.filas.map((fila) => ({
        id: fila.personaId,
        presencia: fila.presencia,
        justificada: fila.justificada,
        nota: fila.nota,
      })),
    ).toEqual([
      { id: "s-ana", presencia: "ausente", justificada: true, nota: "avisó por examen" },
      { id: "s-leo", presencia: null, justificada: null, nota: "" },
      { id: "s-noa", presencia: "presente", justificada: false, nota: "" },
    ]);
  });

  it("guarda participación diferenciada o no entrenó y nota en Presente o Ausente", async () => {
    const { almacen, marcas } = mundo();
    const guardado = await guardarAsistenciaDeSesion(
      {
        ...pedido,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "presente",
            participacion: "diferenciado",
            justificada: false,
            nota: "carga reducida",
          },
          {
            personaId: "s-leo",
            presencia: "presente",
            participacion: "no_entreno",
            justificada: null,
            nota: "",
          },
          {
            personaId: "s-noa",
            presencia: "ausente",
            participacion: null,
            justificada: true,
            nota: "viaje",
          },
        ],
      },
      almacen,
    );
    expect(guardado).toEqual({ ok: true });
    expect(marcas).toEqual([
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-ana",
        presencia: "presente",
        participacion: "diferenciado",
        justificada: false,
        nota: "carga reducida",
      },
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-leo",
        presencia: "presente",
        participacion: "no_entreno",
        justificada: null,
        nota: null,
      },
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-noa",
        presencia: "ausente",
        participacion: null,
        justificada: true,
        nota: "viaje",
      },
    ]);
    const abierto = await abrirPaseDeAsistencia(pedido, almacen);
    if (!abierto.ok) throw new Error(abierto.error);
    expect(abierto.pase.conteos).toMatchObject({
      presentes: 2,
      diferenciados: 1,
      noEntreno: 1,
      justificados: 1,
      sinCargar: 0,
    });
  });

  it("rechaza un registro incoherente con error claro", async () => {
    const { almacen } = mundo();
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          marcas: [
            {
              personaId: "s-ana",
              presencia: "presente",
              participacion: null,
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({
      ok: false,
      error: "Si está Presente, la participación tiene que ser Normal, Diferenciado o No entrenó.",
    });
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          marcas: [
            {
              personaId: "s-ana",
              presencia: "ausente",
              participacion: "normal",
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({
      ok: false,
      error: "Si está Ausente, no puede tener participación.",
    });
  });

  it("no guarda en una sesión suspendida y el aviso reemplaza el pase", async () => {
    const { sesiones, almacen } = mundo();
    sesiones[0] = { ...sesionBase, suspendida: true, motivoSuspension: "lluvia" };
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          marcas: [
            {
              personaId: "s-ana",
              presencia: "presente",
              participacion: "normal",
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({
      ok: false,
      error: "Sesión suspendida (lluvia). No se pasa asistencia.",
    });

    const abierto = await abrirPaseDeAsistencia(pedido, almacen);
    if (!abierto.ok) throw new Error(abierto.error);
    expect(abierto.pase.avisoSuspension).toBe("Sesión suspendida (lluvia). No se pasa asistencia.");
    expect(abierto.pase.filas.every((fila) => fila.presencia === null)).toBe(true);
  });

  it("en un año pasado se ve y no se edita", async () => {
    const { sesiones, marcas, almacen } = mundo();
    sesiones[0] = { ...sesionBase, anio: 2025, fecha: "2025-11-04" };
    marcas.push({
      sesionId: "ses-1",
      clubId: "club-1",
      personaId: "s-ana",
      presencia: "presente",
      participacion: "normal",
      justificada: false,
      nota: null,
    });

    const abierto = await abrirPaseDeAsistencia(
      { ...pedido, anio: 2025, anioEnCurso: 2026 },
      almacen,
    );
    if (!abierto.ok) throw new Error(abierto.error);
    expect(abierto.pase.soloLectura).toBe(true);
    expect(abierto.pase.filas[0]).toMatchObject({
      personaId: "s-ana",
      presencia: "presente",
      participacion: "normal",
    });

    const intento = await guardarAsistenciaDeSesion(
      {
        ...pedido,
        anio: 2025,
        anioEnCurso: 2026,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "ausente",
            participacion: null,
            justificada: false,
            nota: "",
          },
        ],
      },
      almacen,
    );
    expect(intento).toEqual({ ok: false, error: MENSAJE_ESQUEMA_SOLO_LECTURA });
  });

  it("un año archivado tampoco se edita", async () => {
    const { almacen } = mundo();
    const intento = await guardarAsistenciaDeSesion(
      {
        ...pedido,
        archivado: true,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "presente",
            participacion: "normal",
            justificada: false,
            nota: "",
          },
        ],
      },
      almacen,
    );
    expect(intento).toEqual({ ok: false, error: MENSAJE_ARCHIVADO_SOLO_LECTURA });
  });

  it("rechaza staff, presencia inválida y una sesión de otra división", async () => {
    const { almacen } = mundo();
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          marcas: [
            {
              personaId: "s-staff",
              presencia: "presente",
              participacion: "normal",
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({ ok: false, error: "La asistencia es solo de jugadores del plantel." });
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          marcas: [
            {
              personaId: "s-ana",
              presencia: "lesionado" as "presente",
              participacion: null,
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({
      ok: false,
      error: "La presencia tiene que ser Presente o Ausente.",
    });
    expect(
      await guardarAsistenciaDeSesion(
        {
          ...pedido,
          divisionId: "div-m16",
          marcas: [
            {
              personaId: "s-ana",
              presencia: "presente",
              participacion: "normal",
              justificada: false,
              nota: "",
            },
          ],
        },
        almacen,
      ),
    ).toEqual({ ok: false, error: "Esa sesión ya no está en este año." });
  });

  it("la cabecera de cada sesión cuenta lo guardado del plantel con desglose", async () => {
    const { sesiones, marcas, almacen } = mundo();
    sesiones.push({
      ...sesionBase,
      id: "ses-2",
      fecha: "2026-12-17",
    });
    marcas.push(
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-ana",
        presencia: "presente",
        participacion: "no_entreno",
        justificada: false,
        nota: null,
      },
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-leo",
        presencia: "ausente",
        participacion: null,
        justificada: true,
        nota: "avisó por examen",
      },
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-staff",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: null,
      },
    );

    const conteos = await conteosGuardadosDeSesiones(
      { divisionAnioId: "anio-1", sesionIds: ["ses-1", "ses-2"] },
      almacen,
    );
    expect(conteos["ses-1"]).toEqual({
      presentes: 1,
      normales: 0,
      diferenciados: 0,
      noEntreno: 1,
      ausentes: 0,
      justificados: 1,
      sinJustificar: 0,
      sinCargar: 1,
    });
    expect(conteos["ses-2"]).toEqual({
      presentes: 0,
      normales: 0,
      diferenciados: 0,
      noEntreno: 0,
      ausentes: 0,
      justificados: 0,
      sinJustificar: 0,
      sinCargar: 3,
    });
  });

  it("con al menos una marca la regeneración no pisa la sesión", async () => {
    const { almacen } = mundo();
    await guardarAsistenciaDeSesion(
      {
        ...pedido,
        marcas: [
          {
            personaId: "s-ana",
            presencia: "presente",
            participacion: "normal",
            justificada: false,
            nota: "",
          },
        ],
      },
      almacen,
    );
    const abierto = await abrirPaseDeAsistencia(pedido, almacen);
    if (!abierto.ok) throw new Error(abierto.error);

    const plana: SesionParaPlan = {
      id: "ses-1",
      esquemaId: "esq-1",
      origen: "esquema",
      fechaEsquema: "2026-12-15",
      fecha: "2026-12-15",
      horaInicio: "19:00",
      horaFin: "20:30",
      instalacionId: "cancha-1",
      nota: null,
      lugarExterno: null,
      lugarExternoMapsUrl: null,
      suspendida: false,
      modificada: false,
      tieneAsistencia: abierto.pase.tieneAsistencia,
    };
    const plan = planAlCambiarEsquema({
      esquemaId: "esq-1",
      deseadas: [
        {
          fechaEsquema: "2026-12-15",
          fecha: "2026-12-15",
          horaInicio: "18:00",
          horaFin: "19:00",
          instalacionId: "cancha-2",
          nota: null,
          lugarExterno: null,
          lugarExternoMapsUrl: null,
        },
      ],
      existentes: [plana],
      hoy: "2026-12-01",
      rellenarPasadas: false,
    });
    expect(plan.conservar).toEqual(["ses-1"]);
    expect(plan.actualizar).toEqual([]);
    expect(plan.borrar).toEqual([]);
  });

  it("el resumen lee el plantel de ahora y deja computada la sesión de quien se fue", async () => {
    const { sesiones, plantel, marcas, almacen } = mundo();
    plantel.splice(0, plantel.length, {
      personaId: "s-ana",
      nombre: "Ana Pérez",
      enConflicto: false,
    });
    sesiones.push(
      { ...sesionBase, id: "ses-baja", fecha: "2026-03-01" },
      { ...sesionBase, id: "ses-vacia", fecha: "2026-03-08" },
      { ...sesionBase, id: "ses-sus", fecha: "2026-03-15", suspendida: true },
    );
    marcas.push(
      {
        sesionId: "ses-1",
        clubId: "club-1",
        personaId: "s-ana",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: null,
      },
      {
        sesionId: "ses-baja",
        clubId: "club-1",
        personaId: "s-baja",
        presencia: "presente",
        participacion: "normal",
        justificada: false,
        nota: null,
      },
    );

    const datos = await cargarResumenDeAsistencia("anio-1", almacen);
    expect(resumenDeAsistencia({ ...datos, rango: rangoDelAnio(2026) })).toEqual([
      {
        personaId: "s-ana",
        nombre: "Ana Pérez",
        presentes: 1,
        normales: 1,
        diferenciados: 0,
        noEntreno: 0,
        ausentes: 0,
        justificados: 0,
        sinJustificar: 0,
        computadas: 2,
        porcentaje: 50,
      },
    ]);
    expect(await cargarResumenDeAsistencia(null, almacen)).toEqual({
      plantel: [],
      sesiones: [],
      marcas: [],
    });
  });
});
