import { describe, expect, it } from "vitest";
import { huellaDeInstalacion, huellaDeReferencia } from "./predio";
import { medidasPorDefecto, TIPOS_INSTALACION } from "./tipos-instalacion";
import { medidasPorDefectoDeReferencia, TIPOS_REFERENCIA } from "./tipos-referencia";
import {
  COLOR_AGUA,
  COLOR_CLUB,
  escalonesDeGradas,
  luzDeReferencia,
  PALETA_3D,
  piezasDeInstalacion,
  piezasDeLinea,
  piezasDeReferencia,
  type Pieza,
} from "./piezas-3d";

describe("piezasDeLinea", () => {
  /** Las piezas que no son redondas (los tramos). */
  const tramos = (piezas: Pieza[]) => piezas.filter((p) => p.forma === "caja");

  it("un camino recto al este es una franja de su largo y su ancho, apoyada en el pasto", () => {
    const piezas = piezasDeLinea("camino", [[0, 0], [10, 0]], { ancho: 4 });
    expect(piezas).toHaveLength(1);
    const [franja] = piezas;
    expect(franja.forma).toBe("caja");
    expect(franja.tamano[0]).toBeCloseTo(10, 9);
    expect(franja.tamano[2]).toBe(4);
    expect(franja.centro[0]).toBeCloseTo(5, 9);
    expect(franja.centro[2]).toBeCloseTo(0, 9);
    // Bajita: apenas sobre el pasto, debajo del piso de una cancha (10 cm).
    expect(franja.centro[1] - franja.tamano[1] / 2).toBe(0);
    expect(franja.tamano[1]).toBeLessThan(0.1);
    expect(franja.giro ?? 0).toBeCloseTo(0, 9);
  });

  it("un tramo al norte va hacia −z en la escena, girado un cuarto de vuelta", () => {
    const [franja] = piezasDeLinea("camino", [[0, 0], [0, 10]], { ancho: 4 });
    expect(franja.centro[0]).toBeCloseTo(0, 9);
    expect(franja.centro[2]).toBeCloseTo(-5, 9);
    expect(franja.giro).toBeCloseTo(Math.PI / 2, 9);
  });

  it("sigue sus puntos: un tramo por cada par, con las vueltas redondeadas", () => {
    const piezas = piezasDeLinea("camino", [[0, 0], [50, 0], [50, 40]], { ancho: 4 });
    expect(tramos(piezas).map((p) => Math.round(p.tamano[0]))).toEqual([50, 40]);
    // En la vuelta, un disco del ancho del camino.
    expect(piezas.filter((p) => p.forma === "cilindro")).toEqual([
      expect.objectContaining({ centro: [50, expect.any(Number), 0], tamano: [4, expect.any(Number), 4] }),
    ]);
  });

  it("se saltea un tramo sin largo (dos puntos en el mismo lugar)", () => {
    const piezas = piezasDeLinea("camino", [[0, 0], [10, 0], [10, 0], [10, 10]], { ancho: 4 });
    expect(tramos(piezas)).toHaveLength(2);
  });

  it("la valla es un cerco de su alto, con postes en cada punto y como mucho cada 2,5 m", () => {
    const piezas = piezasDeLinea("valla", [[0, 0], [10, 0], [10, 4]], { alto: 1.5 });
    const postes = piezas.filter((p) => p.tamano[1] === 1.5);
    const xz = postes.map((p) => [Math.round(p.centro[0] * 100) / 100, Math.round(p.centro[2] * 100) / 100 + 0]);
    // 10 m en 4 tramos de 2,5 m (5 postes) y 4 m en 2 de 2 m (2 postes más).
    expect(xz).toEqual([
      [0, 0], [2.5, 0], [5, 0], [7.5, 0], [10, 0],
      [10, -2], [10, -4],
    ]);
    const arriba = Math.max(...piezas.map((p) => p.centro[1] + p.tamano[1] / 2));
    expect(arriba).toBeCloseTo(1.5, 9);
    // Cada tramo lleva dos travesaños a lo largo, girados como el tramo.
    const travesanos = piezas.filter((p) => p.tamano[1] < 1.5);
    expect(travesanos.map((p) => Math.round(p.tamano[0]))).toEqual([10, 10, 4, 4]);
    expect(travesanos[2].giro).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("piezasDeInstalacion", () => {
  /** Cuánto ocupan las piezas en el piso: [largo, ancho]. */
  const ocupan = (piezas: Pieza[]) => {
    const hasta = (eje: 0 | 2) =>
      2 * Math.max(...piezas.map((p) => Math.abs(p.centro[eje]) + p.tamano[eje] / 2));
    return [hasta(0), hasta(2)];
  };

  const EDIFICIOS = TIPOS_INSTALACION.filter((t) => t.forma === "edificio").map(
    (t) => [t.nombre, t.clave] as const,
  );

  it.each(EDIFICIOS)("%s tiene muros o columnas hasta su alto y el techo encima, con toda la huella", (_, clave) => {
    const piezas = piezasDeInstalacion(clave, { largo: 30, ancho: 15, alto: 5 });
    const apoyadas = piezas.filter((p) => p.centro[1] === p.tamano[1] / 2);
    expect(apoyadas.some((p) => p.tamano[1] === 5)).toBe(true);
    const cubierta = piezas.find((p) => p.centro[1] - p.tamano[1] / 2 === 5);
    expect([cubierta?.tamano[0], cubierta?.tamano[2]]).toEqual([30, 15]);
  });

  it("el house va a dos aguas; el quincho y el salón, a cuatro; el gym y el vestuario, con losa plana", () => {
    const formas = (clave: (typeof EDIFICIOS)[number][1]) =>
      new Set(piezasDeInstalacion(clave, medidasPorDefecto(clave)).map((p) => p.forma));
    expect(formas("house")).toContain("dos-aguas");
    expect(formas("quincho")).toContain("piramide");
    expect(formas("salon")).toContain("piramide");
    expect(formas("gym")).toEqual(new Set(["caja"]));
    expect(formas("vestuario")).toEqual(new Set(["caja"]));
  });

  it("el facetado queda para árboles y piedras: ninguna instalación lo usa", () => {
    for (const { clave } of TIPOS_INSTALACION) {
      const piezas = piezasDeInstalacion(clave, medidasPorDefecto(clave));
      expect(piezas.some((p) => p.forma === "copa" || p.forma === "roca" || p.lados)).toBe(false);
    }
  });

  it.each(EDIFICIOS)("%s lleva un detalle del color del club, menos el quincho", (_, clave) => {
    const conAcento = piezasDeInstalacion(clave, medidasPorDefecto(clave)).some((p) => p.color === COLOR_CLUB);
    expect(conAcento).toBe(clave !== "quincho");
  });

  it("«Otra» es un bloque de largo × alto × ancho, sin techo", () => {
    expect(piezasDeInstalacion("otra", { largo: 10, ancho: 6, alto: 3 })).toEqual([
      expect.objectContaining({ forma: "caja", centro: [0, 1.5, 0], tamano: [10, 3, 6] }),
    ]);
  });

  it("la pileta mide largo × ancho en total, con el agua adentro del borde", () => {
    const piezas = piezasDeInstalacion("pileta", { largo: 25, ancho: 12 });
    expect(ocupan(piezas)).toEqual([25, 12]);
    const agua = piezas.find((p) => p.color === COLOR_AGUA);
    expect(agua!.tamano[0]).toBeLessThan(25);
    expect(agua!.tamano[2]).toBeLessThan(12);
  });

  it("la cancha de rugby ocupa el largo más un in-goal en cada punta, con las haches en las líneas de try", () => {
    const piezas = piezasDeInstalacion("cancha_rugby", { largo: 100, ancho: 70, ingoal: 10 });
    expect(ocupan(piezas)).toEqual([120, 70]);
    const palos = piezas.filter((p) => p.tamano[1] > 5);
    expect(palos).toHaveLength(4);
    expect(new Set(palos.map((p) => Math.abs(p.centro[0])))).toEqual(new Set([50]));
  });

  it.each(TIPOS_INSTALACION.map((t) => [t.nombre, t.clave] as const))(
    "%s ocupa en el piso lo mismo que su huella en el editor",
    (_, clave) => {
      const medidas = medidasPorDefecto(clave);
      const huella = huellaDeInstalacion({ posicion: [0, 0], rotacion: 0, medidas });
      const largo = huella[1][0] - huella[0][0];
      const ancho = huella[3][1] - huella[0][1];
      const [x, z] = ocupan(piezasDeInstalacion(clave, medidas));
      expect(x).toBeCloseTo(largo, 6);
      expect(z).toBeCloseTo(ancho, 6);
    },
  );

  it("con otras medidas, la instalación cambia de tamaño", () => {
    const piezas = piezasDeInstalacion("cancha_hockey", { largo: 80, ancho: 50 });
    expect(ocupan(piezas)).toEqual([80, 50]);
  });
});

describe("piezasDeReferencia", () => {
  /** Cuánto ocupan las piezas: [largo (x), alto (y, desde el piso), ancho (z)]. */
  const ocupan = (piezas: Pieza[]) => {
    const hasta = (eje: 0 | 2) =>
      2 * Math.max(...piezas.map((p) => Math.abs(p.centro[eje]) + p.tamano[eje] / 2));
    const arriba = Math.max(...piezas.map((p) => p.centro[1] + p.tamano[1] / 2));
    return [hasta(0), arriba, hasta(2)];
  };

  it("el árbol tiene la altura y el diámetro de copa de sus medidas", () => {
    const piezas = piezasDeReferencia("arbol", { alto: 12, copa: 14 });
    expect(ocupan(piezas)).toEqual([14, 12, 14]);
    // Low-poly: tronco facetado y copa de tres verdes.
    expect(piezas.map((p) => p.forma)).toEqual(["cilindro", "copa", "copa", "copa"]);
    expect(piezas[0].lados).toBe(6);
    expect(piezas.slice(1).map((p) => p.color)).toEqual([...PALETA_3D.hojas]);
  });

  it("la piedra es una roca de su diámetro y su alto", () => {
    expect(piezasDeReferencia("piedra", { diametro: 1.5, alto: 1 })).toEqual([
      expect.objectContaining({ forma: "roca", centro: [0, 0.5, 0], tamano: [1.5, 1, 1.5] }),
    ]);
  });

  it("el bebedero mide largo × alto × ancho", () => {
    expect(ocupan(piezasDeReferencia("bebedero", { largo: 1, ancho: 0.5, alto: 1 }))).toEqual([1, 1, 0.5]);
  });

  it("las gradas son escalones que suben hacia atrás, hasta el alto", () => {
    const piezas = piezasDeReferencia("gradas", { largo: 20, ancho: 4, alto: 2 });
    expect(piezas).toHaveLength(escalonesDeGradas(2));
    expect(ocupan(piezas)).toEqual([20, 2, 4]);
    // El frente (z positivo) es el escalón más bajo.
    const porFondo = [...piezas].sort((a, b) => b.centro[2] - a.centro[2]);
    const altos = porFondo.map((p) => p.tamano[1]);
    expect(altos).toEqual([...altos].sort((a, b) => a - b));
  });

  it("la cantidad de escalones sale del alto: unos 45 cm cada uno", () => {
    expect(escalonesDeGradas(2)).toBe(4);
    expect(escalonesDeGradas(3)).toBe(7);
    expect(escalonesDeGradas(0.5)).toBe(1);
  });

  it("la tribuna son las mismas gradas con techo", () => {
    const medidas = { largo: 30, ancho: 6, alto: 3 };
    const gradas = piezasDeReferencia("gradas", medidas);
    const tribuna = piezasDeReferencia("tribuna", medidas);
    expect(tribuna.slice(0, gradas.length)).toEqual(gradas);
    const [largo, alto, ancho] = ocupan(tribuna);
    expect([largo, ancho]).toEqual([30, 6]);
    expect(alto).toBeGreaterThan(3 + 2);
  });

  it.each([
    ["torre_luces", { largo: 3, ancho: 1, alto: 18 }],
    ["farol", { diametro: 0.6, alto: 4.5 }],
  ] as const)("la luminaria %s llega a su alto y tiene focos arriba", (tipo, medidas) => {
    const piezas = piezasDeReferencia(tipo, medidas);
    expect(ocupan(piezas)[1]).toBeCloseTo(medidas.alto);
    const focos = piezas.filter((p) => p.color === PALETA_3D.luz);
    expect(focos.length).toBeGreaterThan(0);
    for (const foco of focos) expect(foco.centro[1]).toBeGreaterThan(medidas.alto * 0.8);
  });

  it.each(TIPOS_REFERENCIA.map((t) => [t.nombre, t.clave] as const))(
    "%s ocupa en el piso lo mismo que su huella en el editor",
    (_, tipo) => {
      const medidas = medidasPorDefectoDeReferencia(tipo);
      const huella = huellaDeReferencia({ tipo, posicion: [0, 0], rotacion: 0, medidas });
      const largo = Math.max(...huella.map((p) => p[0])) - Math.min(...huella.map((p) => p[0]));
      const ancho = Math.max(...huella.map((p) => p[1])) - Math.min(...huella.map((p) => p[1]));
      const [x, , z] = ocupan(piezasDeReferencia(tipo, medidas));
      expect(x).toBeCloseTo(largo, 6);
      expect(z).toBeCloseTo(ancho, 6);
    },
  );
});

describe("luzDeReferencia", () => {
  const torre = { largo: 3, ancho: 1, alto: 20 };

  it("la torre de luces alumbra hacia su frente: con 0°, al sur; con 90°, al oeste", () => {
    const alSur = luzDeReferencia({ tipo: "torre_luces", posicion: [10, 50], rotacion: 0, medidas: torre })!;
    expect(alSur.tipo).toBe("reflector");
    expect(alSur.centro[0]).toBeCloseTo(10);
    expect(alSur.centro[1]).toBeCloseTo(20);
    const alOeste = luzDeReferencia({ tipo: "torre_luces", posicion: [10, 50], rotacion: 90, medidas: torre })!;
    expect(alOeste.centro[0]).toBeCloseTo(-20);
    expect(alOeste.centro[1]).toBeCloseTo(50);
  });

  it("el farol alumbra a su alrededor", () => {
    const luz = luzDeReferencia({ tipo: "farol", posicion: [3, 4], rotacion: 30, medidas: { diametro: 0.6, alto: 5 } })!;
    expect(luz.tipo).toBe("farol");
    expect(luz.centro).toEqual([3, 4]);
  });

  it.each(["torre_luces", "farol"] as const)("%s: cuanto más alta, más lejos llega", (tipo) => {
    const alcance = (alto: number) =>
      luzDeReferencia({
        tipo,
        posicion: [0, 0],
        rotacion: 0,
        medidas: { ...medidasPorDefectoDeReferencia(tipo), alto },
      })!.alcance;
    expect(alcance(12)).toBeGreaterThan(alcance(6));
  });

  it("lo que no es una luminaria no da luz", () => {
    const conLuz = TIPOS_REFERENCIA.filter(({ clave }) =>
      luzDeReferencia({
        tipo: clave,
        posicion: [0, 0],
        rotacion: 0,
        medidas: medidasPorDefectoDeReferencia(clave),
      }),
    );
    expect(conLuz.map((t) => t.clave)).toEqual(["torre_luces", "farol"]);
  });
});
