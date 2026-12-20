import { describe, expect, it } from "vitest";
import { desempatePorDefecto, puntuacionPorDefecto } from "./torneo";
import {
  marcadorDeNoPresentacion,
  partidoCuentaEnTabla,
  puedeBorrarPartido,
  puedeCambiarParticipantes,
  puedeEnviarResultado,
  tablaDePosiciones,
  validarMarcador,
  validarPartido,
  type PartidoParaTabla,
  type ParticipanteParaPartido,
} from "./partido-torneo";

const rugby = puntuacionPorDefecto("Rugby");
const desempateRugby = desempatePorDefecto("Rugby");
const futbol = puntuacionPorDefecto("Fútbol");
const desempateFutbol = desempatePorDefecto("Fútbol");

const participantes: ParticipanteParaPartido[] = [
  { id: "a", nombre: "Los Cardos A", clubId: "club-a" },
  { id: "b", nombre: "Pueyrredón", clubId: "club-b" },
  { id: "c", nombre: "Once Unidos", clubId: null },
];

function partido(parcial: Partial<PartidoParaTabla> = {}): PartidoParaTabla {
  return {
    localId: "a",
    visitanteId: "b",
    puntosLocal: 27,
    puntosVisitante: 20,
    triesLocal: 4,
    triesVisitante: 2,
    noPresentado: null,
    ...parcial,
  };
}

describe("resultado corto", () => {
  it("pide dos enteros de 0 o más, y en rugby los tries de cada lado", () => {
    expect(
      validarMarcador(
        { puntosLocal: 10, puntosVisitante: 10, triesLocal: 1, triesVisitante: 1 },
        true,
      ),
    ).toBeNull();
    expect(
      validarMarcador(
        { puntosLocal: -1, puntosVisitante: 0, triesLocal: 0, triesVisitante: 0 },
        true,
      ),
    ).toMatch(/enteros/);
    expect(
      validarMarcador(
        { puntosLocal: 7, puntosVisitante: 3, triesLocal: null, triesVisitante: 1 },
        true,
      ),
    ).toMatch(/tries/);
    expect(
      validarMarcador(
        { puntosLocal: 2, puntosVisitante: 1, triesLocal: null, triesVisitante: null },
        false,
      ),
    ).toBeNull();
  });
});

describe("cargar un partido", () => {
  it("el creador puede cruzar dos participantes cualesquiera, aunque el cruce ya se haya jugado", () => {
    expect(
      validarPartido(
        {
          localId: "a",
          visitanteId: "c",
          fecha: "2026-09-12",
          hora: "15:00",
          lugar: { tipo: "escrito", sedeId: null, rivalSedeId: null, texto: "Cancha 1" },
        },
        participantes,
      ),
    ).toBeNull();
    expect(
      validarPartido(
        {
          localId: "a",
          visitanteId: "a",
          fecha: "2026-09-12",
          hora: "15:00",
          lugar: { tipo: "escrito", sedeId: null, rivalSedeId: null, texto: "Cancha 1" },
        },
        participantes,
      ),
    ).toMatch(/distintos/);
  });

  it("el lugar es una sede de club, una sede de rival o un texto", () => {
    expect(
      validarPartido(
        {
          localId: "a",
          visitanteId: "b",
          fecha: "2026-09-12",
          hora: "15:00",
          lugar: {
            tipo: "sede_club",
            sedeId: "sede-1",
            rivalSedeId: null,
            texto: "Sede Los Cardos",
          },
        },
        participantes,
      ),
    ).toBeNull();
    expect(
      validarPartido(
        {
          localId: "a",
          visitanteId: "b",
          fecha: "2026-09-12",
          hora: "15:00",
          lugar: { tipo: "sede_club", sedeId: null, rivalSedeId: null, texto: "" },
        },
        participantes,
      ),
    ).toMatch(/lugar/);
  });
});

