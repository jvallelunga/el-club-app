/**
 * Las piezas 3D con las que se arma cada instalación, cada elemento de
 * referencia (#46) y cada camino o valla (#47), sin three.js para poder
 * probarlas. La estética (#239) está en docs/design-system.md: volúmenes
 * limpios y mate para lo construido, y facetado solo para árboles y piedras.
 *
 * Coordenadas propias de cada elemento, en metros: x a lo largo, y hacia
 * arriba, z a lo ancho (el frente mira a z positivo), con el centro de la
 * huella en el origen. El visor después lo ubica y lo gira.
 */

import { ubicarPuntos, type Punto } from "./predio";
import { tipoInstalacion, type ClaveTipoInstalacion } from "./tipos-instalacion";
import type { ClaveTipoLinea, ClaveTipoReferencia } from "./tipos-referencia";

export type Tripla = [number, number, number];

export type FormaPieza =
  | "caja"
  /** Pirámide de cuatro caras apoyada en su base. */
  | "piramide"
  /** Techo a dos aguas: la cumbrera va a lo largo (x). */
  | "dos-aguas"
  /** Sube hacia atrás: el borde bajo está en el frente (z positivo). */
  | "rampa"
  | "cilindro"
  /** Copa de árbol: un poliedro irregular. */
  | "copa"
  /** Piedra: un poliedro irregular, más anguloso que la copa. */
  | "roca"
  /** Una montaña, de la base a donde empieza la nieve, y su punta. Con las mismas medidas, encajan. */
  | "ladera"
  | "cumbre"
  /** Medio óvalo hueco, parado en el piso, con `grosor`. */
  | "arco"
  /** Línea circular acostada, con `grosor`. */
  | "anillo"
  /** La mitad de un anillo: la panza mira a x positivo. */
  | "medio-anillo";

export type Pieza = {
  /** Cada forma llena su caja de tamaño. */
  forma: FormaPieza;
  centro: Tripla;
  /** [largo (x), alto (y), ancho (z)]. */
  tamano: Tripla;
  /** Un hex, o COLOR_CLUB / COLOR_CLUB_2, que el visor cambia por los del club. */
  color: string;
  /**
   * Giro sobre su centro alrededor del eje vertical, en radianes, en sentido
   * antihorario visto desde arriba (como three.js). Sin giro, el largo va en x.
   */
  giro?: number;
  /** Ancho de la banda de un arco o un anillo, en metros. */
  grosor?: number;
  /** Lados de un cilindro facetado; sin esto, es redondo. */
  lados?: number;
  /** Texto sobre la cara del frente: en un arco sigue la curva. */
  texto?: string;
};

/** Los colores del club que se está mirando: el visor los resuelve. */
export const COLOR_CLUB = "club";
export const COLOR_CLUB_2 = "club-2";

/** La paleta sobria del predio 3D (docs/design-system.md). */
export const PALETA_3D = {
  cal: "#f4f2ec",
  piedraClara: "#d9d5cb",
  piedra: "#b9b6ae",
  pizarra: "#7d7b75",
  carbon: "#2b2b2b",
  terracota: "#b5654a",
  madera: "#a58a68",
  vidrio: "#71818a",
  agua: "#9ccad6",
  cesped: "#8bb174",
  cespedOscuro: "#7da368",
  sintetico: "#7698b0",
  camino: "#d8cfc0",
  tronco: "#7a5a3c",
  /** El vidrio de una luminaria: de noche se prende, como las ventanas (vidrio). */
  luz: "#f6efd9",
  hojas: ["#3f7a3a", "#55934a", "#2f6330"],
} as const;

export const COLOR_AGUA = PALETA_3D.agua;

const caja = (centro: Tripla, tamano: Tripla, color: string): Pieza => ({
  forma: "caja",
  centro,
  tamano,
  color,
});

/** Una caja apoyada en el piso, centrada en (x, z). */
const apoyadaEnElPiso = (x: number, z: number, tamano: Tripla, color: string) =>
  caja([x, tamano[1] / 2, z], tamano, color);

/** `cantidad` posiciones parejas entre dos extremos, los dos incluidos. */
function repartidos(desde: number, hasta: number, cantidad: number): number[] {
  if (cantidad <= 1) return [(desde + hasta) / 2];
  return Array.from({ length: cantidad }, (_, i) => desde + ((hasta - desde) * i) / (cantidad - 1));
}

// ---------------------------------------------------------------------------
// Edificios. El techo o la losa ocupan la huella entera; los muros van
// retirados, así el alero queda adentro de lo que marca el editor.
// ---------------------------------------------------------------------------

const ALTO_ZOCALO = 0.15;
const ALTO_LOSA = 0.25;
/** Cuánto sobresale una abertura de su muro. */
const RELIEVE = 0.08;

type Edificio = { largo: number; ancho: number; alto: number };

