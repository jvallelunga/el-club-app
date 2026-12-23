import { describe, expect, it } from "vitest";
import { piezaNueva, type ElementoPersonalizado } from "./elemento-personalizado";
import {
  type DatosPredio,
  type InstalacionUbicada,
  type LineaUbicada,
  type PersonalizadoUbicado,
  type ReferenciaUbicada,
} from "./predio";
import { medidasPorDefecto, TIPOS_INSTALACION } from "./tipos-instalacion";
import { predioArmado, predioDeMuestra, predioParaVisor } from "./predio-3d";

const AREA: DatosPredio["area"] = [
  [0, 0],
  [200, 0],
  [200, 150],
  [0, 150],
];

const CANCHA_1: InstalacionUbicada = {
  instalacionId: "cancha-1",
  posicion: [100, 75],
  rotacion: 0,
  medidas: { largo: 100, ancho: 70, ingoal: 10 },
  descripcion: "La cancha principal.",
  ordenLeyenda: 1,
};

function predio(cambios: Partial<DatosPredio> = {}): DatosPredio {
  return {
    origen: { lat: -37.3, lng: -59.1 },
    area: AREA,
    instalaciones: [CANCHA_1],
    referencias: [],
    lineas: [],
    personalizados: [],
    ...cambios,
  };
}

describe("predioArmado", () => {
  it("un predio con área y una instalación ubicada está armado", () => {
    expect(predioArmado(predio())).toBe(true);
  });

  it("sin predio guardado no está armado", () => {
    expect(predioArmado(null)).toBe(false);
  });

  it("sin área no está armado, aunque tenga instalaciones", () => {
    expect(predioArmado(predio({ area: [] }))).toBe(false);
  });

  it("con área pero sin instalaciones ubicadas no está armado", () => {
    expect(predioArmado(predio({ instalaciones: [] }))).toBe(false);
  });
});

