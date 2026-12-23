import { describe, expect, it } from "vitest";
import {
  ajustarDimension,
  ajustarPosicion,
  ajustarRotacion,
  duplicarPieza,
  elementoParaGuardar,
  errorDelElemento,
  huellaDePersonalizado,
  piezaNueva,
  piezas3DDeElemento,
  piezasGuardadas,
  PIEZAS_MAXIMAS,
  siguientePaso,
  TIPOS_PIEZA,
  type PiezaPersonalizada,
} from "./elemento-personalizado";
import { COLOR_CLUB, PALETA_3D } from "./piezas-3d";

const pieza = (cambios: Partial<PiezaPersonalizada> = {}): PiezaPersonalizada => ({
  ...piezaNueva("caja"),
  ...cambios,
});

describe("armar un elemento", () => {
  it("una pieza nueva de cada tipo se puede guardar tal cual", () => {
    const piezas = TIPOS_PIEZA.map((t) => piezaNueva(t.clave));
    expect(errorDelElemento({ nombre: "Entrada", piezas })).toBeNull();
  });

  it("la posición va de a medio metro y no sale de los límites", () => {
    expect(ajustarPosicion(1.3)).toBe(1.5);
    expect(ajustarPosicion(-0.2)).toBe(0);
    expect(ajustarPosicion(-3, 0)).toBe(0);
    expect(ajustarPosicion(80)).toBe(50);
  });

  it("la rotación va de a 15° y da la vuelta", () => {
    expect(ajustarRotacion(20)).toBe(15);
    expect(ajustarRotacion(-15)).toBe(345);
    expect(ajustarRotacion(360)).toBe(0);
  });

  it("una dimensión no baja de su mínimo y vuelve a los múltiplos del paso", () => {
    expect(ajustarDimension(0, "ancho")).toBe(0.2);
    expect(ajustarDimension(0, "profundidad")).toBe(0.1);
    expect(ajustarDimension(99, "alto")).toBe(50);
    expect(siguientePaso(0.2, 0.5, 1)).toBe(0.5);
    expect(siguientePaso(1.5, 0.5, -1)).toBe(1);
    expect(siguientePaso(0.3, 0.1, 1)).toBe(0.4);
    expect(siguientePaso(0.3, 0.1, -1)).toBe(0.2);
  });

  it("duplicar corre la copia un metro, sin salirse", () => {
    expect(duplicarPieza(pieza({ x: 2 })).x).toBe(3);
    expect(duplicarPieza(pieza({ x: 50 })).x).toBe(49);
  });
});

describe("errorDelElemento", () => {
  const con = (cambios: object) => errorDelElemento({ nombre: "Entrada", piezas: [{ ...pieza(), ...cambios }] });

  it("pide un nombre y al menos una pieza", () => {
    expect(errorDelElemento({ nombre: "  ", piezas: [pieza()] })).toMatch(/nombre/);
    expect(errorDelElemento({ nombre: "a".repeat(61), piezas: [pieza()] })).toMatch(/60/);
    expect(errorDelElemento({ nombre: "Entrada", piezas: [] })).toMatch(/pieza/);
    expect(errorDelElemento(null)).toBeTruthy();
  });

  it("no acepta más piezas que el máximo", () => {
    const piezas = Array.from({ length: PIEZAS_MAXIMAS + 1 }, () => pieza());
    expect(errorDelElemento({ nombre: "Entrada", piezas })).toMatch(/100/);
  });

  it.each([
    ["un tipo que no existe", { tipo: "esfera" }],
    ["abajo del piso", { y: -0.5 }],
    ["demasiado lejos", { x: 51 }],
    ["sin ancho", { ancho: 0 }],
    ["un alto que no es número", { alto: "3" }],
    ["una rotación que no es número", { rotacion: NaN }],
    ["un color suelto", { color: "#ff0000" }],
    ["un texto largo", { texto: "UN TEXTO DEMASIADO LARGO" }],
    ["un texto donde no va", { tipo: "rampa", texto: "HOLA" }],
    ["un techo sin forma", { tipo: "techo", techo: null }],
    ["forma de techo en un muro", { techo: "dos-aguas" }],
  ])("no acepta una pieza con %s", (_, cambios) => {
    expect(con(cambios)).toBeTruthy();
  });

  it("acepta texto en un arco y en un muro", () => {
    expect(con({ tipo: "arco", texto: "Bienvenidos" })).toBeNull();
    expect(con({ texto: "Estacionamiento" })).toBeNull();
  });
});

