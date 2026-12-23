/**
 * Elementos personalizados (#240): lo propio de un club que no está entre los
 * elementos de referencia, como un arco de entrada. El Super Admin los arma
 * con piezas simples y los ubica en los predios del club.
 *
 * Coordenadas de cada pieza, en metros: x hacia la derecha, y hacia arriba
 * (desde su base) y z hacia el frente, desde el centro del elemento. Al
 * ubicarlo en un predio con 0° de rotación, el frente mira al sur.
 */

import { largoDeTexto, textoEnUnaLinea } from "./leyenda";
import { COLOR_CLUB, COLOR_CLUB_2, PALETA_3D, piezasDeArbol, type Pieza } from "./piezas-3d";
import { NOMBRE_MAXIMO, ubicarPuntos, type PersonalizadoUbicado, type Punto } from "./predio";

type DefinicionDePieza = {
  clave: string;
  nombre: string;
  porDefecto: { ancho: number; alto: number; profundidad: number };
};

export const TIPOS_PIEZA = [
  { clave: "caja", nombre: "Muro", porDefecto: { ancho: 2, alto: 1.5, profundidad: 0.4 } },
  { clave: "arco", nombre: "Arco", porDefecto: { ancho: 6, alto: 3.5, profundidad: 0.6 } },
  { clave: "cilindro", nombre: "Columna", porDefecto: { ancho: 0.5, alto: 3, profundidad: 0.5 } },
  { clave: "techo", nombre: "Techo", porDefecto: { ancho: 4, alto: 1, profundidad: 3 } },
  { clave: "rampa", nombre: "Rampa", porDefecto: { ancho: 2, alto: 1, profundidad: 3 } },
  { clave: "arbol", nombre: "Árbol", porDefecto: { ancho: 3, alto: 5.5, profundidad: 3 } },
] as const satisfies readonly DefinicionDePieza[];

export type ClaveTipoPieza = (typeof TIPOS_PIEZA)[number]["clave"];

const esClaveTipoPieza = (valor: unknown): valor is ClaveTipoPieza =>
  TIPOS_PIEZA.some((t) => t.clave === valor);

export const tipoPieza = (clave: ClaveTipoPieza) => TIPOS_PIEZA.find((t) => t.clave === clave)!;

/** Los del club se guardan por su lugar en la paleta: si el club los cambia, la pieza también. */
export const COLORES_PIEZA = [
  { clave: "cal", nombre: "Blanco cal", color: PALETA_3D.cal },
  { clave: "piedra", nombre: "Gris piedra", color: PALETA_3D.piedra },
  { clave: "terracota", nombre: "Terracota", color: PALETA_3D.terracota },
  { clave: "carbon", nombre: "Negro carbón", color: PALETA_3D.carbon },
  { clave: "club", nombre: "Color principal del club", color: COLOR_CLUB },
  { clave: "club-2", nombre: "Color secundario del club", color: COLOR_CLUB_2 },
] as const;

export type ClaveColorPieza = (typeof COLORES_PIEZA)[number]["clave"];

export const TECHOS = [
  { clave: "dos-aguas", nombre: "A dos aguas" },
  { clave: "piramidal", nombre: "Piramidal" },
] as const;

export type ClaveTecho = (typeof TECHOS)[number]["clave"];

export type PiezaPersonalizada = {
  tipo: ClaveTipoPieza;
  x: number;
  /** Alto de su base sobre el piso. */
  y: number;
  z: number;
  ancho: number;
  alto: number;
  profundidad: number;
  /** Grados en sentido horario, vista desde arriba. */
  rotacion: number;
  /** Un árbol siempre va con sus verdes: su color no se usa. */
  color: ClaveColorPieza;
  /** Solo en un arco o un muro (un cartel): va en el frente. */
  texto: string | null;
  /** Solo en un techo. */
  techo: ClaveTecho | null;
};

/** Un elemento del club, listo para dibujarlo o ubicarlo. */
export type ElementoPersonalizado = {
  id: string;
  nombre: string;
  piezas: PiezaPersonalizada[];
};

export const PIEZAS_MAXIMAS = 100;
export const TEXTO_MAXIMO = 18;
/** Hasta dónde llega una pieza desde el centro del elemento, en metros. */
export const POSICION_MAXIMA = 50;
export const DIMENSION_MAXIMA = 50;

/** De a cuánto se mueve cada campo del editor y desde dónde. */
export const PASOS_PIEZA = {
  posicion: 0.5,
  ancho: { paso: 0.5, min: 0.2 },
  alto: { paso: 0.5, min: 0.2 },
  profundidad: { paso: 0.1, min: 0.1 },
  rotacion: 15,
} as const;

/** Redondea al centímetro; «+ 0» evita -0. */
const cm = (n: number) => Math.round(n * 100) / 100 + 0;

/** La posición más cercana en la grilla de medio metro, dentro de los límites. */
export function ajustarPosicion(valor: number, min = -POSICION_MAXIMA): number {
  const { posicion } = PASOS_PIEZA;
  return Math.min(POSICION_MAXIMA, Math.max(min, Math.round(valor / posicion) * posicion)) + 0;
}

