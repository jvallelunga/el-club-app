import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "@/dominio/condicion";
import type { SocioParaJugar } from "@/dominio/jugadores";
import { MENSAJE_SIN_JUGADORES_ANTERIOR } from "@/dominio/division-anio";
import {
  abrirDivisionAnio,
  agregarJugadorAlPlantel,
  materializarDivisionAnio,
  quitarJugadorDelPlantel,
  traerJugadoresEnDivisionAnio,
  type AlmacenDivisionAnio,
  type DivisionAnioGrabada,
} from "./division-anio";

const hasta12: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 12 }] };

const division = { id: "div-1", clubId: "club-1", deporteId: "dep-1" };

const mateo: SocioParaJugar = {
  id: "s-mateo",
  nombre: "Mateo",
  apellido: "Ruiz",
  sexo: "M",
  nacimiento: "2010-06-01",
};

const tomi: SocioParaJugar = {
  id: "s-tomi",
  nombre: "Tomi",
  apellido: "Álvarez",
  sexo: "M",
  nacimiento: "2016-04-02",
};

const teo: SocioParaJugar = {
  id: "s-teo",
  nombre: "Teo",
  apellido: "Gómez",
  sexo: "M",
  nacimiento: "2015-08-20",
};

function almacenVacio(socios: SocioParaJugar[] = [tomi, teo]) {
  const filas: DivisionAnioGrabada[] = [];
  const plantel = new Map<string, string[]>();
  const excluidos = new Map<string, string[]>();
  let n = 0;
  const almacen: AlmacenDivisionAnio = {
    async buscar(divisionId, anio) {
      return filas.find((fila) => fila.divisionId === divisionId && fila.anio === anio) ?? null;
    },
    async aniosDeLaDivision(divisionId) {
      return filas
        .filter((fila) => fila.divisionId === divisionId)
        .map((fila) => fila.anio)
        .sort((a, b) => a - b);
    },
    async crear(datos) {
      const ya = filas.find((fila) => fila.divisionId === datos.divisionId && fila.anio === datos.anio);
      if (ya) throw new Error("El año ya estaba materializado.");
      const creada: DivisionAnioGrabada = {
        ...datos,
        id: `da-${++n}`,
        inicioActividades: null,
        finActividades: null,
      };
      filas.push(creada);
      plantel.set(creada.id, []);
      return creada;
    },
    async sociosDelClub() {
      return socios;
    },
    async personaIdsEnPlantel(divisionAnioId) {
      return plantel.get(divisionAnioId) ?? [];
    },
    async personaIdsExcluidos(divisionAnioId) {
      return excluidos.get(divisionAnioId) ?? [];
    },
    async anotarEnPlantel(divisionAnioId, clubId, personaId) {
      const ids = plantel.get(divisionAnioId) ?? [];
      if (ids.includes(personaId)) throw new Error("ya-estaba");
      plantel.set(divisionAnioId, [...ids, personaId]);
      void clubId;
    },
    async quitarDelPlantel(divisionAnioId, personaId) {
      const ids = plantel.get(divisionAnioId) ?? [];
      if (!ids.includes(personaId)) return false;
      plantel.set(
        divisionAnioId,
        ids.filter((id) => id !== personaId),
      );
      return true;
    },
  };
  return { almacen, filas, plantel, excluidos };
}

