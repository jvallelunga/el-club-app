/**
 * El entorno del predio 3D (#239): un paisaje inventado alrededor del área
 * (campos, caminos, casas, arboledas y montañas) para que el predio no quede
 * flotando en la nada. No sale de ningún dato y es el mismo cada vez que se
 * abre: la misma área da siempre el mismo entorno.
 *
 * Se arma en coordenadas propias: u va en la dirección del lado más largo del
 * área y v, a 90° antihorario, así los campos y los caminos acompañan al predio.
 */

import {
  luzDeReferencia,
  PALETA_3D,
  piezasDeArbol,
  piezasDeReferencia,
  type Luz,
  type Pieza,
  type Tripla,
} from "./piezas-3d";
import type { Punto } from "./predio";

/** Un conjunto de piezas en su lugar; la rotación va en grados, en sentido horario. */
export type ParteDelEntorno = { piezas: Pieza[]; posicion: Punto; rotacion: number };

export type Entorno = {
  partes: ParteDelEntorno[];
  /** Los faroles de las calles: de noche alumbran la calle, nunca el predio. */
  luces: Luz[];
  /** El centro del área. */
  centro: Punto;
  /** La diagonal del área: la medida del predio. */
  tamano: number;
  /** La medida del paisaje: va de unos metros del área a unas cinco veces esto. */
  escala: number;
};

/** Un predio chico (una vista previa) igual tiene campos de tamaño creíble. */
const ESCALA_MINIMA_ENTORNO = 150;
/** El pasto entre el área y los caminos o los campos, en metros. */
const MARGEN_DEL_AREA = 22;
const ANCHO_CALLE = 8;
const FAROL_DE_CALLE = { diametro: 0.6, alto: 6 };

/** Cuánto baja cada capa del suelo, en partes de la escala: evita que titilen de lejos. */
const CAPA = { calle: 1 / 2200, campo: 1 / 1100 } as const;
/** Hasta dónde baja el suelo de abajo de todo. */
export const BAJO_EL_ENTORNO = 1 / 650;

const COLOR_CALLE = "#c9bfac";
const PASTURAS = ["#a5bd8c", "#97b37f", "#b0c496", "#8ea975"] as const;
const SEMBRADOS: readonly (readonly [string, string])[] = [
  ["#cdbf85", "#c3b377"],
  ["#93b377", "#86a86b"],
  ["#b79f7b", "#ad9470"],
  ["#bcc78a", "#b0bd7d"],
];

type Rango = readonly [number, number];
/** Los cordones de montañas, de adelante hacia atrás; las medidas van en veces la escala. */
const CORDONES: readonly {
  cuantas: number;
  lejos: Rango;
  alto: Rango;
  largo: Rango;
  ancho: Rango;
  colores: readonly string[];
  nevadas: boolean;
}[] = [
  { cuantas: 20, lejos: [4.5, 5.1], alto: [0.28, 0.5], largo: [1.7, 2.5], ancho: [1, 1.4], colores: ["#7f9a76", "#748f6e", "#8aa27d"], nevadas: false },
  { cuantas: 22, lejos: [5.6, 6.3], alto: [0.65, 1.05], largo: [2, 2.9], ancho: [1.4, 1.9], colores: ["#84907f", "#7a8780", "#8f9788"], nevadas: false },
  { cuantas: 20, lejos: [6.9, 7.6], alto: [1.15, 1.75], largo: [2.4, 3.3], ancho: [1.8, 2.4], colores: ["#858d92", "#7b858c", "#90969a"], nevadas: true },
];

const FOLLAJE = [...PALETA_3D.hojas, "#4a7f52"] as const;
const TECHOS = [PALETA_3D.terracota, PALETA_3D.pizarra, PALETA_3D.terracota] as const;

/** Números de 0 a 1 que siempre salen en el mismo orden. */
function sorteo(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Si el punto cae adentro del polígono. */
export function estaEnElArea([x, y]: Punto, area: readonly Punto[]): boolean {
  let adentro = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [area[i], area[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) adentro = !adentro;
  }
  return adentro;
}

/** Distancia del punto al borde del área, en metros. */
export function distanciaAlBorde([x, y]: Punto, area: readonly Punto[]): number {
  return Math.min(
    ...area.map(([ax, ay], i) => {
      const [bx, by] = area[(i + 1) % area.length];
      const [dx, dy] = [bx - ax, by - ay];
      const largo = dx * dx + dy * dy;
      const t = largo === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / largo));
      return Math.hypot(x - ax - t * dx, y - ay - t * dy);
    }),
  );
}

/** Un rectángulo acostado con la cara de arriba en `y`. */
const llano = (x: number, z: number, largo: number, ancho: number, y: number, color: string): Pieza => {
  const alto = 0.05;
  return { forma: "caja", centro: [x, y - alto / 2, z], tamano: [largo, alto, ancho], color };
};