describe("predioParaVisor", () => {
  const DE_LA_SEDE = [
    { id: "cancha-1", nombre: "Cancha 1", tipo: "cancha_rugby" as const },
    { id: "pileta", nombre: "Pileta", tipo: "pileta" as const },
  ];

  it("trae el área y cada instalación ubicada con su nombre y su tipo", () => {
    expect(predioParaVisor(predio(), DE_LA_SEDE, [])).toEqual({
      area: AREA,
      instalaciones: [
        {
          id: "cancha-1",
          nombre: "Cancha 1",
          tipo: "cancha_rugby",
          posicion: [100, 75],
          rotacion: 0,
          medidas: { largo: 100, ancho: 70, ingoal: 10 },
          descripcion: "La cancha principal.",
          numero: 1,
        },
      ],
      referencias: [],
    lineas: [],
    personalizados: [],
      leyenda: [
        { id: "cancha-1", numero: 1, nombre: "Cancha 1", descripcion: "La cancha principal." },
      ],
    });
  });

  const OMBU: ReferenciaUbicada = {
    id: "ombu",
    tipo: "arbol",
    nombre: "El ombú",
    posicion: [20, 30],
    rotacion: 0,
    medidas: { alto: 12, copa: 14 },
    descripcion: "Al lado de la cancha principal.",
    ordenLeyenda: 1,
  };
  const GRADAS: ReferenciaUbicada = {
    id: "gradas",
    tipo: "gradas",
    nombre: null,
    posicion: [100, 20],
    rotacion: 180,
    medidas: { largo: 20, ancho: 4, alto: 2 },
    descripcion: null,
    ordenLeyenda: 3,
  };

  it("trae los elementos de referencia; sin nombre propio, se llaman como su tipo", () => {
    const visor = predioParaVisor(
      predio({ instalaciones: [{ ...CANCHA_1, ordenLeyenda: 2 }], referencias: [OMBU, GRADAS] }),
      DE_LA_SEDE,
      [],
    );
    expect(visor?.referencias).toEqual([
      {
        id: "ombu",
        tipo: "arbol",
        nombre: "El ombú",
        posicion: [20, 30],
        rotacion: 0,
        medidas: { alto: 12, copa: 14 },
        descripcion: "Al lado de la cancha principal.",
        numero: 1,
      },
      expect.objectContaining({ id: "gradas", nombre: "Gradas", numero: 3 }),
    ]);
  });

  it("instalaciones y elementos de referencia comparten la leyenda", () => {
    const visor = predioParaVisor(
      predio({ instalaciones: [{ ...CANCHA_1, ordenLeyenda: 2 }], referencias: [OMBU, GRADAS] }),
      DE_LA_SEDE,
      [],
    );
    expect(visor?.leyenda.map((e) => [e.numero, e.nombre])).toEqual([
      [1, "El ombú"],
      [2, "Cancha 1"],
      [3, "Gradas"],
    ]);
  });

  it("los elementos de referencia solos no arman el predio", () => {
    expect(predioArmado(predio({ instalaciones: [], referencias: [OMBU] }))).toBe(false);
    expect(predioParaVisor(predio({ instalaciones: [], referencias: [OMBU] }), DE_LA_SEDE, [])).toBeNull();
  });

  it("no muestra nada si el predio no está armado", () => {
    expect(predioParaVisor(null, DE_LA_SEDE, [])).toBeNull();
    expect(predioParaVisor(predio({ area: [] }), DE_LA_SEDE, [])).toBeNull();
    expect(predioParaVisor(predio({ instalaciones: [] }), DE_LA_SEDE, [])).toBeNull();
  });

  it("deja afuera una instalación ubicada que ya no es de la sede", () => {
    const pileta: InstalacionUbicada = {
      instalacionId: "pileta",
      posicion: [20, 20],
      rotacion: 90,
      medidas: { largo: 25, ancho: 12 },
      descripcion: null,
      ordenLeyenda: null,
    };
    const borrada: InstalacionUbicada = { ...pileta, instalacionId: "borrada" };
    const visor = predioParaVisor(predio({ instalaciones: [borrada, pileta] }), DE_LA_SEDE, []);
    expect(visor?.instalaciones.map((i) => i.id)).toEqual(["pileta"]);
  });

  it("numera según el orden de la leyenda y la lista en ese orden; lo demás va sin número", () => {
    const enLaSede = [
      ...DE_LA_SEDE,
      { id: "house", nombre: "House", tipo: "house" as const },
    ];
    const ubicada = (instalacionId: string, ordenLeyenda: number | null): InstalacionUbicada => ({
      ...CANCHA_1,
      instalacionId,
      descripcion: null,
      ordenLeyenda,
    });
    const visor = predioParaVisor(
      predio({ instalaciones: [ubicada("cancha-1", 2), ubicada("pileta", null), ubicada("house", 1)] }),
      enLaSede,
      [],
    );
    expect(visor?.instalaciones.map((i) => [i.id, i.numero])).toEqual([
      ["cancha-1", 2],
      ["pileta", null],
      ["house", 1],
    ]);
    expect(visor?.leyenda.map((e) => [e.numero, e.nombre])).toEqual([
      [1, "House"],
      [2, "Cancha 1"],
    ]);
  });

  it("si una instalación de la leyenda ya no es de la sede, los números no saltan", () => {
    const ubicada = (instalacionId: string, ordenLeyenda: number): InstalacionUbicada => ({
      ...CANCHA_1,
      instalacionId,
      ordenLeyenda,
    });
    const visor = predioParaVisor(
      predio({ instalaciones: [ubicada("borrada", 1), ubicada("cancha-1", 2), ubicada("pileta", 3)] }),
      DE_LA_SEDE,
      [],
    );
    expect(visor?.leyenda.map((e) => [e.numero, e.id])).toEqual([
      [1, "cancha-1"],
      [2, "pileta"],
    ]);
  });

  it("si ninguna instalación ubicada sigue en la sede, no muestra nada", () => {
    expect(predioParaVisor(predio(), [], [])).toBeNull();
  });

  const CAMINO: LineaUbicada = {
    id: "camino",
    tipo: "camino",
    nombre: null,
    puntos: [[0, 0], [50, 0], [50, 40]],
    medidas: { ancho: 4 },
    descripcion: "Del estacionamiento a la cancha.",
    ordenLeyenda: 1,
  };
  const VALLA: LineaUbicada = {
    id: "valla",
    tipo: "valla",
    nombre: "El cerco viejo",
    puntos: [[0, 150], [200, 150]],
    medidas: { alto: 1.5 },
    descripcion: null,
    ordenLeyenda: null,
  };

  it("trae los caminos y las vallas con sus puntos; sin nombre propio, se llaman como su tipo", () => {
    const visor = predioParaVisor(
      predio({ instalaciones: [{ ...CANCHA_1, ordenLeyenda: 2 }], lineas: [CAMINO, VALLA] }),
      DE_LA_SEDE,
      [],
    );
    expect(visor?.lineas).toEqual([
      {
        id: "camino",
        tipo: "camino",
        nombre: "Camino",
        puntos: [[0, 0], [50, 0], [50, 40]],
        medidas: { ancho: 4 },
        descripcion: "Del estacionamiento a la cancha.",
        numero: 1,
      },
      expect.objectContaining({ id: "valla", nombre: "El cerco viejo", numero: null }),
    ]);
    expect(visor?.leyenda.map((e) => [e.numero, e.nombre])).toEqual([
      [1, "Camino"],
      [2, "Cancha 1"],
    ]);
  });

  it("los caminos y las vallas solos no arman el predio", () => {
    expect(predioParaVisor(predio({ instalaciones: [], lineas: [CAMINO] }), DE_LA_SEDE, [])).toBeNull();
  });

  const ARCO: ElementoPersonalizado = { id: "arco", nombre: "Arco de entrada", piezas: [piezaNueva("arco")] };
  const EN_LA_ENTRADA: PersonalizadoUbicado = {
    id: "puesto-1",
    elementoId: "arco",
    posicion: [10, 0],
    rotacion: 90,
    escala: 1.5,
    descripcion: "Se entra por acá.",
    ordenLeyenda: 2,
  };

  it("trae los elementos personalizados con el nombre y las piezas del club", () => {
    const visor = predioParaVisor(
      predio({ personalizados: [EN_LA_ENTRADA, { ...EN_LA_ENTRADA, id: "puesto-2", ordenLeyenda: null }] }),
      DE_LA_SEDE,
      [ARCO],
    );
    expect(visor?.personalizados).toEqual([
      {
        id: "puesto-1",
        nombre: "Arco de entrada",
        piezas: ARCO.piezas,
        posicion: [10, 0],
        rotacion: 90,
        escala: 1.5,
        descripcion: "Se entra por acá.",
        numero: 2,
      },
      expect.objectContaining({ id: "puesto-2", numero: null }),
    ]);
    expect(visor?.leyenda.map((e) => [e.numero, e.nombre])).toEqual([
      [1, "Cancha 1"],
      [2, "Arco de entrada"],
    ]);
  });

  it("un elemento que el club borró no se dibuja ni deja un hueco en la leyenda", () => {
    const visor = predioParaVisor(
      predio({
        instalaciones: [{ ...CANCHA_1, ordenLeyenda: 2 }],
        personalizados: [{ ...EN_LA_ENTRADA, ordenLeyenda: 1 }],
      }),
      DE_LA_SEDE,
      [],
    );
    expect(visor?.personalizados).toEqual([]);
    expect(visor?.leyenda.map((e) => [e.numero, e.nombre])).toEqual([[1, "Cancha 1"]]);
  });
});

describe("predioDeMuestra", () => {
  it.each(TIPOS_INSTALACION.map((t) => [t.nombre, t.clave] as const))(
    "arma un predio que contiene %s entera y sin número",
    (_nombre, clave) => {
      const { area, instalaciones, leyenda } = predioDeMuestra(clave);
      const { largo, ancho, ingoal = 0 } = medidasPorDefecto(clave);
      expect(Math.max(...area.map(([este]) => este))).toBeGreaterThan(largo / 2 + ingoal);
      expect(Math.max(...area.map(([, norte]) => norte))).toBeGreaterThan(ancho / 2);
      expect(instalaciones).toMatchObject([{ tipo: clave, posicion: [0, 0], numero: null }]);
      expect(leyenda).toEqual([]);
    },
  );
});