/** Una dimensión al centímetro, dentro de los límites de ese lado de la pieza. */
export function ajustarDimension(valor: number, lado: "ancho" | "alto" | "profundidad"): number {
  return cm(Math.min(DIMENSION_MAXIMA, Math.max(PASOS_PIEZA[lado].min, valor)));
}

/** El múltiplo del paso que sigue, para arriba o para abajo (de 0,2 con paso 0,5 se va a 0,5). */
export function siguientePaso(valor: number, paso: number, sentido: -1 | 1): number {
  const pasos = valor / paso;
  // El margen evita que 0,3 / 0,1 = 2,9999… cuente como si no hubiera llegado.
  const proximo = sentido === 1 ? Math.floor(pasos + 1e-6) + 1 : Math.ceil(pasos - 1e-6) - 1;
  return cm(proximo * paso);
}

/** La rotación más cercana de a 15°, entre 0° y 345°. */
export function ajustarRotacion(grados: number): number {
  const { rotacion } = PASOS_PIEZA;
  return (((Math.round(grados / rotacion) * rotacion) % 360) + 360) % 360;
}

export const llevaTexto = (tipo: ClaveTipoPieza) => tipo === "arco" || tipo === "caja";

/** Una pieza recién agregada: en el centro, apoyada en el piso y blanca. */
export function piezaNueva(tipo: ClaveTipoPieza): PiezaPersonalizada {
  return {
    tipo,
    x: 0,
    y: 0,
    z: 0,
    ...tipoPieza(tipo).porDefecto,
    rotacion: 0,
    color: "cal",
    texto: null,
    techo: tipo === "techo" ? "dos-aguas" : null,
  };
}

/** Una copia, corrida un metro para que no quede encima. */
export function duplicarPieza<T extends PiezaPersonalizada>(pieza: T): T {
  const x = pieza.x + 1 <= POSICION_MAXIMA ? pieza.x + 1 : pieza.x - 1;
  return { ...pieza, x };
}

// ---------------------------------------------------------------------------
// Validar y guardar.
// ---------------------------------------------------------------------------

const enRango = (valor: unknown, min: number, max: number): valor is number =>
  typeof valor === "number" && Number.isFinite(valor) && valor >= min && valor <= max;

/** Mensaje si una pieza no es válida, o null. */
function errorDePieza(pieza: unknown): string | null {
  if (!pieza || typeof pieza !== "object") return "Una pieza no es válida.";
  const { tipo, x, y, z, ancho, alto, profundidad, rotacion, color, texto, techo } = pieza as Record<string, unknown>;
  if (!esClaveTipoPieza(tipo)) return "Una pieza tiene un tipo que no existe.";
  if (![x, z].every((n) => enRango(n, -POSICION_MAXIMA, POSICION_MAXIMA)) || !enRango(y, 0, POSICION_MAXIMA)) {
    return `Cada pieza tiene que estar sobre el piso y a menos de ${POSICION_MAXIMA} m del centro.`;
  }
  const dimensiones = [
    [ancho, PASOS_PIEZA.ancho.min],
    [alto, PASOS_PIEZA.alto.min],
    [profundidad, PASOS_PIEZA.profundidad.min],
  ] as const;
  if (!dimensiones.every(([valor, min]) => enRango(valor, min, DIMENSION_MAXIMA))) {
    return `Las dimensiones de una pieza no son válidas (hasta ${DIMENSION_MAXIMA} m).`;
  }
  if (typeof rotacion !== "number" || !Number.isFinite(rotacion)) return "La rotación de una pieza no es válida.";
  if (!COLORES_PIEZA.some((c) => c.clave === color)) return "Una pieza tiene un color que no existe.";
  if (texto !== null && (typeof texto !== "string" || !llevaTexto(tipo))) return "El texto de una pieza no es válido.";
  if (typeof texto === "string" && largoDeTexto(textoEnUnaLinea(texto) ?? "") > TEXTO_MAXIMO) {
    return `El texto de una pieza tiene más de ${TEXTO_MAXIMO} caracteres.`;
  }
  if (tipo === "techo" ? !TECHOS.some((t) => t.clave === techo) : techo !== null) {
    return "La forma de un techo no es válida.";
  }
  return null;
}

/** Mensaje si lo que llega para guardar no es un elemento válido, o null. */
export function errorDelElemento(datos: unknown): string | null {
  if (!datos || typeof datos !== "object") return "El elemento no es válido.";
  const { nombre, piezas } = datos as Record<string, unknown>;
  const limpio = typeof nombre === "string" ? textoEnUnaLinea(nombre) : null;
  if (!limpio) return "Poné un nombre al elemento.";
  if (largoDeTexto(limpio) > NOMBRE_MAXIMO) return `El nombre tiene más de ${NOMBRE_MAXIMO} caracteres.`;
  if (!Array.isArray(piezas)) return "Las piezas del elemento no son válidas.";
  if (piezas.length === 0) return "Agregá al menos una pieza.";
  if (piezas.length > PIEZAS_MAXIMAS) return `El elemento tiene demasiadas piezas (máximo ${PIEZAS_MAXIMAS}).`;
  for (const pieza of piezas) {
    const error = errorDePieza(pieza);
    if (error) return error;
  }
  return null;
}