/** Lo que se retiran los muros del borde del techo. */
const retiroDe = ({ largo, ancho }: Edificio) => Math.min(0.6, largo * 0.06, ancho * 0.06);

const zocalo = ({ largo, ancho }: Edificio) =>
  apoyadaEnElPiso(0, 0, [largo, ALTO_ZOCALO, ancho], PALETA_3D.piedraClara);

/** Losa plana sobre los muros, del tamaño de la huella. */
const losa = ({ largo, ancho, alto }: Edificio, color: string) =>
  caja([0, alto + ALTO_LOSA / 2, 0], [largo, ALTO_LOSA, ancho], color);

function techo(forma: "dos-aguas" | "piramide", { largo, ancho, alto }: Edificio, color: string): Pieza[] {
  const altoTecho = Math.min(3, ancho * 0.24);
  return [
    losa({ largo, ancho, alto }, PALETA_3D.cal),
    { forma, centro: [0, alto + ALTO_LOSA + altoTecho / 2, 0], tamano: [largo, altoTecho, ancho], color },
  ];
}

/** Aberturas parejas sobre una cara que mira al frente o al fondo. */
function aberturas(params: {
  /** Dónde está la cara del muro. */
  z: number;
  /** Ancho de la cara que se puede usar. */
  ancho: number;
  cada: number;
  /** Qué parte del módulo ocupa cada abertura. */
  lleno: number;
  desde: number;
  hasta: number;
  /** La del medio es la puerta: llega al piso y va con el color del club. */
  conPuerta?: boolean;
}): Pieza[] {
  const { z, ancho, cada, lleno, desde, hasta, conPuerta } = params;
  let cantidad = Math.max(1, Math.round(ancho / cada));
  if (conPuerta && cantidad % 2 === 0) cantidad += 1;
  const modulo = ancho / cantidad;
  return repartidos(-ancho / 2 + modulo / 2, ancho / 2 - modulo / 2, cantidad).map((x, i) => {
    const puerta = conPuerta === true && i === (cantidad - 1) / 2;
    const abajo = puerta ? ALTO_ZOCALO : desde;
    return caja(
      [x, (abajo + hasta) / 2, z],
      [modulo * lleno, hasta - abajo, RELIEVE],
      puerta ? COLOR_CLUB : PALETA_3D.vidrio,
    );
  });
}

/** El house: galería con columnas al frente y techo a dos aguas. */
function house(e: Edificio): Pieza[] {
  const { largo, ancho, alto } = e;
  const retiro = retiroDe(e);
  const galeria = Math.min(3, ancho * 0.22);
  const frente = ancho / 2 - galeria;
  const fondo = -ancho / 2 + retiro;
  const lado = Math.min(0.25, retiro);
  const altoTecho = Math.min(3, ancho * 0.24);
  const tramos = Math.max(2, Math.round(largo / 4));
  return [
    zocalo(e),
    apoyadaEnElPiso(0, (frente + fondo) / 2, [largo - 2 * retiro, alto, frente - fondo], PALETA_3D.cal),
    ...repartidos(-largo / 2 + retiro, largo / 2 - retiro, tramos + 1).map((x) =>
      apoyadaEnElPiso(x, ancho / 2 - retiro, [lado, alto, lado], PALETA_3D.cal),
    ),
    ...aberturas({
      z: frente, ancho: largo - 4 * retiro, cada: 4, lleno: 0.6, desde: alto * 0.1, hasta: alto * 0.72, conPuerta: true,
    }),
    ...aberturas({ z: fondo, ancho: largo - 4 * retiro, cada: 5, lleno: 0.4, desde: alto * 0.3, hasta: alto * 0.7 }),
    ...techo("dos-aguas", e, PALETA_3D.terracota),
    caja(
      [-largo * 0.28, alto + ALTO_LOSA + altoTecho * 0.55, -ancho * 0.14],
      [Math.min(1.2, largo * 0.06), altoTecho * 1.1, Math.min(1, ancho * 0.07)],
      PALETA_3D.cal,
    ),
  ];
}

/** El vestuario: bajo, con losa plana, ventilación corrida arriba y dos puertas. */
function vestuario(e: Edificio): Pieza[] {
  const { largo, ancho, alto } = e;
  const retiro = retiroDe(e);
  const z = ancho / 2 - retiro;
  const altoPuerta = Math.min(2.2, alto * 0.65);
  return [
    zocalo(e),
    apoyadaEnElPiso(0, 0, [largo - 2 * retiro, alto, ancho - 2 * retiro], PALETA_3D.cal),
    ...[z, -z].map((cara) =>
      caja([0, alto * 0.84, cara], [(largo - 2 * retiro) * 0.86, alto * 0.13, RELIEVE], PALETA_3D.vidrio),
    ),
    ...[-largo / 4, largo / 4].map((x) =>
      caja([x, (ALTO_ZOCALO + altoPuerta) / 2, z], [Math.min(1.4, largo * 0.12), altoPuerta - ALTO_ZOCALO, RELIEVE], COLOR_CLUB),
    ),
    losa(e, PALETA_3D.pizarra),
  ];
}

