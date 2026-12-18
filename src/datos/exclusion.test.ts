import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "@/dominio/condicion";
import type { SocioParaJugar } from "@/dominio/jugadores";
import {
  abrirConExclusiones,
  agregarJugadorSiNoExcluido,
  excluirJugador,
  reincorporarJugador,
  type AlmacenExclusion,
} from "./exclusion";
import {
  agregarJugadorAlPlantel,
  materializarDivisionAnio,
  quitarJugadorDelPlantel,
  type AlmacenDivisionAnio,
  type DivisionAnioGrabada,
} from "./division-anio";

const hasta12: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 12 }] };
const condiciones = {
  condicionDeporte: CONDICION_VACIA,
  condicionClub: CONDICION_VACIA,
  condicionDivision: hasta12,
};
const division = { id: "div-1", clubId: "club-1", deporteId: "dep-1" };
const otraDivision = { id: "div-2", clubId: "club-1", deporteId: "dep-1" };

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
const mateo: SocioParaJugar = {
  id: "s-mateo",
  nombre: "Mateo",
  apellido: "Ruiz",
  sexo: "M",
  nacimiento: "2010-06-01",
};

type FilaExclusion = {
  divisionAnioId: string;
  clubId: string;
  personaId: string;
  motivo: string;
  reincorporado: boolean;
};