const caja = (centro: Tripla, tamano: Tripla, color: string): Pieza => ({ forma: "caja", centro, tamano, color });

/** Un árbol del fondo: más simple que los del predio, que hay cientos. */
function arbolDelFondo(alto: number, copa: number, color: string): Pieza[] {
  const altoCopa = alto * 0.8;
  return [
    {
      forma: "cilindro",
      centro: [0, alto * 0.2, 0],
      tamano: [copa * 0.12, alto * 0.4, copa * 0.12],
      color: PALETA_3D.tronco,
      lados: 5,
    },
    { forma: "copa", centro: [0, alto - altoCopa / 2, 0], tamano: [copa, altoCopa, copa], color },
  ];
}

/** Una casa con su techo; de noche, algunas ventanas quedan prendidas. */
function casa(azar: () => number): Pieza[] {
  const [largo, ancho, alto] = [9 + azar() * 5, 7 + azar() * 2, 3];
  const altoTecho = 2.2;
  const ventana = () => (azar() < 0.65 ? PALETA_3D.vidrio : PALETA_3D.pizarra);
  return [
    caja([0, alto / 2, 0], [largo, alto, ancho], azar() < 0.7 ? PALETA_3D.cal : PALETA_3D.piedraClara),
    {
      forma: "dos-aguas",
      centro: [0, alto + altoTecho / 2, 0],
      tamano: [largo + 1, altoTecho, ancho + 1],
      color: TECHOS[Math.floor(azar() * TECHOS.length)],
    },
    ...[ancho / 2, -ancho / 2].flatMap((z) =>
      [-largo * 0.28, largo * 0.28].map((x) => caja([x, 1.6, z], [1.6, 1.3, 0.12], ventana())),
    ),
    caja([0, 1.1, ancho / 2], [1.1, 2.2, 0.12], PALETA_3D.madera),
  ];
}

/** Un galpón con dos silos. */
function galpon(): Pieza[] {
  const silo = (x: number): Pieza[] => [
    { forma: "cilindro", centro: [x, 5, -2], tamano: [6, 10, 6], color: PALETA_3D.piedraClara },
    { forma: "cilindro", centro: [x, 10.4, -2], tamano: [4, 0.8, 4], color: PALETA_3D.piedra },
  ];
  return [
    caja([0, 2.75, 0], [26, 5.5, 13], PALETA_3D.piedra),
    { forma: "dos-aguas", centro: [0, 7, 0], tamano: [27, 3, 14], color: PALETA_3D.pizarra },
    caja([-5, 2, 6.5], [6, 4, 0.2], PALETA_3D.madera),
    ...silo(19),
    ...silo(26.5),
  ];
}

/** Rollos de pasto. */
const rollo = (): Pieza[] => [
  { forma: "cilindro", centro: [0, 0.8, 0], tamano: [2.2, 1.6, 2.2], color: "#cdb878" },
];

/** Los cortes de los campos en un eje: del predio hacia afuera, cada vez más grandes. */
function cortes(medio: number, escala: number): number[] {
  const bordes = [medio];
  for (const ancho of [0.5, 0.65, 0.85, 1.1, 1.5]) bordes.push(bordes.at(-1)! + ancho * escala);
  return [...bordes.map((b) => 0 - b).reverse(), ...bordes];
}