/** El gym: un volumen con el frente vidriado y una banda del color del club. */
function gym(e: Edificio): Pieza[] {
  const { largo, ancho, alto } = e;
  const retiro = retiroDe(e);
  const z = ancho / 2 - retiro;
  const util = largo - 4 * retiro;
  return [
    zocalo(e),
    apoyadaEnElPiso(0, 0, [largo - 2 * retiro, alto, ancho - 2 * retiro], PALETA_3D.piedraClara),
    ...aberturas({ z, ancho: util, cada: 2.5, lleno: 0.92, desde: alto * 0.08, hasta: alto * 0.7 }),
    caja([0, alto * 0.8, z], [util, alto * 0.06, RELIEVE], COLOR_CLUB),
    ...aberturas({ z: -z, ancho: util, cada: 4, lleno: 0.7, desde: alto * 0.6, hasta: alto * 0.8 }),
    losa(e, PALETA_3D.cal),
    caja([0, alto + ALTO_LOSA * 1.5, 0], [largo * 0.7, ALTO_LOSA, ancho * 0.5], PALETA_3D.piedra),
  ];
}

/** El quincho: abierto, con columnas de madera, la parrilla al fondo y su chimenea. */
function quincho(e: Edificio): Pieza[] {
  const { largo, ancho, alto } = e;
  const retiro = retiroDe(e);
  const [x, z] = [largo / 2 - retiro, ancho / 2 - retiro];
  const lado = Math.min(0.3, retiro);
  const fondoParrilla = Math.min(1.2, ancho * 0.15);
  const altoTecho = Math.min(3, ancho * 0.24);
  const chimenea = alto + ALTO_LOSA + altoTecho * 1.05;
  return [
    zocalo(e),
    ...repartidos(-x, x, Math.max(2, Math.round(largo / 4) + 1)).flatMap((cx) =>
      [z, -z].map((cz) => apoyadaEnElPiso(cx, cz, [lado, alto, lado], PALETA_3D.madera)),
    ),
    apoyadaEnElPiso(0, -z + RELIEVE, [largo - 2 * retiro, alto, 2 * RELIEVE], PALETA_3D.cal),
    apoyadaEnElPiso(0, -z + fondoParrilla / 2, [largo * 0.32, Math.min(1.1, alto * 0.35), fondoParrilla], PALETA_3D.terracota),
    apoyadaEnElPiso(0, -z + fondoParrilla / 2, [largo * 0.1, chimenea, fondoParrilla * 0.8], PALETA_3D.terracota),
    apoyadaEnElPiso(0, ancho * 0.12, [largo * 0.55, Math.min(0.8, alto * 0.25), ancho * 0.12], PALETA_3D.madera),
    ...techo("piramide", e, PALETA_3D.pizarra),
  ];
}

/** El salón: ventanales altos en las dos caras y techo a cuatro aguas. */
function salon(e: Edificio): Pieza[] {
  const { largo, ancho, alto } = e;
  const retiro = retiroDe(e);
  const z = ancho / 2 - retiro;
  const vanos = { ancho: largo - 4 * retiro, cada: 2.8, lleno: 0.5, desde: alto * 0.12, hasta: alto * 0.8 };
  return [
    zocalo(e),
    apoyadaEnElPiso(0, 0, [largo - 2 * retiro, alto, ancho - 2 * retiro], PALETA_3D.cal),
    ...aberturas({ ...vanos, z, conPuerta: true }),
    ...aberturas({ ...vanos, z: -z }),
    ...techo("piramide", e, PALETA_3D.pizarra),
  ];
}

function edificio(clave: ClaveTipoInstalacion, medidas: Record<string, number>): Pieza[] {
  const e = { largo: medidas.largo, ancho: medidas.ancho, alto: medidas.alto };
  switch (clave) {
    case "house":
      return house(e);
    case "gym":
      return gym(e);
    case "quincho":
      return quincho(e);
    case "salon":
      return salon(e);
    default:
      return vestuario(e);
  }
}

// ---------------------------------------------------------------------------
// Canchas.
// ---------------------------------------------------------------------------

const ANCHO_LINEA = 0.2;
const ALTO_PISO_CANCHA = 0.1;
const ALTO_PINTURA = 0.02;
const Y_PINTURA = ALTO_PISO_CANCHA + ALTO_PINTURA / 2;
/** Cada cuánto cambia el tono del corte de pasto, más o menos. */
const FRANJA_DE_CORTE = 8;

/** Línea pintada a lo ancho de la cancha, en x. */
const lineaAncho = (x: number, ancho: number, z = 0) =>
  caja([x, Y_PINTURA, z], [ANCHO_LINEA, ALTO_PINTURA, ancho], PALETA_3D.cal);