function escenario(socios: SocioParaJugar[] = [tomi, teo, mateo]) {
  const filas: DivisionAnioGrabada[] = [];
  const plantel = new Map<string, string[]>();
  const exclusiones: FilaExclusion[] = [];
  let n = 0;

  const plantelAlmacen: AlmacenDivisionAnio = {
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
      return exclusiones
        .filter((fila) => fila.divisionAnioId === divisionAnioId && !fila.reincorporado)
        .map((fila) => fila.personaId);
    },
    async anotarEnPlantel(divisionAnioId, _clubId, personaId) {
      const ids = plantel.get(divisionAnioId) ?? [];
      if (ids.includes(personaId)) throw new Error("ya-estaba");
      plantel.set(divisionAnioId, [...ids, personaId]);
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

  const exclusion: AlmacenExclusion = {
    async activas(divisionAnioId) {
      return exclusiones
        .filter((fila) => fila.divisionAnioId === divisionAnioId && !fila.reincorporado)
        .map((fila) => ({ personaId: fila.personaId, motivo: fila.motivo }));
    },
    async arrastre(divisionId, anio) {
      const previa = filas.find((fila) => fila.divisionId === divisionId && fila.anio === anio - 1);
      if (!previa) return [];
      return exclusiones
        .filter((fila) => fila.divisionAnioId === previa.id && !fila.reincorporado)
        .map((fila) => fila.personaId);
    },
    async registrar(divisionAnioId, clubId, personaId, motivo) {
      const ya = exclusiones.some(
        (fila) => fila.divisionAnioId === divisionAnioId && fila.personaId === personaId && !fila.reincorporado,
      );
      if (ya) throw new Error("ya-excluido");
      exclusiones.push({ divisionAnioId, clubId, personaId, motivo, reincorporado: false });
    },
    async reincorporar(divisionAnioId, personaId) {
      const fila = exclusiones.find(
        (item) => item.divisionAnioId === divisionAnioId && item.personaId === personaId && !item.reincorporado,
      );
      if (!fila) return false;
      fila.reincorporado = true;
      return true;
    },
    async anular(divisionAnioId, personaId) {
      const indice = exclusiones.findIndex(
        (fila) => fila.divisionAnioId === divisionAnioId && fila.personaId === personaId && !fila.reincorporado,
      );
      if (indice >= 0) exclusiones.splice(indice, 1);
    },
  };

  return { plantel: plantelAlmacen, exclusion, filas };
}

async function abrir(
  mundo: ReturnType<typeof escenario>,
  anio: number,
  anioEnCurso = 2026,
  sociosDivision = division,
) {
  const grabada = await materializarDivisionAnio(sociosDivision, anio, mundo.plantel);
  const abierta = await abrirConExclusiones(
    { division: sociosDivision, anio, anioEnCurso, ...condiciones },
    mundo.plantel,
    mundo.exclusion,
  );
  if (!abierta.ok) throw new Error(abierta.error);
  return { ...abierta, divisionAnio: grabada };
}

async function anotar(mundo: ReturnType<typeof escenario>, divisionAnioId: string, personaId: string, anio = 2026) {
  const alta = await agregarJugadorAlPlantel(
    { divisionAnioId, clubId: division.clubId, anio, anioEnCurso: 2026, personaId },
    mundo.plantel,
  );
  expect(alta).toEqual({ ok: true });
}

describe("excluir y reincorporar", () => {
  it("excluir pide motivo, lo saca del plantel y lo deja fuera de los candidatos", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, tomi.id);

    const exclusion = await excluirJugador(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
        motivo: "  No quiere jugar este año  ",
      },
      mundo.plantel,
      mundo.exclusion,
    );

    expect(exclusion).toEqual({ ok: true });
    const despues = await abrir(mundo, 2026);
    expect(despues.vista.plantel).toEqual([]);
    expect(despues.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-teo"]);
    expect(despues.vista.cumplen.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
    expect(despues.vista.excluidos).toEqual([
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10, motivo: "No quiere jugar este año" },
    ]);
    expect(despues.vista.paraAgregar.find((socio) => socio.personaId === "s-tomi")).toMatchObject({
      motivoExclusion: "No quiere jugar este año",
      arrastra: false,
    });
  });

  it("reincorporar lo vuelve al plantel y, si no cumple, en conflicto", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, mateo.id);
    await excluirJugador(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: mateo.id,
        motivo: "Se fue del club",
      },
      mundo.plantel,
      mundo.exclusion,
    );

    const vuelta = await reincorporarJugador(
      {
        divisionAnioId: abierta.divisionAnio.id,
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: mateo.id,
      },
      mundo.plantel,
      mundo.exclusion,
    );

    expect(vuelta).toEqual({ ok: true });
    const despues = await abrir(mundo, 2026);
    expect(despues.vista.excluidos).toEqual([]);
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
    expect(despues.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
  });

  it("se puede excluir de nuevo después de reincorporar, con otro motivo", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, tomi.id);
    const datos = {
      divisionAnioId: abierta.divisionAnio.id,
      clubId: division.clubId,
      anio: 2026,
      anioEnCurso: 2026,
      personaId: tomi.id,
    };
    await excluirJugador({ ...datos, motivo: "No quiere jugar este año" }, mundo.plantel, mundo.exclusion);
    await reincorporarJugador(
      { ...datos, divisionId: division.id },
      mundo.plantel,
      mundo.exclusion,
    );

    const otra = await excluirJugador(
      { ...datos, motivo: "Se lesionó" },
      mundo.plantel,
      mundo.exclusion,
    );

    expect(otra).toEqual({ ok: true });
    const despues = await abrir(mundo, 2026);
    expect(despues.vista.excluidos).toEqual([
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10, motivo: "Se lesionó" },
    ]);
    expect(despues.vista.plantel).toEqual([]);
  });

  it("no excluye sin motivo, ni fuera del plantel, ni en un año pasado", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, tomi.id);
    const base = {
      divisionAnioId: abierta.divisionAnio.id,
      clubId: division.clubId,
      anio: 2026,
      anioEnCurso: 2026,
      personaId: tomi.id,
    };

    expect(
      await excluirJugador({ ...base, motivo: "   " }, mundo.plantel, mundo.exclusion),
    ).toEqual({ ok: false, error: "Escribí el motivo de la exclusión." });
    expect(
      await excluirJugador(
        { ...base, personaId: teo.id, motivo: "No quiere jugar este año" },
        mundo.plantel,
        mundo.exclusion,
      ),
    ).toEqual({ ok: false, error: "Solo se excluye a quien está en el plantel." });

    const pasado = await abrir(mundo, 2025);
    expect(
      await excluirJugador(
        {
          divisionAnioId: pasado.divisionAnio.id,
          clubId: division.clubId,
          anio: 2025,
          anioEnCurso: 2026,
          personaId: tomi.id,
          motivo: "No quiere jugar este año",
        },
        mundo.plantel,
        mundo.exclusion,
      ),
    ).toEqual({ ok: false, error: "Ese año es solo lectura." });

    const sigue = await abrir(mundo, 2026);
    expect(sigue.vista.plantel.map((socio) => socio.personaId)).toEqual(["s-tomi"]);
    expect(sigue.vista.excluidos).toEqual([]);
  });

  it("agregar a un excluido no lo anota: hay que reincorporarlo", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, tomi.id);
    await excluirJugador(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
        motivo: "No quiere jugar este año",
      },
      mundo.plantel,
      mundo.exclusion,
    );

    const alta = await agregarJugadorSiNoExcluido(
      {
        divisionAnioId: abierta.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      mundo.plantel,
      mundo.exclusion,
    );

    expect(alta).toEqual({
      ok: false,
      error: "Esa persona está excluida. Reincorporalá para volver al plantel.",
    });
    const despues = await abrir(mundo, 2026);
    expect(despues.vista.plantel).toEqual([]);
    expect(despues.vista.excluidos.map((socio) => socio.personaId)).toEqual(["s-tomi"]);
  });
});