describe("abrir una división-año", () => {
  const condiciones = {
    condicionDeporte: CONDICION_VACIA,
    condicionClub: CONDICION_VACIA,
    condicionDivision: hasta12,
  };

  it("si el año no existía, lo muestra vacío sin grabar y lista los candidatos", async () => {
    const { almacen, filas } = almacenVacio();

    const abierta = await abrirDivisionAnio(
      { division, anio: 2026, anioEnCurso: 2026, ...condiciones },
      almacen,
    );

    expect(abierta.ok).toBe(true);
    if (!abierta.ok) return;
    expect(abierta.divisionAnio).toMatchObject({
      id: null,
      divisionId: "div-1",
      clubId: "club-1",
      deporteId: "dep-1",
      anio: 2026,
    });
    expect(abierta.vista.plantel).toEqual([]);
    expect(abierta.vista.soloLectura).toBe(false);
    expect(abierta.vista.candidatos).toEqual([
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10 },
      { personaId: "s-teo", nombre: "Teo Gómez", sexo: "M", edad: 11 },
    ]);
    expect(filas).toHaveLength(0);

    const otraVez = await abrirDivisionAnio(
      { division, anio: 2026, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    expect(otraVez.ok).toBe(true);
    if (!otraVez.ok) return;
    expect(otraVez.divisionAnio.id).toBeNull();
    expect(filas).toHaveLength(0);
  });

  it("un año pasado también se muestra sin grabar, y queda solo lectura", async () => {
    const { almacen, filas } = almacenVacio();
    const abierta = await abrirDivisionAnio(
      { division, anio: 2025, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    expect(abierta.ok).toBe(true);
    if (!abierta.ok) return;
    expect(abierta.divisionAnio.anio).toBe(2025);
    expect(abierta.divisionAnio.id).toBeNull();
    expect(abierta.vista.soloLectura).toBe(true);
    expect(abierta.vista.candidatos.map((candidato) => candidato.edad)).toEqual([9, 10]);
    expect(filas).toHaveLength(0);
  });

  it("quien ya está en el plantel no sale entre los candidatos", async () => {
    const { almacen, plantel } = almacenVacio();
    const grabada = await materializarDivisionAnio(division, 2026, almacen);
    plantel.set(grabada.id, [teo.id]);

    const abierta = await abrirDivisionAnio(
      { division, anio: 2026, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    expect(abierta.ok).toBe(true);
    if (!abierta.ok) return;
    expect(abierta.vista.plantel.map((socio) => socio.nombre)).toEqual(["Teo Gómez"]);
    expect(abierta.vista.candidatos.map((socio) => socio.nombre)).toEqual(["Tomi Álvarez"]);
  });

  it("no crea una división-año si el año no es válido", async () => {
    const { almacen, filas } = almacenVacio();
    const abierta = await abrirDivisionAnio(
      { division, anio: 1800, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    expect(abierta).toEqual({
      ok: false,
      error: "Elegí un año entre 1900 y 2100.",
    });
    expect(filas).toHaveLength(0);
  });
});

describe("plantel de la división-año", () => {
  const condiciones = {
    condicionDeporte: CONDICION_VACIA,
    condicionClub: CONDICION_VACIA,
    condicionDivision: hasta12,
  };

  async function anioAbierto(
    almacen: AlmacenDivisionAnio,
    anio = 2026,
    sociosDivision = division,
  ) {
    const grabada = await materializarDivisionAnio(sociosDivision, anio, almacen);
    const abierta = await abrirDivisionAnio(
      { division: sociosDivision, anio, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    if (!abierta.ok) throw new Error(abierta.error);
    return { ...abierta, divisionAnio: grabada };
  }

  it("agrega un candidato y pasa a figurar en el plantel de esa división-año", async () => {
    const { almacen } = almacenVacio();
    const abierta = await anioAbierto(almacen);

    const alta = await agregarJugadorAlPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      almacen,
    );

    expect(alta).toEqual({ ok: true });
    const despues = await anioAbierto(almacen);
    expect(despues.vista.plantel).toEqual([
      {
        personaId: "s-tomi",
        nombre: "Tomi Álvarez",
        sexo: "M",
        edad: 10,
        enConflicto: false,
        motivo: null,
      },
    ]);
    expect(despues.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-teo"]);
  });

  it("agrega a quien no cumple y lo deja en conflicto con el motivo", async () => {
    const { almacen } = almacenVacio([tomi, mateo]);
    const abierta = await anioAbierto(almacen);

    const alta = await agregarJugadorAlPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: mateo.id,
      },
      almacen,
    );

    expect(alta).toEqual({ ok: true });
    const despues = await anioAbierto(almacen);
    expect(despues.vista.plantel).toEqual([
      {
        personaId: "s-mateo",
        nombre: "Mateo Ruiz",
        sexo: "M",
        edad: 16,
        enConflicto: true,
        motivo: "No cumple «hasta 12 años»",
      },
    ]);
    expect(despues.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-tomi"]);
    expect(despues.vista.paraAgregar.map((socio) => socio.personaId)).toEqual(["s-tomi"]);
  });

  it("quitar borra esa participación y no deja otra marca en el plantel", async () => {
    const { almacen } = almacenVacio();
    const abierta = await anioAbierto(almacen);
    await agregarJugadorAlPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      almacen,
    );

    const baja = await quitarJugadorDelPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      almacen,
    );

    expect(baja).toEqual({ ok: true });
    const despues = await anioAbierto(almacen);
    expect(despues.vista.plantel).toEqual([]);
    expect(despues.vista.candidatos.map((socio) => socio.nombre)).toEqual([
      "Tomi Álvarez",
      "Teo Gómez",
    ]);
    expect(await almacen.personaIdsEnPlantel(abierta.divisionAnio.id)).toEqual([]);
  });

  it("el mismo socio puede estar en dos división-año del mismo año", async () => {
    const { almacen } = almacenVacio();
    const otra = { id: "div-2", clubId: "club-1", deporteId: "dep-1" };
    const charitos = await anioAbierto(almacen);
    const m14 = await anioAbierto(almacen, 2026, otra);

    for (const divisionAnioId of [charitos.divisionAnio.id, m14.divisionAnio.id]) {
      const alta = await agregarJugadorAlPlantel(
        {
          divisionAnioId,
          clubId: division.clubId,
          anio: 2026,
          anioEnCurso: 2026,
          personaId: tomi.id,
        },
        almacen,
      );
      expect(alta).toEqual({ ok: true });
    }

    const charitosDespues = await anioAbierto(almacen);
    const m14Despues = await anioAbierto(almacen, 2026, otra);
    expect(charitosDespues.vista.plantel.map((socio) => socio.personaId)).toEqual([tomi.id]);
    expect(m14Despues.vista.plantel.map((socio) => socio.personaId)).toEqual([tomi.id]);

    await quitarJugadorDelPlantel(
      {
        divisionAnioId: charitos.divisionAnio.id,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      almacen,
    );
    const m14Sigue = await anioAbierto(almacen, 2026, otra);
    expect(m14Sigue.vista.plantel.map((socio) => socio.personaId)).toEqual([tomi.id]);
  });

  it("un año pasado no acepta alta ni quita", async () => {
    const { almacen, plantel } = almacenVacio();
    const abierta = await anioAbierto(almacen, 2025);
    plantel.set(abierta.divisionAnio.id, [tomi.id]);

    const alta = await agregarJugadorAlPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2025,
        anioEnCurso: 2026,
        personaId: teo.id,
      },
      almacen,
    );
    const baja = await quitarJugadorDelPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        anio: 2025,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      almacen,
    );

    expect(alta).toEqual({ ok: false, error: "Ese año es solo lectura." });
    expect(baja).toEqual({ ok: false, error: "Ese año es solo lectura." });
    expect(await almacen.personaIdsEnPlantel(abierta.divisionAnio.id)).toEqual([tomi.id]);
  });
});

describe("traer jugadores del año anterior", () => {
  const desde13: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 13 }] };
  const condiciones = {
    condicionDeporte: CONDICION_VACIA,
    condicionClub: CONDICION_VACIA,
    condicionDivision: desde13,
  };
  const lola: SocioParaJugar = {
    id: "s-lola",
    nombre: "Lola",
    apellido: "Paz",
    sexo: "F",
    nacimiento: "2013-03-01",
  };
  const bruno: SocioParaJugar = {
    id: "s-bruno",
    nombre: "Bruno",
    apellido: "Acosta",
    sexo: "M",
    nacimiento: "2012-01-15",
  };

  async function abrir(
    almacen: AlmacenDivisionAnio,
    anio: number,
    divisionLocal: { id: string; clubId: string; deporteId: string } = division,
  ) {
    const grabada = await materializarDivisionAnio(divisionLocal, anio, almacen);
    const abierta = await abrirDivisionAnio(
      { division: divisionLocal, anio, anioEnCurso: 2026, ...condiciones },
      almacen,
    );
    if (!abierta.ok) throw new Error(abierta.error);
    return { ...abierta, divisionAnio: grabada };
  }

  it("copia el plantel anterior sin excluidos y reevalúa el conflicto del año nuevo", async () => {
    const { almacen, plantel, excluidos } = almacenVacio([tomi, teo, lola, mateo, bruno]);
    const anterior = await abrir(almacen, 2025);
    plantel.set(anterior.divisionAnio.id, [lola.id, tomi.id, teo.id]);
    excluidos.set(anterior.divisionAnio.id, [teo.id]);
    const actual = await abrir(almacen, 2026);
    plantel.set(actual.divisionAnio.id, [mateo.id]);
    const otra = await abrir(almacen, 2025, { id: "div-2", clubId: "club-1", deporteId: "dep-1" });
    plantel.set(otra.divisionAnio.id, [bruno.id]);

    const traido = await traerJugadoresEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        deporteId: division.deporteId,
        anio: 2026,
        anioEnCurso: 2026,
      },
      almacen,
    );

    expect(traido).toEqual({ ok: true });
    const despues = await abrir(almacen, 2026);
    expect(despues.vista.plantel).toEqual([
      {
        personaId: "s-tomi",
        nombre: "Tomi Álvarez",
        sexo: "M",
        edad: 10,
        enConflicto: true,
        motivo: "No cumple «13 años o más»",
      },
      {
        personaId: "s-lola",
        nombre: "Lola Paz",
        sexo: "F",
        edad: 13,
        enConflicto: false,
        motivo: null,
      },
      {
        personaId: "s-mateo",
        nombre: "Mateo Ruiz",
        sexo: "M",
        edad: 16,
        enConflicto: false,
        motivo: null,
      },
    ]);
    expect(await almacen.personaIdsEnPlantel(otra.divisionAnio.id)).toEqual([bruno.id]);
  });

  it("traer de nuevo no duplica, y un año sin plantel anterior o pasado no copia", async () => {
    const { almacen, plantel } = almacenVacio([tomi, lola]);
    const anterior = await abrir(almacen, 2025);
    plantel.set(anterior.divisionAnio.id, [lola.id]);
    await abrir(almacen, 2026);

    await traerJugadoresEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        deporteId: division.deporteId,
        anio: 2026,
        anioEnCurso: 2026,
      },
      almacen,
    );
    const otraVez = await traerJugadoresEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        deporteId: division.deporteId,
        anio: 2026,
        anioEnCurso: 2026,
      },
      almacen,
    );
    expect(otraVez).toEqual({ ok: true });
    const despues = await abrir(almacen, 2026);
    expect(despues.vista.plantel.map((socio) => socio.personaId)).toEqual([lola.id]);

    const pasado = await traerJugadoresEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        deporteId: division.deporteId,
        anio: 2025,
        anioEnCurso: 2026,
      },
      almacen,
    );
    expect(pasado).toEqual({ ok: false, error: "Ese año es solo lectura." });
    expect(await almacen.personaIdsEnPlantel(anterior.divisionAnio.id)).toEqual([lola.id]);

    const { almacen: vacio } = almacenVacio([tomi]);
    await abrir(vacio, 2026);
    const sinAnterior = await traerJugadoresEnDivisionAnio(
      {
        divisionId: division.id,
        clubId: division.clubId,
        deporteId: division.deporteId,
        anio: 2026,
        anioEnCurso: 2026,
      },
      vacio,
    );
    expect(sinAnterior).toEqual({ ok: false, error: MENSAJE_SIN_JUGADORES_ANTERIOR });
  });
});