/** Línea pintada a lo largo de la cancha, en z. */
const lineaLargo = (z: number, largo: number, x = 0) =>
  caja([x, Y_PINTURA, z], [largo, ALTO_PINTURA, ANCHO_LINEA], PALETA_3D.cal);

/** El contorno de largo × ancho, centrado, con las líneas por dentro. */
function contorno(largo: number, ancho: number): Pieza[] {
  const borde = ANCHO_LINEA / 2;
  return [
    lineaAncho(-largo / 2 + borde, ancho),
    lineaAncho(largo / 2 - borde, ancho),
    lineaLargo(-ancho / 2 + borde, largo),
    lineaLargo(ancho / 2 - borde, largo),
  ];
}

/** Las tres líneas de un área que nace en la línea de fondo, en las dos puntas. */
function areas(mitad: number, fondo: number, ancho: number): Pieza[] {
  return [-1, 1].flatMap((lado) => [
    lineaAncho(lado * (mitad - fondo), ancho),
    ...[-1, 1].map((z) => lineaLargo((z * ancho) / 2, fondo, lado * (mitad - fondo / 2))),
  ]);
}

/** Dos medias circunferencias que nacen en las líneas de fondo. */
const semicirculos = (mitad: number, radio: number): Pieza[] =>
  [-1, 1].map((lado) => ({
    forma: "medio-anillo",
    centro: [lado * (mitad - radio / 2), Y_PINTURA, 0],
    tamano: [radio, ALTO_PINTURA, 2 * radio],
    color: PALETA_3D.cal,
    grosor: ANCHO_LINEA,
    giro: lado === 1 ? Math.PI : 0,
  }));

/** Un arco (o una hache, con travesaño bajo y palos altos) en la línea x. */
function arcoDeJuego(x: number, separacion: number, altoPalos: number, altoTravesano: number): Pieza[] {
  const grueso = 0.16;
  return [
    ...[-separacion / 2, separacion / 2].map((z): Pieza => ({
      forma: "cilindro",
      centro: [x, altoPalos / 2, z],
      tamano: [grueso, altoPalos, grueso],
      color: PALETA_3D.cal,
    })),
    caja([x, altoTravesano - grueso / 2, 0], [grueso, grueso, separacion], PALETA_3D.cal),
  ];
}

/** El piso de césped, en franjas de dos tonos que van de lado a lado. */
function cesped(largo: number, ancho: number): Pieza[] {
  const franjas = Math.max(1, Math.round(largo / FRANJA_DE_CORTE));
  const paso = largo / franjas;
  return Array.from({ length: franjas }, (_, i) =>
    apoyadaEnElPiso(
      -largo / 2 + paso * (i + 0.5),
      0,
      [paso, ALTO_PISO_CANCHA, ancho],
      i % 2 === 0 ? PALETA_3D.cesped : PALETA_3D.cespedOscuro,
    ),
  );
}

const pisoLiso = (largo: number, ancho: number, color: string) =>
  apoyadaEnElPiso(0, 0, [largo, ALTO_PISO_CANCHA, ancho], color);

function canchaDeRugby({ largo, ancho, ingoal }: Record<string, number>): Pieza[] {
  const mitad = largo / 2;
  const total = largo + 2 * ingoal;
  const lineas = [0, mitad, ...(mitad > 32 ? [mitad - 22] : [])];
  // La de 10 metros es cortada.
  const trazos = mitad > 32 ? Math.max(3, Math.round(ancho / 7)) : 0;
  const trazo = ancho / trazos;
  return [
    ...cesped(total, ancho),
    ...contorno(total, ancho),
    ...[...new Set(lineas.flatMap((x) => [x, 0 - x]))].map((x) => lineaAncho(x, ancho)),
    ...[-10, 10].flatMap((x) =>
      Array.from({ length: trazos }, (_, i) => lineaAncho(x, trazo * 0.5, -ancho / 2 + trazo * (i + 0.5))),
    ),
    // Haches en las líneas de try: palos de 11 m a 5,6 m, travesaño a 3 m, con
    // su protector abajo.
    ...[-mitad, mitad].flatMap((x) => [
      ...arcoDeJuego(x, 5.6, 11, 3),
      ...[-2.8, 2.8].map((z) => apoyadaEnElPiso(x, z, [0.5, 1.8, 0.5], COLOR_CLUB)),
    ]),
  ];
}

function canchaDeFutbol({ largo, ancho }: Record<string, number>): Pieza[] {
  const mitad = largo / 2;
  const reglamentaria = largo >= 60 && ancho >= 45;
  return [
    ...cesped(largo, ancho),
    ...contorno(largo, ancho),
    lineaAncho(0, ancho),
    ...(reglamentaria
      ? [
          ...areas(mitad, 16.5, 40.32),
          ...areas(mitad, 5.5, 18.32),
          {
            forma: "anillo",
            centro: [0, Y_PINTURA, 0],
            tamano: [18.3, ALTO_PINTURA, 18.3],
            color: PALETA_3D.cal,
            grosor: ANCHO_LINEA,
          } satisfies Pieza,
        ]
      : []),
    ...[-1, 1].flatMap((lado) => arcoDeJuego(lado * (mitad - 0.1), Math.min(7.32, ancho * 0.3), 2.44, 2.44)),
  ];
}

