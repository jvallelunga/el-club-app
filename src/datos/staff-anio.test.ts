import { describe, expect, it } from "vitest";
import { MENSAJE_SIN_STAFF_ANTERIOR, MENSAJE_STAFF_SOLO_LECTURA } from "@/dominio/staff-anio";
import {
  asignarStaffEnDivisionAnio,
  quitarStaffEnDivisionAnio,
  staffDelAnio,
  traerStaffEnDivisionAnio,
  type AlmacenStaffAnio,
  type AsignacionGuardada,
  type AnioDeDivision,
} from "./staff-anio";

const division = { id: "div-1", clubId: "club-1", deporteId: "dep-1" };

function almacenVacio() {
  const anios: AnioDeDivision[] = [];
  const staff: AsignacionGuardada[] = [];
  const jugadores = new Map<string, string[]>();
  let nAnio = 0;
  let nAsig = 0;

  const almacen: AlmacenStaffAnio = {
    async buscarAnio(divisionId, anio) {
      return anios.find((fila) => fila.divisionId === divisionId && fila.anio === anio) ?? null;
    },
    async listar(divisionAnioId) {
      return staff.filter((fila) => fila.divisionAnioId === divisionAnioId);
    },
    async insertar(datos) {
      const creada: AsignacionGuardada = { ...datos, id: `asig-${++nAsig}` };
      staff.push(creada);
      return creada;
    },
    async borrar(asignacionId, divisionAnioId) {
      const indice = staff.findIndex(
        (fila) => fila.id === asignacionId && fila.divisionAnioId === divisionAnioId,
      );
      if (indice < 0) return false;
      staff.splice(indice, 1);
      return true;
    },
  };

  function abrir(anio: number, divisionId = division.id) {
    const creada: AnioDeDivision = {
      id: `da-${++nAnio}`,
      divisionId,
      clubId: division.clubId,
      deporteId: division.deporteId,
      anio,
    };
    anios.push(creada);
    jugadores.set(creada.id, []);
    return creada;
  }

  return { almacen, staff, jugadores, abrir };
}

describe("staff de una división-año", () => {
  it("al abrir el año el staff está vacío aunque el anterior tenga puestos", async () => {
    const { almacen, abrir } = almacenVacio();
    const anterior = abrir(2025);
    abrir(2026);
    await almacen.insertar({
      divisionAnioId: anterior.id,
      clubId: division.clubId,
      puesto: "entrenador",
      socioId: "socio-ana",
      staffPersonaId: null,
    });

    const delAnio = await staffDelAnio(
      { divisionId: division.id, anio: 2026 },
      almacen,
    );

    expect(delAnio).toEqual([]);
  });

  it("asigna y quita un puesto solo en ese año", async () => {
    const { almacen, abrir } = almacenVacio();
    const actual = abrir(2026);
    abrir(2027);

    const alta = await asignarStaffEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        puesto: "entrenador",
        persona: { tipo: "socio", socioId: "socio-ana" },
      },
      almacen,
    );
    expect(alta).toEqual({ ok: true, id: "asig-1" });

    const en2026 = await staffDelAnio({ divisionId: division.id, anio: 2026 }, almacen);
    expect(en2026).toEqual([
      {
        id: "asig-1",
        divisionAnioId: actual.id,
        clubId: division.clubId,
        puesto: "entrenador",
        socioId: "socio-ana",
        staffPersonaId: null,
      },
    ]);
    expect(await staffDelAnio({ divisionId: division.id, anio: 2027 }, almacen)).toEqual([]);

    const baja = await quitarStaffEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2026,
        anioEnCurso: 2026,
        asignacionId: "asig-1",
      },
      almacen,
    );
    expect(baja).toEqual({ ok: true });
    expect(await staffDelAnio({ divisionId: division.id, anio: 2026 }, almacen)).toEqual([]);
  });

  it("un año pasado no se edita", async () => {
    const { almacen, abrir, staff } = almacenVacio();
    const pasado = abrir(2025);
    await almacen.insertar({
      divisionAnioId: pasado.id,
      clubId: division.clubId,
      puesto: "manager",
      socioId: null,
      staffPersonaId: "ficha-1",
    });

    const alta = await asignarStaffEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2025,
        anioEnCurso: 2026,
        puesto: "entrenador",
        persona: { tipo: "socio", socioId: "socio-ana" },
      },
      almacen,
    );
    expect(alta).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });

    const baja = await quitarStaffEnDivisionAnio(
      {
        divisionId: division.id,
        anio: 2025,
        anioEnCurso: 2026,
        asignacionId: "asig-1",
      },
      almacen,
    );
    expect(baja).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
    expect(staff).toHaveLength(1);
  });

  it("traer staff copia el año anterior de esa división y no toca a los jugadores", async () => {
    const { almacen, abrir, jugadores } = almacenVacio();
    const anterior = abrir(2025);
    const actual = abrir(2026);
    const otra = abrir(2025, "div-2");
    jugadores.set(actual.id, ["jug-teo"]);
    await almacen.insertar({
      divisionAnioId: anterior.id,
      clubId: division.clubId,
      puesto: "entrenador",
      socioId: "socio-ana",
      staffPersonaId: null,
    });
    await almacen.insertar({
      divisionAnioId: anterior.id,
      clubId: division.clubId,
      puesto: "manager",
      socioId: null,
      staffPersonaId: "ficha-juan",
    });
    await almacen.insertar({
      divisionAnioId: otra.id,
      clubId: division.clubId,
      puesto: "director_tecnico",
      socioId: "socio-otro",
      staffPersonaId: null,
    });

    const traido = await traerStaffEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
      },
      almacen,
    );
    expect(traido).toEqual({ ok: true });

    const puestos = (await staffDelAnio({ divisionId: division.id, anio: 2026 }, almacen)).map(
      (fila) => fila.puesto,
    );
    expect(puestos).toEqual(["entrenador", "manager"]);
    expect(jugadores.get(actual.id)).toEqual(["jug-teo"]);
    expect(await staffDelAnio({ divisionId: "div-2", anio: 2025 }, almacen)).toHaveLength(1);
  });

  it("traer de nuevo no duplica puestos y un pasado no copia nada", async () => {
    const { almacen, abrir } = almacenVacio();
    const anterior = abrir(2025);
    abrir(2026);
    abrir(2024);
    await almacen.insertar({
      divisionAnioId: anterior.id,
      clubId: division.clubId,
      puesto: "entrenador",
      socioId: "socio-ana",
      staffPersonaId: null,
    });

    await traerStaffEnDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026, anioEnCurso: 2026 },
      almacen,
    );
    const otraVez = await traerStaffEnDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026, anioEnCurso: 2026 },
      almacen,
    );
    expect(otraVez).toEqual({ ok: true });
    expect(await staffDelAnio({ divisionId: division.id, anio: 2026 }, almacen)).toHaveLength(1);

    const pasado = await traerStaffEnDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2025, anioEnCurso: 2026 },
      almacen,
    );
    expect(pasado).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
  });

  it("si el año anterior no existe, no inventa staff", async () => {
    const { almacen, abrir } = almacenVacio();
    abrir(2026);
    const traido = await traerStaffEnDivisionAnio(
      { divisionId: division.id, clubId: division.clubId, anio: 2026, anioEnCurso: 2026 },
      almacen,
    );
    expect(traido).toEqual({ ok: false, error: MENSAJE_SIN_STAFF_ANTERIOR });
    expect(await staffDelAnio({ divisionId: division.id, anio: 2026 }, almacen)).toEqual([]);
  });
});