describe("quién envía y qué se ve", () => {
  it("envía el club que juega y gestiona; si no juega ningún club de la app, no hay envío de club", () => {
    expect(
      puedeEnviarResultado({
        soloLectura: false,
        puedeGestionar: true,
        clubId: "club-a",
        local: participantes[0],
        visitante: participantes[2],
        confirmado: false,
      }),
    ).toBe(true);
    expect(
      puedeEnviarResultado({
        soloLectura: false,
        puedeGestionar: true,
        clubId: "club-b",
        local: participantes[0],
        visitante: participantes[2],
        confirmado: false,
      }),
    ).toBe(false);
    expect(
      puedeEnviarResultado({
        soloLectura: false,
        puedeGestionar: true,
        clubId: "club-a",
        local: participantes[0],
        visitante: participantes[1],
        confirmado: true,
      }),
    ).toBe(false);
  });
});

describe("editar y borrar", () => {
  it("con resultado confirmado no se cambian los participantes; se borra solo sin propuesta ni resultado", () => {
    expect(puedeCambiarParticipantes({ confirmado: true })).toBe(false);
    expect(puedeCambiarParticipantes({ confirmado: false })).toBe(true);
    expect(
      puedeBorrarPartido({ confirmado: false, hayPropuestaPendiente: false }),
    ).toBe(true);
    expect(
      puedeBorrarPartido({ confirmado: false, hayPropuestaPendiente: true }),
    ).toBe(false);
    expect(
      puedeBorrarPartido({ confirmado: true, hayPropuestaPendiente: false }),
    ).toBe(false);
  });
});

describe("no presentación", () => {
  it("en rugby el marcador de tabla es 28 a 0 y 4 tries para el que se presentó", () => {
    expect(
      marcadorDeNoPresentacion({
        noPresentado: "visitante",
        rugby: true,
        otro: null,
      }),
    ).toEqual({
      puntosLocal: 28,
      puntosVisitante: 0,
      triesLocal: 4,
      triesVisitante: 0,
    });
  });

  it("si no se presentó ninguno, el partido no suma", () => {
    expect(
      partidoCuentaEnTabla(
        partido({
          puntosLocal: 0,
          puntosVisitante: 0,
          triesLocal: 0,
          triesVisitante: 0,
          noPresentado: "ambos",
        }),
      ),
    ).toBe(false);
  });

  it("en otro deporte el marcador queda 0 a 0, salvo que el creador cargue otro", () => {
    expect(
      marcadorDeNoPresentacion({
        noPresentado: "local",
        rugby: false,
        otro: null,
      }),
    ).toEqual({
      puntosLocal: 0,
      puntosVisitante: 0,
      triesLocal: null,
      triesVisitante: null,
    });
    expect(
      marcadorDeNoPresentacion({
        noPresentado: "local",
        rugby: false,
        otro: {
          puntosLocal: 0,
          puntosVisitante: 3,
          triesLocal: null,
          triesVisitante: null,
        },
      }),
    ).toMatchObject({ puntosVisitante: 3 });
  });
});