function canchaDeHockey({ largo, ancho }: Record<string, number>): Pieza[] {
  const mitad = largo / 2;
  const reglamentaria = largo >= 60 && ancho >= 35;
  return [
    pisoLiso(largo, ancho, PALETA_3D.sintetico),
    ...contorno(largo, ancho),
    lineaAncho(0, ancho),
    ...(reglamentaria
      ? [...[-1, 1].map((lado) => lineaAncho(lado * (mitad - 22.9), ancho)), ...semicirculos(mitad, 14.63)]
      : []),
    ...[-1, 1].flatMap((lado) => arcoDeJuego(lado * (mitad - 0.1), Math.min(3.66, ancho * 0.3), 2.14, 2.14)),
  ];
}

/** Las medidas incluyen el espacio alrededor: la cancha de juego va al centro. */
function canchaDeTenis({ largo, ancho }: Record<string, number>): Pieza[] {
  const juego = Math.min(23.77, largo);
  const dobles = Math.min(10.97, ancho);
  const single = dobles * 0.75;
  const saque = juego * 0.269;
  const red = Math.min(12.8, ancho);
  return [
    pisoLiso(largo, ancho, PALETA_3D.terracota),
    ...contorno(juego, dobles),
    ...[-1, 1].map((lado) => lineaLargo((lado * single) / 2, juego)),
    ...[-1, 1].map((lado) => lineaAncho(lado * saque, single)),
    lineaLargo(0, 2 * saque),
    apoyadaEnElPiso(0, 0, [0.05, 0.98, red], PALETA_3D.carbon),
    caja([0, 1.02, 0], [0.09, 0.09, red], PALETA_3D.cal),
  ];
}

function cancha(clave: ClaveTipoInstalacion, medidas: Record<string, number>): Pieza[] {
  switch (clave) {
    case "cancha_rugby":
      return canchaDeRugby(medidas);
    case "cancha_futbol":
      return canchaDeFutbol(medidas);
    case "cancha_hockey":
      return canchaDeHockey(medidas);
    case "cancha_tenis":
      return canchaDeTenis(medidas);
    default:
      return [...cesped(medidas.largo, medidas.ancho), ...contorno(medidas.largo, medidas.ancho)];
  }
}

// ---------------------------------------------------------------------------
// Pileta y bloque.
// ---------------------------------------------------------------------------

/** Las medidas son las de afuera: el borde va adentro y el agua, dentro del borde. */
function pileta({ largo, ancho }: Record<string, number>): Pieza[] {
  const borde = Math.min(1, largo / 6, ancho / 6);
  const alto = 0.35;
  const [largoAgua, anchoAgua] = [largo - 2 * borde, ancho - 2 * borde];
  const andariveles = Math.max(0, Math.floor(anchoAgua / 2.5) - 1);
  const paso = anchoAgua / (andariveles + 1);
  return [
    ...[-1, 1].map((lado) =>
      apoyadaEnElPiso(0, lado * (ancho / 2 - borde / 2), [largo, alto, borde], PALETA_3D.cal),
    ),
    ...[-1, 1].map((lado) =>
      apoyadaEnElPiso(lado * (largo / 2 - borde / 2), 0, [borde, alto, anchoAgua], PALETA_3D.cal),
    ),
    apoyadaEnElPiso(0, 0, [largoAgua, alto - 0.12, anchoAgua], COLOR_AGUA),
    ...Array.from({ length: andariveles }, (_, i) =>
      caja([0, alto - 0.1, -anchoAgua / 2 + paso * (i + 1)], [largoAgua, 0.05, 0.08], PALETA_3D.cal),
    ),
    // Los cubos de salida, uno por andarivel.
    ...(andariveles > 0
      ? Array.from({ length: andariveles + 1 }, (_, i) =>
          caja(
            [-largo / 2 + borde / 2, alto + 0.2, -anchoAgua / 2 + paso * (i + 0.5)],
            [borde * 0.6, 0.4, borde * 0.6],
            COLOR_CLUB,
          ),
        )
      : []),
  ];
}

/**
 * Las piezas con las que se dibuja una instalación: la forma de su tipo con
 * sus medidas. Todo queda dentro de la huella que se ve en el editor.
 */