export function entornoDelPredio(area: readonly Punto[]): Entorno {
  const azar = sorteo(26);
  const entre = (desde: number, hasta: number) => desde + azar() * (hasta - desde);
  const unoDe = <T,>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];

  // La dirección del lado más largo, y la caja del área en esa dirección.
  const lados = area.map((a, i) => {
    const b = area[(i + 1) % area.length];
    return { largo: Math.hypot(b[0] - a[0], b[1] - a[1]), angulo: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  });
  let { angulo } = lados.reduce((mayor, lado) => (lado.largo > mayor.largo ? lado : mayor));
  // v mira al fondo de la vista inicial (al noroeste): ahí van la calle y las casas.
  if (Math.cos(angulo + Math.PI / 2) * -0.5 + Math.sin(angulo + Math.PI / 2) * 0.87 < 0) angulo += Math.PI;
  const [cos, sin] = [Math.cos(angulo), Math.sin(angulo)];
  const enUV = ([e, n]: Punto): Punto => [e * cos + n * sin, n * cos - e * sin];
  const enMetros = ([u, v]: Punto): Punto => [u * cos - v * sin, u * sin + v * cos];
  const uv = area.map(enUV);
  const [us, vs] = [uv.map((p) => p[0]), uv.map((p) => p[1])];
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const medio: Punto = [(u0 + u1) / 2, (v0 + v1) / 2];
  const [es, ns] = [area.map((p) => p[0]), area.map((p) => p[1])];
  const centro: Punto = [(Math.min(...es) + Math.max(...es)) / 2, (Math.min(...ns) + Math.max(...ns)) / 2];
  const tamano = Math.max(
    40,
    Math.hypot(Math.max(...es) - Math.min(...es), Math.max(...ns) - Math.min(...ns)),
  );
  const escala = Math.max(ESCALA_MINIMA_ENTORNO, tamano);

  const rotacionBase = (-angulo * 180) / Math.PI;
  const partes: ParteDelEntorno[] = [];
  /** Pone unas piezas en (u, v) desde el medio del área. */
  const poner = (piezas: Pieza[], u: number, v: number, giro = 0) =>
    partes.push({ piezas, posicion: enMetros([medio[0] + u, medio[1] + v]), rotacion: rotacionBase + giro });
  const arbol = (u: number, v: number, alto: number, copa: number) =>
    poner(arbolDelFondo(alto, copa, unoDe(FOLLAJE)), u, v, entre(0, 360));

  const cortesU = cortes((u1 - u0) / 2 + MARGEN_DEL_AREA, escala);
  const cortesV = cortes((v1 - v0) / 2 + MARGEN_DEL_AREA, escala);
  const centroDelCorte = cortesU.length / 2 - 1;
  const [bordeU, bordeV] = [cortesU[centroDelCorte + 1], cortesV[centroDelCorte + 1]];

  // Las dos calles, que se cruzan en una esquina del predio y se pierden de vista.
  const largoCalle = 9 * escala;
  const yCalle = -CAPA.calle * escala;
  const [calleU, calleV] = [bordeU + ANCHO_CALLE / 2, bordeV + ANCHO_CALLE / 2];
  poner([llano(0, 0, largoCalle, ANCHO_CALLE, yCalle, COLOR_CALLE)], 0, calleV);
  poner([llano(0, 0, ANCHO_CALLE, largoCalle, yCalle, COLOR_CALLE)], calleU, 0);

  // Los campos: una grilla alrededor del predio.
  const yCampo = -CAPA.campo * escala;
  for (let i = 0; i < cortesU.length - 1; i++) {
    for (let j = 0; j < cortesV.length - 1; j++) {
      const anillo = Math.max(Math.abs(i - centroDelCorte), Math.abs(j - centroDelCorte));
      if (anillo === 0) continue;
      const barrio = j === centroDelCorte + 1 && Math.abs(i - centroDelCorte) <= 1;
      const borde = 4;
      const u = [cortesU[i] + borde + (i === centroDelCorte + 1 ? ANCHO_CALLE : 0), cortesU[i + 1] - borde];
      const v = [cortesV[j] + borde + (j === centroDelCorte + 1 ? ANCHO_CALLE : 0), cortesV[j + 1] - borde];
      const [largo, ancho] = [u[1] - u[0], v[1] - v[0]];
      const [cu, cv] = [(u[0] + u[1]) / 2, (v[0] + v[1]) / 2];
      const suerte = azar();

      if (barrio || suerte < 0.45) {
        poner([llano(0, 0, largo, ancho, yCampo, unoDe(PASTURAS))], cu, cv);
      } else {
        const tonos = unoDe(SEMBRADOS);
        const surcos = 2 * Math.round(Math.min(16, Math.max(4, largo / 14)) / 2);
        const paso = largo / surcos;
        poner(
          Array.from({ length: surcos }, (_, k) =>
            llano(-largo / 2 + paso * (k + 0.5), 0, paso, ancho, yCampo, tonos[k % 2]),
          ),
          cu,
          cv,
        );
        if (suerte > 0.88 && anillo <= 2) {
          for (let k = 0; k < 7; k++) {
            poner(rollo(), cu + entre(-0.4, 0.4) * largo, cv + entre(-0.4, 0.4) * ancho);
          }
        }
      }
      if (barrio) continue;

      // Cortinas de árboles en el borde de afuera de algunos campos.
      if (anillo <= 2 && azar() < 0.75) {
        const alLargo = azar() < 0.5;
        const total = alLargo ? largo : ancho;
        const alamos = azar() < 0.5;
        const cada = alamos ? 9 : 14;
        for (let k = 0; k < Math.floor(total / cada); k++) {
          if (azar() < 0.12) continue;
          const a = -total / 2 + cada * (k + 0.5) + entre(-1.5, 1.5);
          const fuera = (n: number) => (n < 0 ? -1 : 1);
          const [au, av] = alLargo ? [cu + a, cv + (fuera(cv) * ancho) / 2] : [cu + (fuera(cu) * largo) / 2, cv + a];
          if (alamos) arbol(au, av, entre(12, 16), entre(3.4, 4.4));
          else arbol(au, av, entre(7, 11), entre(6, 9));
        }
      }
      // Montes: más lejos, las copas se juntan en manchones.
      if (azar() < (anillo <= 2 ? 0.45 : 0.6)) {
        const [mu, mv] = [cu + entre(-0.25, 0.25) * largo, cv + entre(-0.25, 0.25) * ancho];
        const cuantos = anillo <= 2 ? 22 : 10;
        const parte = anillo <= 2 ? 1 : 2.4;
        for (let k = 0; k < cuantos; k++) {
          const [radio, vuelta] = [Math.sqrt(azar()) * 26 * parte, entre(0, 2 * Math.PI)];
          arbol(mu + radio * Math.cos(vuelta), mv + radio * Math.sin(vuelta), entre(8, 12) * parte ** 0.5, entre(8, 12) * parte);
        }
      }
      if (anillo === 2 && suerte > 0.28 && suerte < 0.45) {
        poner(galpon(), cu, cv, entre(-12, 12));
        for (const du of [-26, -34, 42]) arbol(cu + du, cv - 14 + entre(-4, 4), entre(8, 11), entre(7, 9));
      }
    }
  }

  // Las casas, del otro lado de la calle.
  const largoBarrio = bordeU + 0.45 * escala;
  for (let u = -largoBarrio; u < largoBarrio; u += entre(24, 38)) {
    if (Math.abs(u - calleU) < ANCHO_CALLE + 8) continue;
    for (const fila of escala > 220 ? [0, 1] : [0]) {
      if (azar() < 0.18) continue;
      const v = calleV + 20 + fila * 42 + entre(-2, 4);
      poner(casa(azar), u, v, entre(-4, 4));
      arbol(u + entre(11, 14), v + entre(-6, 8), entre(6, 9), entre(5, 7));
    }
  }

  // Los faroles, en la vereda de enfrente, a lo largo del predio.
  const luces: Luz[] = [];
  const farolEnLaCalle = (u: number, v: number) => {
    poner(piezasDeReferencia("farol", FAROL_DE_CALLE), u, v);
    const { posicion } = partes.at(-1)!;
    luces.push(luzDeReferencia({ tipo: "farol", posicion, rotacion: 0, medidas: FAROL_DE_CALLE })!);
  };
  const cada = Math.max(28, escala / 14);
  for (let u = -bordeU; u < bordeU; u += cada) farolEnLaCalle(u, calleV + ANCHO_CALLE / 2 + 1);
  for (let v = -bordeV; v < bordeV; v += cada) farolEnLaCalle(calleU + ANCHO_CALLE / 2 + 1, v);

  // Una arboleda despareja que bordea el área, del lado de afuera. En un predio
  // chico no va adelante (al sureste, de donde se mira al abrir): taparía todo.
  const taparia = ([e, n]: Punto) =>
    tamano < ESCALA_MINIMA_ENTORNO && (e - centro[0]) * 0.5 - (n - centro[1]) * 0.87 > 0;
  area.forEach((a, i) => {
    const b = area[(i + 1) % area.length];
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let tupido = azar() < 0.5;
    for (let t = 6; t < largo; t += entre(8, 15)) {
      if (azar() < 0.22) tupido = !tupido;
      if (!tupido) continue;
      const afuera = entre(9, 16);
      const [dx, dy] = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
      const [alto, copa] = [entre(6, 10), entre(5, 7.5)];
      for (const lado of [1, -1]) {
        const punto: Punto = [a[0] + dx * t - dy * afuera * lado, a[1] + dy * t + dx * afuera * lado];
        if (estaEnElArea(punto, area) || distanciaAlBorde(punto, area) < copa / 2 + 3) continue;
        if (taparia(punto)) continue;
        partes.push({ piezas: piezasDeArbol({ alto, largo: copa, ancho: copa }), posicion: punto, rotacion: entre(0, 360) });
      }
    }
  });

  // Las montañas del horizonte: lomas verdes adelante, montañas atrás y, al
  // fondo, los picos nevados.
  for (const { cuantas, lejos, alto, largo, ancho, colores, nevadas } of CORDONES) {
    for (let k = 0; k < cuantas; k++) {
      const vuelta = ((k + entre(-0.25, 0.25)) / cuantas) * 2 * Math.PI;
      const distancia = entre(...lejos) * escala;
      const color = unoDe(colores);
      const tamano: Tripla = [entre(...largo) * escala, entre(...alto) * escala, entre(...ancho) * escala];
      const centro: Tripla = [0, tamano[1] / 2 - BAJO_EL_ENTORNO * escala, 0];
      poner(
        [
          { forma: "ladera", centro, tamano, color },
          { forma: "cumbre", centro, tamano, color: nevadas ? PALETA_3D.cal : color },
        ],
        distancia * Math.cos(vuelta),
        distancia * Math.sin(vuelta),
        90 - (vuelta * 180) / Math.PI,
      );
    }
  }

  return { partes, luces, centro, tamano, escala };
}
