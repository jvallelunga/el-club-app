/**
 * De las piezas de src/dominio/piezas-3d.ts a mallas de three.js. Todo es
 * mate (#239, docs/design-system.md): un material por color, compartido, y las
 * piezas del mismo color fundidas en una sola malla para que orbitar siga
 * fluido con muchos elementos.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { textoConContrasteAA } from "@/dominio/paleta";
import { PALETA_3D, type Pieza } from "@/dominio/piezas-3d";
import type { Punto } from "@/dominio/predio";

/** Las piezas más bajas que esto (líneas, pisos, caminos) no hacen sombra. */
const ALTO_CON_SOMBRA = 0.3;
const GAJOS_ARCO = 56;
const GAJOS_REDONDO = 20;

// ---------------------------------------------------------------------------
// Materiales.
// ---------------------------------------------------------------------------

export type Materiales3D = {
  de(color: string): THREE.MeshStandardMaterial;
  /** Para líneas; `opacidad`, de 0 a 1. */
  deLinea(color: string, opacidad?: number): THREE.LineBasicMaterial;
  /** Un material propio con el texto pintado, legible sobre `color`. */
  deTexto(texto: string, color: string): THREE.MeshStandardMaterial;
  /** Prende o apaga las ventanas y las luminarias. */
  encender(prendidas: boolean): void;
  /** Suma a ese material la luz de las luminarias (iluminar). Los de color ya la tienen. */
  recibirLuz(material: THREE.MeshStandardMaterial): void;
  /**
   * Lo que iluminan las luminarias, visto desde arriba: una textura sobre un
   * rectángulo de la escena [x, z, largo, ancho], o null para apagarlas. Así
   * el costo de dibujar es el mismo con una luminaria o con cien.
   */
  iluminar(mapa: { textura: THREE.Texture; zona: THREE.Vector4 } | null): void;
  /** Vuelve a resolver los colores del club (cambió el tema o la paleta). */
  repintar(): void;
  /** Libera un material que ya no se usa, salvo los de color, que se comparten. */
  soltar(material: THREE.Material): void;
  liberar(): void;
};

/** De qué color se prenden de noche las ventanas y las luminarias. */
const LUZ_PRENDIDA: Record<string, { color: string; fuerza: number }> = {
  [PALETA_3D.vidrio]: { color: "#ffc978", fuerza: 0.85 },
  [PALETA_3D.luz]: { color: "#fff3d2", fuerza: 1 },
};