describe("arrastre al año siguiente", () => {
  it("no lo sugiere, no lo copia a excluidos, y se lo puede reincorporar", async () => {
    const mundo = escenario();
    const este = await abrir(mundo, 2026);
    await anotar(mundo, este.divisionAnio.id, tomi.id);
    await excluirJugador(
      {
        divisionAnioId: este.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
        motivo: "No quiere jugar este año",
      },
      mundo.plantel,
      mundo.exclusion,
    );

    const siguiente = await abrir(mundo, 2027);
    expect(siguiente.vista.excluidos).toEqual([]);
    expect(siguiente.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-teo"]);
    expect(siguiente.vista.cumplen.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
    expect(siguiente.vista.paraAgregar.find((socio) => socio.personaId === "s-tomi")).toMatchObject({
      arrastra: true,
      motivoExclusion: null,
      edad: 11,
    });

    const vuelta = await reincorporarJugador(
      {
        divisionAnioId: siguiente.divisionAnio.id,
        divisionId: division.id,
        clubId: division.clubId,
        anio: 2027,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      mundo.plantel,
      mundo.exclusion,
    );
    expect(vuelta).toEqual({ ok: true });

    const despues = await abrir(mundo, 2027);
    expect(despues.vista.plantel.map((socio) => socio.personaId)).toEqual(["s-tomi"]);
    expect(despues.vista.plantel[0]?.enConflicto).toBe(false);
    const anterior = await abrir(mundo, 2026);
    expect(anterior.vista.excluidos.map((socio) => socio.motivo)).toEqual([
      "No quiere jugar este año",
    ]);
  });

  it("la exclusión de otra división no arrastra ni saca candidatos", async () => {
    const mundo = escenario();
    const charitos = await abrir(mundo, 2026);
    const m14 = await abrir(mundo, 2026, 2026, otraDivision);
    await anotar(mundo, charitos.divisionAnio.id, tomi.id);
    await excluirJugador(
      {
        divisionAnioId: charitos.divisionAnio.id,
        clubId: division.clubId,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
        motivo: "No quiere jugar este año",
      },
      mundo.plantel,
      mundo.exclusion,
    );

    const otra = await abrir(mundo, 2026, 2026, otraDivision);
    expect(otra.divisionAnio.id).toBe(m14.divisionAnio.id);
    expect(otra.vista.candidatos.map((socio) => socio.personaId)).toEqual(["s-tomi", "s-teo"]);
    expect(otra.vista.excluidos).toEqual([]);
  });
});

describe("quitar no es excluir", () => {
  it("al quitarlo vuelve a ser candidato y no queda en excluidos", async () => {
    const mundo = escenario();
    const abierta = await abrir(mundo, 2026);
    await anotar(mundo, abierta.divisionAnio.id, tomi.id);

    const baja = await quitarJugadorDelPlantel(
      {
        divisionAnioId: abierta.divisionAnio.id,
        anio: 2026,
        anioEnCurso: 2026,
        personaId: tomi.id,
      },
      mundo.plantel,
    );

    expect(baja).toEqual({ ok: true });
    const despues = await abrir(mundo, 2026);
    expect(despues.vista.excluidos).toEqual([]);
    expect(despues.vista.plantel).toEqual([]);
    expect(despues.vista.candidatos.map((socio) => socio.nombre)).toEqual([
      "Tomi Álvarez",
      "Teo Gómez",
    ]);
  });
});