/** Lo que se guarda: solo los campos de cada pieza, al centímetro y con el texto limpio. */
export function elementoParaGuardar(datos: Omit<ElementoPersonalizado, "id">): Omit<ElementoPersonalizado, "id"> {
  return {
    nombre: textoEnUnaLinea(datos.nombre) ?? "",
    piezas: datos.piezas.map((p) => ({
      tipo: p.tipo,
      x: cm(p.x),
      y: cm(p.y),
      z: cm(p.z),
      ancho: cm(p.ancho),
      alto: cm(p.alto),
      profundidad: cm(p.profundidad),
      rotacion: ajustarRotacion(p.rotacion),
      color: p.color,
      texto: llevaTexto(p.tipo) ? textoEnUnaLinea(p.texto) : null,
      techo: p.techo,
    })),
  };
}

/** Las piezas guardadas que siguen sirviendo. */
export function piezasGuardadas(piezas: unknown): PiezaPersonalizada[] {
  if (!Array.isArray(piezas)) return [];
  return (piezas as PiezaPersonalizada[]).filter((pieza) => errorDePieza(pieza) === null);
}

// ---------------------------------------------------------------------------
// Dibujar.
// ---------------------------------------------------------------------------

const giroDe = (rotacion: number) => (-rotacion * Math.PI) / 180 + 0;

function formaDe(pieza: PiezaPersonalizada): Pick<Pieza, "forma" | "grosor"> {
  switch (pieza.tipo) {
    case "techo":
      return { forma: pieza.techo === "piramidal" ? "piramide" : "dos-aguas" };
    case "arco":
      return { forma: "arco", grosor: Math.min(0.7, Math.max(0.25, Math.min(pieza.ancho, pieza.alto) * 0.11)) };
    case "rampa":
      return { forma: "rampa" };
    case "cilindro":
      return { forma: "cilindro" };
    default:
      return { forma: "caja" };
  }
}

/** Las piezas 3D de una pieza del elemento: una, o las de un árbol. */
export function piezas3DDePieza(pieza: PiezaPersonalizada): Pieza[] {
  const { x, y, z, ancho, alto, profundidad, texto } = pieza;
  const giro = giroDe(pieza.rotacion);
  if (pieza.tipo === "arbol") {
    const [cos, sen] = [Math.cos(giro), Math.sin(giro)];
    return piezasDeArbol({ alto, largo: ancho, ancho: profundidad }).map((parte) => {
      const [px, py, pz] = parte.centro;
      return {
        ...parte,
        centro: [x + px * cos + pz * sen, y + py, z - px * sen + pz * cos],
        giro: (parte.giro ?? 0) + giro,
      };
    });
  }
  return [
    {
      ...formaDe(pieza),
      centro: [x, y + alto / 2, z],
      tamano: [ancho, alto, profundidad],
      color: COLORES_PIEZA.find((c) => c.clave === pieza.color)!.color,
      giro,
      ...(texto ? { texto: texto.toLocaleUpperCase("es") } : {}),
    },
  ];
}

export const piezas3DDeElemento = (piezas: readonly PiezaPersonalizada[]): Pieza[] =>
  piezas.flatMap(piezas3DDePieza);

/** El rectángulo del piso que ocupan las piezas: [xMin, zMin, xMax, zMax]. */
function planta(piezas: readonly PiezaPersonalizada[]): [number, number, number, number] {
  if (piezas.length === 0) return [0, 0, 0, 0];
  const esquinas = piezas.flatMap((p) => {
    const giro = giroDe(p.rotacion);
    const medioX = (p.ancho * Math.abs(Math.cos(giro)) + p.profundidad * Math.abs(Math.sin(giro))) / 2;
    const medioZ = (p.ancho * Math.abs(Math.sin(giro)) + p.profundidad * Math.abs(Math.cos(giro))) / 2;
    return [[p.x - medioX, p.z - medioZ], [p.x + medioX, p.z + medioZ]];
  });
  const [xs, zs] = [esquinas.map(([x]) => x), esquinas.map(([, z]) => z)];
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** La huella en el mapa: el rectángulo que ocupan sus piezas, en metros desde el origen. */
export function huellaDePersonalizado(
  { posicion, rotacion, escala }: Pick<PersonalizadoUbicado, "posicion" | "rotacion" | "escala">,
  piezas: readonly PiezaPersonalizada[],
): Punto[] {
  const [x0, z0, x1, z1] = planta(piezas).map((n) => n * escala);
  // En el mapa, el frente (z) va hacia el sur.
  return ubicarPuntos(posicion, rotacion, [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]]);
}