/** `resolver` cambia por un hex los colores que salen del tema (COLOR_CLUB, COLOR_CLUB_2); el resto queda igual. */
export function crearMateriales(resolver: (color: string) => string): Materiales3D {
  const porColor = new Map<string, THREE.MeshStandardMaterial>();
  const lineas = new Map<string, { material: THREE.LineBasicMaterial; color: string }>();
  const compartidos = new Set<THREE.Material>();
  const textos = new Map<THREE.Material, { material: THREE.MeshStandardMaterial; color: string }>();
  let prendidas = false;
  const encenderUno = (color: string, material: THREE.MeshStandardMaterial) => {
    const luz = LUZ_PRENDIDA[color];
    if (!luz) return;
    material.emissive.set(luz.color);
    material.emissiveIntensity = prendidas ? luz.fuerza : 0;
  };
  const luz = {
    mapaDeLuz: { value: null as THREE.Texture | null },
    zonaDeLuz: { value: new THREE.Vector4(0, 0, 1, 1) },
    hayLuz: { value: 0 },
  };
  const recibirLuz = (material: THREE.MeshStandardMaterial) => {
    material.onBeforeCompile = (programa) => {
      Object.assign(programa.uniforms, luz);
      programa.vertexShader = programa.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vMundo;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      programa.fragmentShader = programa.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vMundo;\nuniform sampler2D mapaDeLuz;\nuniform vec4 zonaDeLuz;\nuniform float hayLuz;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          vec2 enLaZona = (vMundo.xz - zonaDeLuz.xy) / zonaDeLuz.zw;
          if (hayLuz > 0.0 && all(greaterThan(enLaZona, vec2(0.0))) && all(lessThan(enLaZona, vec2(1.0)))) {
            float porAltura = 1.0 - 0.7 * smoothstep(3.0, 22.0, vMundo.y);
            totalEmissiveRadiance += diffuseColor.rgb * texture2D(mapaDeLuz, vec2(enLaZona.x, 1.0 - enLaZona.y)).rgb * porAltura;
          }`,
        );
    };
    material.customProgramCacheKey = () => "con-luz";
  };
  const tinta = (color: string) => (textoConContrasteAA(resolver(color)) === "#ffffff" ? "#f4f2ec" : "#1d1d1b");
  return {
    de(color) {
      let material = porColor.get(color);
      if (!material) {
        material = new THREE.MeshStandardMaterial({ color: resolver(color), roughness: 0.95, metalness: 0 });
        recibirLuz(material);
        encenderUno(color, material);
        porColor.set(color, material);
        compartidos.add(material);
      }
      return material;
    },
    deLinea(color, opacidad = 1) {
      const clave = `${color}|${opacidad}`;
      let linea = lineas.get(clave);
      if (!linea) {
        const material = new THREE.LineBasicMaterial({ color: resolver(color), opacity: opacidad, transparent: opacidad < 1 });
        linea = { material, color };
        lineas.set(clave, linea);
        compartidos.add(material);
      }
      return linea.material;
    },
    deTexto(texto, color) {
      const material = new THREE.MeshStandardMaterial({
        map: texturaDeTexto(texto),
        color: tinta(color),
        transparent: true,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      recibirLuz(material);
      textos.set(material, { material, color });
      return material;
    },
    recibirLuz,
    encender(ahora) {
      prendidas = ahora;
      for (const [color, material] of porColor) encenderUno(color, material);
    },
    iluminar(mapa) {
      luz.hayLuz.value = mapa ? 1 : 0;
      if (!mapa) return;
      luz.mapaDeLuz.value = mapa.textura;
      luz.zonaDeLuz.value.copy(mapa.zona);
    },
    repintar() {
      for (const [color, material] of porColor) material.color.set(resolver(color));
      for (const { material, color } of lineas.values()) material.color.set(resolver(color));
      for (const { material, color } of textos.values()) material.color.set(tinta(color));
    },
    soltar(material) {
      if (compartidos.has(material)) return;
      textos.get(material)?.material.map?.dispose();
      textos.delete(material);
      material.dispose();
    },
    liberar() {
      for (const material of porColor.values()) material.dispose();
      for (const { material } of lineas.values()) material.dispose();
      for (const { material } of textos.values()) {
        material.map?.dispose();
        material.dispose();
      }
      porColor.clear();
      lineas.clear();
      textos.clear();
    },
  };
}

const LETRA = 128;

/** El texto en blanco sobre transparente: el color lo pone el material. */
function texturaDeTexto(texto: string): THREE.CanvasTexture {
  const lienzo = document.createElement("canvas");
  const ctx = lienzo.getContext("2d")!;
  const fuente = () => {
    ctx.font = `700 ${LETRA}px Georgia, "Times New Roman", serif`;
    ctx.letterSpacing = `${LETRA * 0.08}px`;
  };
  fuente();
  lienzo.width = Math.min(4096, Math.ceil(ctx.measureText(texto).width + LETRA * 0.2));
  lienzo.height = Math.ceil(LETRA * 1.1);
  // Cambiar el tamaño del lienzo borra la fuente.
  fuente();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, lienzo.width / 2, lienzo.height * 0.53, lienzo.width);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

// ---------------------------------------------------------------------------
// Geometrías, a su tamaño y centradas en el origen.
// ---------------------------------------------------------------------------

type Vertice = readonly [number, number, number];

/** Caras planas de tres o más vértices, en sentido antihorario vistas de afuera. */
function deCaras(caras: readonly (readonly Vertice[])[]): THREE.BufferGeometry {
  const puntos: number[] = [];
  for (const cara of caras) {
    for (let i = 1; i < cara.length - 1; i++) puntos.push(...cara[0], ...cara[i], ...cara[i + 1]);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(puntos, 3));
  geometria.computeVertexNormals();
  return geometria;
}

function dosAguas(largo: number, alto: number, ancho: number): THREE.BufferGeometry {
  const [x, y, z] = [largo / 2, alto / 2, ancho / 2];
  return deCaras([
    [[-x, -y, z], [x, -y, z], [x, y, 0], [-x, y, 0]],
    [[x, -y, -z], [-x, -y, -z], [-x, y, 0], [x, y, 0]],
    [[x, -y, z], [x, -y, -z], [x, y, 0]],
    [[-x, -y, -z], [-x, -y, z], [-x, y, 0]],
    [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]],
  ]);
}

function piramide(largo: number, alto: number, ancho: number): THREE.BufferGeometry {
  const [x, y, z] = [largo / 2, alto / 2, ancho / 2];
  const punta: Vertice = [0, y, 0];
  return deCaras([
    [[-x, -y, z], [x, -y, z], punta],
    [[x, -y, z], [x, -y, -z], punta],
    [[x, -y, -z], [-x, -y, -z], punta],
    [[-x, -y, -z], [-x, -y, z], punta],
    [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]],
  ]);
}

function rampa(largo: number, alto: number, ancho: number): THREE.BufferGeometry {
  const [x, y, z] = [largo / 2, alto / 2, ancho / 2];
  return deCaras([
    [[-x, -y, z], [x, -y, z], [x, y, -z], [-x, y, -z]],
    [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]],
    [[x, -y, z], [x, -y, -z], [x, y, -z]],
    [[-x, -y, -z], [-x, -y, z], [-x, y, -z]],
    [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]],
  ]);
}

/**
 * Una banda entre dos óvalos del plano xy, con profundidad en z. Va de `desde`
 * a `hasta` en sentido horario (de izquierda a derecha por arriba).
 */
function banda(params: {
  radioX: number;
  radioY: number;
  grosor: number;
  profundidad: number;
  desde: number;
  hasta: number;
  gajos: number;
}): THREE.BufferGeometry {
  const { radioX, radioY, grosor, profundidad, desde, hasta, gajos } = params;
  const z = profundidad / 2;
  const [adentroX, adentroY] = [Math.max(0.01, radioX - grosor), Math.max(0.01, radioY - grosor)];
  const punto = (rx: number, ry: number, i: number) => {
    const angulo = desde + ((hasta - desde) * i) / gajos;
    return [rx * Math.cos(angulo), ry * Math.sin(angulo)] as const;
  };
  const caras: Vertice[][] = [];
  for (let i = 0; i < gajos; i++) {
    const [o0, o1] = [punto(radioX, radioY, i), punto(radioX, radioY, i + 1)];
    const [i0, i1] = [punto(adentroX, adentroY, i), punto(adentroX, adentroY, i + 1)];
    caras.push(
      [[...i0, z], [...i1, z], [...o1, z], [...o0, z]],
      [[...i1, -z], [...i0, -z], [...o0, -z], [...o1, -z]],
      [[...o0, z], [...o1, z], [...o1, -z], [...o0, -z]],
      [[...i0, z], [...i0, -z], [...i1, -z], [...i1, z]],
    );
    if (i === 0) caras.push([[...o0, z], [...o0, -z], [...i0, -z], [...i0, z]]);
    if (i === gajos - 1) caras.push([[...o1, z], [...i1, z], [...i1, -z], [...o1, -z]]);
  }
  return deCaras(caras);
}

/** Un número entre 0 y 1 que siempre es el mismo para el mismo vértice. */
function azar(x: number, y: number, z: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Un poliedro con los vértices corridos, facetado, que llena su caja. */
function irregular(
  base: THREE.PolyhedronGeometry,
  desvio: number,
  [largo, alto, ancho]: Pieza["tamano"],
): THREE.BufferGeometry {
  const posicion = base.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < posicion.count; i++) {
    v.fromBufferAttribute(posicion, i);
    // Redondeado: el mismo vértice en dos caras se corre igual.
    const [x, y, z] = [v.x, v.y, v.z].map((n) => Math.round(n * 1000) / 1000);
    v.multiplyScalar(1 - desvio * azar(x, y, z));
    posicion.setXYZ(i, v.x, v.y, v.z);
  }
  base.computeBoundingBox();
  const medida = base.boundingBox!.getSize(new THREE.Vector3());
  base.center();
  base.scale(largo / medida.x, alto / medida.y, ancho / medida.z);
  base.computeVertexNormals();
  return base;
}

/** Las alturas de los anillos de una montaña, y desde cuál es cumbre. */
const ANILLOS_MONTANA = [0, 0.22, 0.45, 0.66, 0.84];
const ANILLO_CUMBRE = 3;
const FILOS_MONTANA = 7;

/** Una montaña facetada, con filos y quebradas que bajan desde la punta. Cada medida da otra forma. */
function montana([largo, alto, ancho]: Pieza["tamano"], parte: "ladera" | "cumbre"): THREE.BufferGeometry {
  const gajos = FILOS_MONTANA * 2;
  const suerte = (i: number, j: number) => azar(i + 1, j + 1, largo + alto + ancho);
  const punta: Vertice = [(suerte(0, 90) - 0.5) * largo * 0.16, alto / 2, (suerte(1, 90) - 0.5) * ancho * 0.16];
  const punto = (anillo: number, gajo: number): Vertice => {
    const g = gajo % gajos;
    const filo = g % 2 === 0;
    const h = ANILLOS_MONTANA[anillo];
    // Los filos salen y suben; las quebradas entran y bajan. La base queda pareja, contra el piso.
    const radio = 0.5 * (1 - h) ** 1.15 * (filo ? 1 : 0.7) * (0.82 + 0.18 * suerte(g, anillo));
    const y = anillo === 0 ? 0 : h + (filo ? 0.05 : -0.05) + 0.07 * (suerte(g, anillo + 20) - 0.5);
    const angulo = ((g + 0.5 * (suerte(g, 50) - 0.5)) / gajos) * 2 * Math.PI;
    return [punta[0] * h + radio * largo * Math.cos(angulo), (y - 0.5) * alto, punta[2] * h + radio * ancho * Math.sin(angulo)];
  };
  const caras: Vertice[][] = [];
  for (let g = 0; g < gajos; g++) {
    if (parte === "cumbre") caras.push([punto(ANILLOS_MONTANA.length - 1, g + 1), punto(ANILLOS_MONTANA.length - 1, g), punta]);
    for (let a = 0; a < ANILLOS_MONTANA.length - 1; a++) {
      if ((a >= ANILLO_CUMBRE) !== (parte === "cumbre")) continue;
      const [b0, b1, c0, c1] = [punto(a, g), punto(a, g + 1), punto(a + 1, g), punto(a + 1, g + 1)];
      caras.push([b1, b0, c0], [b1, c0, c1]);
    }
  }
  return deCaras(caras);
}

function geometriaDe(pieza: Pieza): THREE.BufferGeometry {
  const [largo, alto, ancho] = pieza.tamano;
  switch (pieza.forma) {
    case "caja":
      return new THREE.BoxGeometry(largo, alto, ancho);
    case "dos-aguas":
      return dosAguas(largo, alto, ancho);
    case "piramide":
      return piramide(largo, alto, ancho);
    case "rampa":
      return rampa(largo, alto, ancho);
    case "cilindro": {
      const facetado = pieza.lados !== undefined;
      const geometria = new THREE.CylinderGeometry(0.5, 0.5, 1, pieza.lados ?? GAJOS_REDONDO).scale(largo, alto, ancho);
      if (!facetado) return geometria;
      const plana = geometria.toNonIndexed();
      plana.computeVertexNormals();
      return plana;
    }
    case "copa":
      return irregular(new THREE.IcosahedronGeometry(0.5, 1), 0.22, pieza.tamano);
    case "roca":
      return irregular(new THREE.DodecahedronGeometry(0.5), 0.3, pieza.tamano);
    case "ladera":
    case "cumbre":
      return montana(pieza.tamano, pieza.forma);
    case "arco":
      return banda({
        radioX: largo / 2, radioY: alto, grosor: pieza.grosor ?? 0.3, profundidad: ancho,
        desde: Math.PI, hasta: 0, gajos: GAJOS_ARCO,
      }).translate(0, -alto / 2, 0);
    case "anillo":
    case "medio-anillo": {
      const medio = pieza.forma === "medio-anillo";
      const geometria = banda({
        radioX: ancho / 2, radioY: ancho / 2, grosor: pieza.grosor ?? 0.2, profundidad: alto,
        desde: medio ? Math.PI / 2 : Math.PI, hasta: medio ? -Math.PI / 2 : -Math.PI, gajos: GAJOS_ARCO,
      }).rotateX(-Math.PI / 2);
      return medio ? geometria.translate(-largo / 2, 0, 0) : geometria;
    }
  }
}

/** Dónde va el texto de una pieza: en un arco sigue la curva; en una caja, su frente. */
function geometriaDeTexto(pieza: Pieza, proporcion: number): THREE.BufferGeometry {
  const [largo, alto, ancho] = pieza.tamano;
  const z = ancho / 2 + 0.01;
  if (pieza.forma !== "arco") {
    const altoTexto = Math.min(alto * 0.7, (largo * 0.9) / proporcion);
    return new THREE.PlaneGeometry(altoTexto * proporcion, altoTexto).translate(0, 0, z);
  }
  const grosor = pieza.grosor ?? 0.3;
  const [rx, ry] = [largo / 2 - grosor / 2, alto - grosor / 2];
  // El largo recorrido por el medio de la banda, de izquierda a derecha.
  const PASOS = 200;
  const punto = (i: number) => {
    const angulo = Math.PI * (1 - i / PASOS);
    return [rx * Math.cos(angulo), ry * Math.sin(angulo)] as const;
  };
  const recorrido = [0];
  for (let i = 1; i <= PASOS; i++) {
    const [[ax, ay], [bx, by]] = [punto(i - 1), punto(i)];
    recorrido.push(recorrido[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  const total = recorrido[PASOS];
  const altoTexto = Math.min(grosor * 0.85, (total * 0.8) / proporcion);
  const largoTexto = altoTexto * proporcion;
  const anguloEn = (s: number) => {
    const i = Math.max(1, recorrido.findIndex((r) => r >= s));
    const t = (s - recorrido[i - 1]) / (recorrido[i] - recorrido[i - 1]);
    return Math.PI * (1 - (i - 1 + t) / PASOS);
  };
  const GAJOS = 40;
  const geometria = new THREE.PlaneGeometry(1, 1, GAJOS, 1);
  const posicion = geometria.getAttribute("position");
  for (let i = 0; i <= GAJOS; i++) {
    const angulo = anguloEn(total / 2 + largoTexto * (i / GAJOS - 0.5));
    const normal = new THREE.Vector2(Math.cos(angulo) / rx, Math.sin(angulo) / ry).normalize();
    // PlaneGeometry: primero la fila de arriba, después la de abajo.
    for (const [fila, lado] of [[0, 0.5], [1, -0.5]] as const) {
      posicion.setXYZ(
        i + fila * (GAJOS + 1),
        rx * Math.cos(angulo) + normal.x * altoTexto * lado,
        ry * Math.sin(angulo) + normal.y * altoTexto * lado - alto / 2,
        z,
      );
    }
  }
  return geometria;
}

// ---------------------------------------------------------------------------
// Mallas.
// ---------------------------------------------------------------------------

/** Metros [este, norte] → escena (x, z): el norte va hacia −z. */
export const enEscena = ([este, norte]: Punto, y = 0) => new THREE.Vector3(este, y, -norte);

/** Lleva unas piezas a su lugar en el predio. */
export function lugarDe(posicion: Punto, rotacion: number, escala = 1): THREE.Matrix4 {
  // La rotación va en sentido horario visto desde arriba; en three.js, un
  // ángulo positivo en y gira en sentido antihorario.
  return new THREE.Matrix4()
    .makeRotationY(-THREE.MathUtils.degToRad(rotacion))
    .scale(new THREE.Vector3(escala, escala, escala))
    .setPosition(enEscena(posicion));
}

const matrizDe = (pieza: Pieza) =>
  new THREE.Matrix4().makeRotationY(pieza.giro ?? 0).setPosition(...pieza.centro);

/**
 * Las mallas de unos conjuntos de piezas, cada uno llevado a su lugar: una por
 * color, más una por texto.
 */
export function mallasDePiezas(
  conjuntos: readonly { piezas: readonly Pieza[]; lugar?: THREE.Matrix4 }[],
  materiales: Materiales3D,
): THREE.Mesh[] {
  const porMaterial = new Map<string, { color: string; sombra: boolean; partes: THREE.BufferGeometry[] }>();
  const textos: THREE.Mesh[] = [];
  for (const { piezas, lugar } of conjuntos) {
    for (const pieza of piezas) {
      const matriz = matrizDe(pieza);
      if (lugar) matriz.premultiply(lugar);
      const original = geometriaDe(pieza);
      const parte = original.index ? original.toNonIndexed() : original;
      parte.deleteAttribute("uv");
      parte.applyMatrix4(matriz);
      const sombra = pieza.tamano[1] > ALTO_CON_SOMBRA;
      const clave = `${pieza.color}|${sombra}`;
      const grupo = porMaterial.get(clave) ?? { color: pieza.color, sombra, partes: [] };
      grupo.partes.push(parte);
      porMaterial.set(clave, grupo);

      if (!pieza.texto) continue;
      const material = materiales.deTexto(pieza.texto, pieza.color);
      const { width, height } = material.map!.image as HTMLCanvasElement;
      const texto = new THREE.Mesh(geometriaDeTexto(pieza, width / height).applyMatrix4(matriz), material);
      texto.receiveShadow = true;
      textos.push(texto);
    }
  }
  const mallas = [...porMaterial.values()].map(({ color, sombra, partes }) => {
    const malla = new THREE.Mesh(mergeGeometries(partes), materiales.de(color));
    malla.castShadow = sombra;
    malla.receiveShadow = true;
    return malla;
  });
  return [...mallas, ...textos];
}

/** Suelta las geometrías y los textos de lo que se saca de la escena. */
export function liberarMallas(objeto: THREE.Object3D, materiales: Materiales3D): void {
  objeto.traverse((hijo) => {
    if (!(hijo instanceof THREE.Mesh || hijo instanceof THREE.Line || hijo instanceof THREE.Points)) return;
    hijo.geometry.dispose();
    for (const material of [hijo.material].flat()) materiales.soltar(material);
  });
}