export function piezasDeInstalacion(
  clave: ClaveTipoInstalacion,
  medidas: Record<string, number>,
): Pieza[] {
  const forma = tipoInstalacion(clave).forma;
  switch (forma) {
    case "edificio":
      return edificio(clave, medidas);
    case "cancha":
      return cancha(clave, medidas);
    case "pileta":
      return pileta(medidas);
    case "bloque":
      return [apoyadaEnElPiso(0, 0, [medidas.largo, medidas.alto, medidas.ancho], PALETA_3D.piedraClara)];
    default: {
      const sinPiezas: never = forma;
      throw new Error(`Forma de instalación sin piezas 3D: ${String(sinPiezas)}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Elementos de referencia (#46).
// ---------------------------------------------------------------------------

/** Alto de cada escalón de las gradas, más o menos, en metros. */
const ALTO_ESCALON = 0.45;
/** Lo que separa los escalones del techo de la tribuna, en metros. */
const ALTO_BAJO_TECHO = 2.5;
/** Cada cuánto va un poste del techo de la tribuna, como mucho. */
const SEPARACION_POSTES = 10;

/** Cuántos escalones tienen unas gradas de ese alto: uno cada ~45 cm. */
export function escalonesDeGradas(alto: number): number {
  return Math.max(1, Math.round(alto / ALTO_ESCALON));
}

/** Un tronco facetado y una copa de tres cuerpos, cada uno con su verde. */
export function piezasDeArbol({ alto, largo, ancho }: Record<string, number>): Pieza[] {
  const menor = Math.min(largo, ancho);
  const altoCopa = Math.min(menor * 0.9, alto * 0.72);
  const tronco = Math.min(0.9, menor * 0.14, Math.max(0.15, alto * 0.05));
  const altoTronco = alto - altoCopa * 0.6;
  const medio = alto - altoCopa / 2;
  const [verde, claro, oscuro] = PALETA_3D.hojas;
  /** Corrimiento y tamaño de cada cuerpo, en partes de la copa entera. */
  const cuerpo = ([dx, dy, dz]: Tripla, parte: number, color: string, giro: number): Pieza => ({
    forma: "copa",
    centro: [dx * largo, medio + dy * altoCopa, dz * ancho],
    tamano: [largo * parte, altoCopa * parte, ancho * parte],
    color,
    giro,
  });
  return [
    {
      forma: "cilindro",
      centro: [0, altoTronco / 2, 0],
      tamano: [tronco, altoTronco, tronco],
      color: PALETA_3D.tronco,
      lados: 6,
    },
    cuerpo([0, 0, 0], 1, verde, 0),
    cuerpo([0.17, 0.16, 0.1], 0.64, claro, Math.PI / 2),
    cuerpo([-0.19, -0.12, 0.14], 0.6, oscuro, Math.PI),
  ];
}

/** Un pie y una pileta arriba, con agua. */
function bebedero({ largo, ancho, alto }: Record<string, number>): Pieza[] {
  const altoPileta = Math.min(0.15, alto / 3);
  const altoPie = alto - altoPileta;
  return [
    apoyadaEnElPiso(0, 0, [largo * 0.55, altoPie, ancho * 0.6], PALETA_3D.cal),
    caja([0, altoPie * 0.85, 0], [largo * 0.57, altoPie * 0.1, ancho * 0.63], COLOR_CLUB),
    caja([0, alto - altoPileta / 2 - 0.01, 0], [largo, altoPileta, ancho], PALETA_3D.piedra),
    caja([0, alto - 0.005, 0], [largo * 0.8, 0.01, ancho * 0.7], COLOR_AGUA),
  ];
}

/**
 * Escalones a lo largo, que suben hacia atrás: el frente (el más bajo) da a
 * z positivo, que con 0° es el sur.
 */
function gradas({ largo, ancho, alto }: Record<string, number>): Pieza[] {
  const escalones = escalonesDeGradas(alto);
  const fondo = ancho / escalones;
  return Array.from({ length: escalones }, (_, i) =>
    apoyadaEnElPiso(
      0,
      ancho / 2 - fondo * (i + 0.5),
      [largo, (alto * (i + 1)) / escalones, fondo],
      i % 2 === 0 ? PALETA_3D.piedraClara : PALETA_3D.cal,
    ),
  );
}

/** Las gradas con respaldo y un techo liviano, con el borde del color del club. */
function tribuna(medidas: Record<string, number>): Pieza[] {
  const { largo, ancho, alto } = medidas;
  const altoTecho = alto + ALTO_BAJO_TECHO;
  const tramos = Math.max(1, Math.ceil(largo / SEPARACION_POSTES));
  const postes = Array.from({ length: tramos + 1 }, (_, i) =>
    apoyadaEnElPiso(-largo / 2 + 0.1 + ((largo - 0.2) * i) / tramos, -ancho / 2 + 0.1, [0.2, altoTecho, 0.2], PALETA_3D.pizarra),
  );
  const cenefa = Math.min(0.15, ancho / 10);
  return [
    ...gradas(medidas),
    ...postes,
    caja([0, alto + 0.6, -ancho / 2 + 0.1], [largo, 1.2, 0.08], PALETA_3D.cal),
    caja([0, altoTecho + 0.1, -cenefa / 2], [largo, 0.2, ancho - cenefa], PALETA_3D.cal),
    caja([0, altoTecho + 0.05, ancho / 2 - cenefa / 2], [largo, 0.3, cenefa], COLOR_CLUB),
  ];
}

/** Un mástil con dos filas de reflectores arriba, que apuntan al frente. */
function torreDeLuces({ largo, ancho, alto }: Record<string, number>): Pieza[] {
  const mastil = Math.min(0.45, ancho * 0.5, largo * 0.3);
  const altoFila = Math.min(0.9, alto * 0.08);
  const columnas = Math.max(2, Math.round(largo / 0.8));
  const modulo = largo / columnas;
  const filas = [alto - altoFila * 0.4, alto - altoFila * 1.5];
  const fondo = Math.min(0.35, ancho * 0.4);
  return [
    apoyadaEnElPiso(0, 0, [Math.min(largo, ancho), Math.min(0.5, alto * 0.05), ancho], PALETA_3D.piedraClara),
    {
      forma: "cilindro",
      centro: [0, (alto - altoFila / 2) / 2, 0],
      tamano: [mastil, alto - altoFila / 2, mastil],
      color: PALETA_3D.piedra,
    },
    ...filas.flatMap((y) => [
      caja([0, y, 0], [largo, altoFila * 0.2, mastil * 0.6], PALETA_3D.pizarra),
      ...repartidos(-largo / 2 + modulo / 2, largo / 2 - modulo / 2, columnas).flatMap((x) => [
        caja([x, y, mastil / 2], [modulo * 0.8, altoFila * 0.8, fondo], PALETA_3D.pizarra),
        caja([x, y, mastil / 2 + fondo / 2], [modulo * 0.66, altoFila * 0.64, 0.04], PALETA_3D.luz),
      ]),
    ]),
  ];
}

/** Un poste fino con el farol arriba, bajo una tapa. */
function farol({ diametro, alto }: Record<string, number>): Pieza[] {
  const poste = Math.min(0.16, diametro * 0.3);
  const altoLuz = Math.min(0.5, alto * 0.15);
  const altoTapa = Math.min(0.1, alto * 0.04);
  const redondo = (y: number, altoParte: number, d: number, color: string): Pieza => ({
    forma: "cilindro",
    centro: [0, y, 0],
    tamano: [d, altoParte, d],
    color,
  });
  const altoPoste = alto - altoLuz - altoTapa;
  return [
    redondo(altoPoste / 2, altoPoste, poste, PALETA_3D.carbon),
    redondo(altoPoste + altoLuz / 2, altoLuz, diametro * 0.62, PALETA_3D.luz),
    redondo(alto - altoTapa / 2, altoTapa, diametro, PALETA_3D.carbon),
  ];
}

/** La luz de una luminaria, en metros. */
export type Luz = {
  tipo: "reflector" | "farol";
  /** Dónde está el foco. */
  posicion: Punto;
  alto: number;
  /** El centro y el radio de lo que ilumina en el piso. */
  centro: Punto;
  alcance: number;
};

/** La luz que da de noche un elemento de referencia ubicado, o null si no es una luminaria. */
export function luzDeReferencia(referencia: {
  tipo: ClaveTipoReferencia;
  posicion: Punto;
  rotacion: number;
  medidas: Record<string, number>;
}): Luz | null {
  const { tipo, posicion, rotacion, medidas } = referencia;
  const { alto } = medidas;
  if (tipo === "farol") {
    return { tipo: "farol", posicion, alto: alto * 0.9, centro: posicion, alcance: alto * 2.6 };
  }
  if (tipo !== "torre_luces") return null;
  // Con 0°, el frente mira al sur. Cuanto más alta, más lejos llega.
  const [centro] = ubicarPuntos(posicion, rotacion, [[0, -alto * 1.5]]);
  return { tipo: "reflector", posicion, alto: alto * 0.95, centro, alcance: alto * 2.4 };
}

/**
 * Las piezas con las que se dibuja un elemento de referencia, con sus
 * medidas. Todo queda dentro de la huella que se ve en el editor.
 */
export function piezasDeReferencia(
  tipo: ClaveTipoReferencia,
  medidas: Record<string, number>,
): Pieza[] {
  switch (tipo) {
    case "arbol":
      return piezasDeArbol({ alto: medidas.alto, largo: medidas.copa, ancho: medidas.copa });
    case "piedra":
      return [
        {
          forma: "roca",
          centro: [0, medidas.alto / 2, 0],
          tamano: [medidas.diametro, medidas.alto, medidas.diametro],
          color: PALETA_3D.piedra,
        },
      ];
    case "bebedero":
      return bebedero(medidas);
    case "gradas":
      return gradas(medidas);
    case "tribuna":
      return tribuna(medidas);
    case "torre_luces":
      return torreDeLuces(medidas);
    case "farol":
      return farol(medidas);
    default: {
      const sinPiezas: never = tipo;
      throw new Error(`Elemento de referencia sin piezas 3D: ${String(sinPiezas)}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Piezas 3D de caminos y vallas (#47). No tienen posición ni rotación: sus
// piezas van directo en coordenadas de la escena (x al este, y hacia arriba,
// z al sur), en metros desde el origen, y cada tramo lleva su giro.
// ---------------------------------------------------------------------------

/** El camino apenas sobresale del pasto, debajo del piso de una cancha. */
const ALTO_CAMINO = 0.05;
/** Cada cuánto va un poste de la valla, como mucho. */
const SEPARACION_POSTES_VALLA = 2.5;
const LADO_POSTE = 0.1;
const ALTO_TRAVESANO = 0.06;

type Tramo = {
  desde: Punto;
  hasta: Punto;
  largo: number;
  /** Su centro, en la escena. */
  medio: Tripla;
  giro: number;
};

/** [este, norte] → (x, y, z) de la escena: el norte va hacia −z. */
const enEscena = ([este, norte]: Punto, y: number): Tripla => [este, y, 0 - norte];

/** Los tramos entre puntos seguidos, sin los que no tienen largo. */
function tramosDe(puntos: readonly Punto[], y: number): Tramo[] {
  const tramos: Tramo[] = [];
  for (let i = 1; i < puntos.length; i++) {
    const [desde, hasta] = [puntos[i - 1], puntos[i]];
    const [de, dn] = [hasta[0] - desde[0], hasta[1] - desde[1]];
    const largo = Math.hypot(de, dn);
    if (largo === 0) continue;
    const medio: Punto = [(desde[0] + hasta[0]) / 2, (desde[1] + hasta[1]) / 2];
    // Visto desde arriba, el norte (−z) queda a 90° antihorario del este (x).
    tramos.push({ desde, hasta, largo, medio: enEscena(medio, y), giro: Math.atan2(dn, de) });
  }
  return tramos;
}

/** Una franja por tramo y un disco en cada vuelta, para que no queden huecos. */
function camino(puntos: readonly Punto[], { ancho }: Record<string, number>): Pieza[] {
  const tramos = tramosDe(puntos, ALTO_CAMINO / 2);
  const franjas = tramos.map(
    ({ largo, medio, giro }): Pieza => ({
      forma: "caja",
      centro: medio,
      tamano: [largo, ALTO_CAMINO, ancho],
      color: PALETA_3D.camino,
      giro,
    }),
  );
  const vueltas = tramos.slice(1).map(
    ({ desde }): Pieza => ({
      forma: "cilindro",
      centro: enEscena(desde, ALTO_CAMINO / 2),
      tamano: [ancho, ALTO_CAMINO, ancho],
      color: PALETA_3D.camino,
    }),
  );
  return [...franjas, ...vueltas];
}

/** Postes en cada punto y como mucho cada 2,5 m, con dos travesaños por tramo. */
function valla(puntos: readonly Punto[], { alto }: Record<string, number>): Pieza[] {
  return tramosDe(puntos, alto).flatMap(({ desde, hasta, largo, medio, giro }, i) => {
    const partes = Math.ceil(largo / SEPARACION_POSTES_VALLA);
    // El primer poste de cada tramo, salvo el del primero, ya está puesto.
    const postes = Array.from({ length: partes + (i === 0 ? 1 : 0) }, (_, k): Pieza => {
      const t = (k + (i === 0 ? 0 : 1)) / partes;
      const punto: Punto = [desde[0] + (hasta[0] - desde[0]) * t, desde[1] + (hasta[1] - desde[1]) * t];
      return caja(enEscena(punto, alto / 2), [LADO_POSTE, alto, LADO_POSTE], PALETA_3D.cal);
    });
    const travesano = (y: number): Pieza => ({
      forma: "caja",
      centro: [medio[0], y, medio[2]],
      tamano: [largo, ALTO_TRAVESANO, LADO_POSTE / 2],
      color: PALETA_3D.cal,
      giro,
    });
    return [...postes, travesano(alto - ALTO_TRAVESANO / 2), travesano(alto / 2)];
  });
}

/**
 * Las piezas con las que se dibuja un camino o una valla, siguiendo sus
 * puntos (en metros desde el origen).
 */
export function piezasDeLinea(
  tipo: ClaveTipoLinea,
  puntos: readonly Punto[],
  medidas: Record<string, number>,
): Pieza[] {
  switch (tipo) {
    case "camino":
      return camino(puntos, medidas);
    case "valla":
      return valla(puntos, medidas);
    default: {
      const sinPiezas: never = tipo;
      throw new Error(`Camino o valla sin piezas 3D: ${String(sinPiezas)}`);
    }
  }
}