describe("guardar y leer", () => {
  it("limpia el nombre y el texto, redondea y deja solo los campos de la pieza", () => {
    const { nombre, piezas } = elementoParaGuardar({
      nombre: "  Arco   de entrada ",
      piezas: [{ ...pieza({ ancho: 1.23456, rotacion: 360, texto: "  " }), id: "local" } as PiezaPersonalizada],
    });
    expect(nombre).toBe("Arco de entrada");
    expect(piezas[0]).toEqual(pieza({ ancho: 1.23, rotacion: 0, texto: null }));
  });

  it("al leer descarta lo que no sirve", () => {
    expect(piezasGuardadas([pieza(), { tipo: "esfera" }, null])).toEqual([pieza()]);
    expect(piezasGuardadas("nada")).toEqual([]);
  });
});

describe("piezas3DDeElemento", () => {
  it("la base de la pieza va a la altura que se le puso", () => {
    const [p] = piezas3DDeElemento([pieza({ x: 1, y: 2, z: 3, alto: 1.5 })]);
    expect(p.centro).toEqual([1, 2.75, 3]);
  });

  it("gira en sentido horario, como todo en el predio", () => {
    const [p] = piezas3DDeElemento([pieza({ rotacion: 90 })]);
    expect(p.giro).toBeCloseTo(-Math.PI / 2);
  });

  it("cada tipo tiene su forma, y el techo, dos", () => {
    const forma = (p: PiezaPersonalizada) => piezas3DDeElemento([p])[0].forma;
    expect(forma(piezaNueva("arco"))).toBe("arco");
    expect(forma(piezaNueva("cilindro"))).toBe("cilindro");
    expect(forma(piezaNueva("rampa"))).toBe("rampa");
    expect(forma(piezaNueva("techo"))).toBe("dos-aguas");
    expect(forma({ ...piezaNueva("techo"), techo: "piramidal" })).toBe("piramide");
  });

  it("el color del club queda como tal, para que lo resuelva el lienzo", () => {
    expect(piezas3DDeElemento([pieza({ color: "club" })])[0].color).toBe(COLOR_CLUB);
    expect(piezas3DDeElemento([pieza()])[0].color).toBe(PALETA_3D.cal);
  });

  it("el texto se pinta en mayúsculas", () => {
    expect(piezas3DDeElemento([pieza({ texto: "Peñarol" })])[0].texto).toBe("PEÑAROL");
  });

  it("un árbol es el mismo del predio, corrido a su lugar", () => {
    const piezas = piezas3DDeElemento([{ ...piezaNueva("arbol"), x: 4, y: 1, z: -2 }]);
    expect(piezas.map((p) => p.forma)).toEqual(["cilindro", "copa", "copa", "copa"]);
    expect(piezas[0].centro[0]).toBeCloseTo(4);
    expect(piezas[0].centro[1] - piezas[0].tamano[1] / 2).toBeCloseTo(1);
    expect(piezas[0].centro[2]).toBeCloseTo(-2);
  });
});

describe("huellaDePersonalizado", () => {
  const redondeada = (...params: Parameters<typeof huellaDePersonalizado>) =>
    huellaDePersonalizado(...params).map((p) => p.map((n) => Math.round(n * 100) / 100 + 0));

  it("es el rectángulo que ocupan las piezas, con el frente al sur y la escala", () => {
    const piezas = [pieza({ ancho: 4, profundidad: 1 }), pieza({ x: 5, z: 2, ancho: 2, profundidad: 2 })];
    // x de -2 a 6; z (hacia el sur) de -0,5 a 3.
    expect(redondeada({ posicion: [100, 50], rotacion: 0, escala: 2 }, piezas)).toEqual([
      [96, 44], [112, 44], [112, 51], [96, 51],
    ]);
  });

  it("gira con la pieza y con el elemento", () => {
    const ancho = pieza({ ancho: 4, profundidad: 1, rotacion: 90 });
    expect(redondeada({ posicion: [0, 0], rotacion: 0, escala: 1 }, [ancho])).toEqual([
      [-0.5, -2], [0.5, -2], [0.5, 2], [-0.5, 2],
    ]);
    // Con 90° en sentido horario, el frente (sur) pasa a mirar al oeste.
    const adelante = pieza({ ancho: 1, profundidad: 1, z: 5 });
    expect(redondeada({ posicion: [0, 0], rotacion: 90, escala: 1 }, [adelante])[0][0]).toBe(-5.5);
  });
});