describe("tabla de posiciones", () => {
  it("usa la puntuación del torneo, con bonus de rugby, y deja al equipo que ya jugó", () => {
    const tabla = tablaDePosiciones({
      participantes,
      partidos: [partido()],
      puntuacion: rugby,
      desempate: desempateRugby,
    });
    expect(tabla.map((fila) => fila.id)).toEqual(["a", "b", "c"]);
    expect(tabla[0]).toMatchObject({
      pj: 1,
      pg: 1,
      tries: 4,
      bonus: 1,
      pts: 5,
    });
    expect(tabla[1]).toMatchObject({
      pj: 1,
      pp: 1,
      bonus: 1,
      pts: 1,
    });
    expect(tabla[2]).toMatchObject({ pj: 0, pts: 0 });
  });

  it("la no presentación de rugby suma ganado y el bonus ofensivo", () => {
    const tabla = tablaDePosiciones({
      participantes,
      partidos: [
        partido({
          visitanteId: "c",
          puntosLocal: 28,
          puntosVisitante: 0,
          triesLocal: 4,
          triesVisitante: 0,
          noPresentado: "visitante",
        }),
      ],
      puntuacion: rugby,
      desempate: desempateRugby,
    });
    expect(tabla.find((fila) => fila.id === "a")).toMatchObject({ pts: 5, bonus: 1 });
    expect(tabla.find((fila) => fila.id === "c")).toMatchObject({ pts: 0, pp: 1 });
  });

  it("la no presentación de rugby suma el bonus ofensivo aunque el umbral no sea 4 tries", () => {
    const tabla = tablaDePosiciones({
      participantes,
      partidos: [
        partido({
          visitanteId: "c",
          puntosLocal: 28,
          puntosVisitante: 0,
          triesLocal: 4,
          triesVisitante: 0,
          noPresentado: "visitante",
        }),
      ],
      puntuacion: {
        ...rugby,
        bonusOfensivo: { tipo: "tries", n: 6, puntos: 1 },
      },
      desempate: desempateRugby,
    });
    expect(tabla.find((fila) => fila.id === "a")).toMatchObject({ pts: 5, bonus: 1 });
  });

  it("en otro deporte la no presentación da los puntos de ganado y el 0 a 0", () => {
    const tabla = tablaDePosiciones({
      participantes: participantes.slice(0, 2),
      partidos: [
        partido({
          puntosLocal: 0,
          puntosVisitante: 0,
          triesLocal: null,
          triesVisitante: null,
          noPresentado: "visitante",
        }),
      ],
      puntuacion: futbol,
      desempate: desempateFutbol,
    });
    expect(tabla[0]).toMatchObject({ id: "a", pg: 1, pts: 3, tf: 0 });
    expect(tabla[1]).toMatchObject({ id: "b", pp: 1, pts: 0 });
  });

  it("desempata a los igualados por los puntos entre ellos", () => {
    const tabla = tablaDePosiciones({
      participantes,
      partidos: [
        partido({
          localId: "a",
          visitanteId: "b",
          puntosLocal: 10,
          puntosVisitante: 10,
          triesLocal: 1,
          triesVisitante: 1,
        }),
        partido({
          localId: "a",
          visitanteId: "c",
          puntosLocal: 20,
          puntosVisitante: 0,
          triesLocal: 2,
          triesVisitante: 0,
        }),
        partido({
          localId: "b",
          visitanteId: "c",
          puntosLocal: 15,
          puntosVisitante: 0,
          triesLocal: 2,
          triesVisitante: 0,
        }),
      ],
      puntuacion: rugby,
      desempate: ["puntos_entre_igualados", "tantos_a_favor"],
    });
    // A y B suman 6: empate y victoria. Entre ellos empataron, así que el
    // siguiente criterio es tantos a favor: A tiene 30 y B 25.
    expect(tabla.map((fila) => fila.id)).toEqual(["a", "b", "c"]);
    expect(tabla[0].pts).toBe(6);
    expect(tabla[1].pts).toBe(6);
  });

  it("si falta algún try, el desempate por tries no se aplica", () => {
    const tabla = tablaDePosiciones({
      participantes: participantes.slice(0, 2),
      partidos: [
        partido({
          puntosLocal: 10,
          puntosVisitante: 10,
          triesLocal: null,
          triesVisitante: 3,
        }),
      ],
      puntuacion: { ...rugby, bonusOfensivo: null, bonusDefensivo: null },
      desempate: ["tries_entre_igualados", "tantos_a_favor"],
    });
    expect(tabla[0].tries).toBeNull();
    expect(tabla.map((fila) => fila.pts)).toEqual([2, 2]);
  });

  it("se recalcula si cambian la puntuación", () => {
    const partidos = [partido()];
    const conBonus = tablaDePosiciones({
      participantes: participantes.slice(0, 2),
      partidos,
      puntuacion: rugby,
      desempate: desempateRugby,
    });
    const sinBonus = tablaDePosiciones({
      participantes: participantes.slice(0, 2),
      partidos,
      puntuacion: { ...rugby, bonusOfensivo: null, bonusDefensivo: null },
      desempate: desempateRugby,
    });
    expect(conBonus[0].pts).toBe(5);
    expect(sinBonus[0].pts).toBe(4);
  });
});
