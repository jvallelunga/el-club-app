/**
 * El lienzo 3D que comparten el visor del predio y el editor de elementos
 * (#239, #240): render, luz suave, cámara que orbita y colores que siguen la
 * paleta del club. La luz es la del modo claro u oscuro o, en el predio, la
 * del día o la noche. Dibuja solo cuando algo cambia: no
 * hay un bucle de animación.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { COLOR_CLUB, COLOR_CLUB_2, PALETA_3D } from "@/dominio/piezas-3d";
import { crearMateriales, liberarMallas, type Materiales3D } from "./mallas-3d";

/** Cuánto se puede mover el puntero entre bajar y soltar para que sea un toque. */
const TOLERANCIA_TOQUE = 4;

/** Cuándo se mira el predio. */
export type Momento = "dia" | "noche";

export type Ambiente = {
  /** Lo que se ve a lo lejos: el horizonte, donde todo se pierde. */
  fondo: string;
  /** El cielo, bien arriba. */
  alto: string;
  terreno: string;
  cielo: string;
  rebote: string;
  difusa: number;
  sol: string;
  directa: number;
  noche: boolean;
};

const AMBIENTE: Record<Momento | "claro" | "oscuro", Ambiente> = {
  dia: { fondo: "#dfe9ea", alto: "#8fbcd9", terreno: "#9db584", cielo: "#ffffff", rebote: "#c9cfb4", difusa: 1.9, sol: "#fff0d8", directa: 2.2, noche: false },
  noche: { fondo: "#26344d", alto: "#0b1222", terreno: "#9db584", cielo: "#8ea6d8", rebote: "#2c3547", difusa: 0.62, sol: "#a9c1f2", directa: 0.6, noche: true },
  claro: { fondo: "#eef1ea", alto: "#eef1ea", terreno: "#dbe2d1", cielo: "#ffffff", rebote: "#d8d9cc", difusa: 2.1, sol: "#fff4e2", directa: 1.9, noche: false },
  oscuro: { fondo: "#1b201c", alto: "#1b201c", terreno: "#39413a", cielo: "#c3d0dc", rebote: "#4a5046", difusa: 1.15, sol: "#ffe9cc", directa: 1.15, noche: false },
};

/** Cuánto entra lo encuadrado en el marco: deja un respiro en los bordes. */
const LLENO_DEL_MARCO = 0.95;

/** El color del texto de la interfaz: se distingue del fondo en los dos modos. */
export const COLOR_TINTA = "tinta";

/** Los colores que salen del tema y de la paleta del club, por su variable CSS. */
const VARIABLE_DEL_TEMA: Record<string, string> = {
  [COLOR_CLUB]: "--primary",
  [COLOR_CLUB_2]: "--secundario",
  [COLOR_TINTA]: "--foreground",
};

const SELECTOR_MODO = ".dark, .modo-oscuro, .modo-claro";

const estaOscuro = (elemento: HTMLElement) => {
  const modo = elemento.closest(SELECTOR_MODO);
  return !!modo && !modo.classList.contains("modo-claro");
};

/** Una variable CSS de color como hex: three.js no entiende todos los formatos. */
function hexDeVariable(elemento: HTMLElement, variable: string): string {
  const valor = getComputedStyle(elemento).getPropertyValue(variable).trim();
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  ctx.fillStyle = PALETA_3D.pizarra;
  // Si el valor no es un color, queda el gris de arriba.
  if (valor) ctx.fillStyle = valor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

export type Lienzo3D = {
  escena: THREE.Scene;
  camara: THREE.PerspectiveCamera;
  controles: OrbitControls;
  materiales: Materiales3D;
  /** Pide un cuadro nuevo. Con `sombras`, también las vuelve a calcular. */
  redibujar(params?: { sombras?: boolean }): void;
  /** El suelo alrededor de lo que se muestra, que se pierde en el fondo. */
  terreno: THREE.Mesh;
  /** Pone la luz del día o de la noche; sin esto, sigue el modo claro u oscuro. */
  ponerMomento(momento: Momento): void;
  /** Avisa ahora y cada vez que cambia la luz. */
  alAmbientar(aviso: (ambiente: Ambiente) => void): void;
  /** Ajusta la luz, la niebla y los límites de la cámara a lo que se muestra. */
  abarcar(centro: THREE.Vector3, tamano: number): void;
  /** Mira `centro` desde esa dirección, a la distancia en que entran todos los puntos. */
  encuadrar(params: { centro: THREE.Vector3; desde: THREE.Vector3; puntos: readonly THREE.Vector3[] }): void;
  /** Acerca (factor menor que 1) o aleja la cámara, dentro de sus límites. */
  acercar(factor: number): void;
  /** Avisa de un toque (no de un arrastre para orbitar), con lo tocado de esa lista. */
  alTocar(tocables: () => THREE.Object3D[], aviso: (objeto: THREE.Object3D | null) => void): void;
  /** Para soltar lo propio de quien arma la escena. */
  alDesmontar(aviso: () => void): void;
  desmontar(): void;
};

/** Arma el lienzo adentro de `contenedor`, o devuelve null si no hay WebGL. */
export function montarLienzo(contenedor: HTMLElement): Lienzo3D | null {
  let render: THREE.WebGLRenderer;
  try {
    render = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  render.shadowMap.enabled = true;
  // Solo se mueve la cámara: las sombras se calculan cuando cambia la escena.
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;
  render.domElement.style.display = "block";
  render.domElement.style.touchAction = "none";
  const etiquetas = new CSS2DRenderer();
  Object.assign(etiquetas.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none" });
  contenedor.append(render.domElement, etiquetas.domElement);

  const escena = new THREE.Scene();
  const fondo = new THREE.Color();
  const niebla = new THREE.Fog(fondo, 100, 400);
  escena.background = fondo;
  escena.fog = niebla;
  const difusa = new THREE.HemisphereLight();
  const sol = new THREE.DirectionalLight();
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 2.5;
  const terreno = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), new THREE.MeshStandardMaterial({ roughness: 1 }));
  terreno.rotation.x = -Math.PI / 2;
  terreno.receiveShadow = true;
  escena.add(difusa, sol, sol.target, terreno);

  const camara = new THREE.PerspectiveCamera(40, 1, 0.5, 1000);
  const controles = new OrbitControls(camara, render.domElement);
  controles.maxPolarAngle = Math.PI / 2.1;

  const materiales = crearMateriales((color) =>
    color in VARIABLE_DEL_TEMA ? hexDeVariable(contenedor, VARIABLE_DEL_TEMA[color]) : color,
  );

  materiales.recibirLuz(terreno.material);

  let cuadro = 0;
  const redibujar: Lienzo3D["redibujar"] = ({ sombras = false } = {}) => {
    if (sombras) render.shadowMap.needsUpdate = true;
    if (cuadro) return;
    cuadro = requestAnimationFrame(() => {
      cuadro = 0;
      render.render(escena, camara);
      etiquetas.render(escena, camara);
    });
  };
  const alOrbitar = () => redibujar();
  controles.addEventListener("change", alOrbitar);

  let momento: Momento | null = null;
  const alSalir: (() => void)[] = [];
  const avisos: ((ambiente: Ambiente) => void)[] = [];
  const ambienteActual = () => AMBIENTE[momento ?? (estaOscuro(contenedor) ? "oscuro" : "claro")];
  const ambientar = () => {
    const a = ambienteActual();
    fondo.set(a.fondo);
    niebla.color.set(a.fondo);
    terreno.material.color.set(a.terreno);
    difusa.color.set(a.cielo);
    difusa.groundColor.set(a.rebote);
    difusa.intensity = a.difusa;
    sol.color.set(a.sol);
    sol.intensity = a.directa;
    materiales.encender(a.noche);
    materiales.repintar();
    for (const aviso of avisos) aviso(a);
    redibujar();
  };
  ambientar();
  const tema = new MutationObserver(ambientar);
  const conColores = [
    document.documentElement,
    contenedor.closest<HTMLElement>("[data-paleta]"),
    contenedor.closest<HTMLElement>(SELECTOR_MODO),
  ];
  for (const elemento of new Set(conColores)) {
    if (elemento) tema.observe(elemento, { attributes: true, attributeFilter: ["class", "style"] });
  }

  const medir = () => {
    const [ancho, alto] = [contenedor.clientWidth, contenedor.clientHeight];
    if (ancho === 0 || alto === 0) return;
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    render.setSize(ancho, alto);
    etiquetas.setSize(ancho, alto);
    redibujar();
  };
  medir();
  const tamanos = new ResizeObserver(medir);
  tamanos.observe(contenedor);

  return {
    escena,
    camara,
    controles,
    materiales,
    redibujar,
    terreno,
    encuadrar({ centro, desde, puntos }) {
      const direccion = desde.clone().normalize();
      const v = new THREE.Vector3();
      const entra = (distancia: number) => {
        camara.position.copy(centro).addScaledVector(direccion, distancia);
        camara.lookAt(centro);
        camara.updateMatrixWorld();
        return puntos.every((p) => {
          v.copy(p).project(camara);
          return Math.max(Math.abs(v.x), Math.abs(v.y)) < LLENO_DEL_MARCO && v.z < 1;
        });
      };
      let distancia = 5;
      while (!entra(distancia) && distancia < controles.maxDistance) distancia *= 1.04;
      controles.target.copy(centro);
      controles.update();
      redibujar();
    },
    acercar(factor) {
      // Los controles la dejan entre su distancia mínima y la máxima.
      camara.position.sub(controles.target).multiplyScalar(factor).add(controles.target);
      controles.update();
      redibujar();
    },
    ponerMomento(nuevo) {
      momento = nuevo;
      ambientar();
    },
    alAmbientar(aviso) {
      avisos.push(aviso);
      aviso(ambienteActual());
    },
    abarcar(centro, tamano) {
      niebla.near = tamano * 1.2;
      niebla.far = tamano * 3.6;
      terreno.position.set(centro.x, -0.1, centro.z);
      terreno.scale.setScalar(tamano * 10);
      camara.near = Math.max(0.1, tamano / 200);
      camara.far = tamano * 8;
      camara.updateProjectionMatrix();
      controles.maxDistance = tamano * 3;
      sol.position.set(centro.x - tamano * 0.4, tamano * 0.75, centro.z + tamano * 0.4);
      sol.target.position.copy(centro);
      const lado = tamano * 0.62;
      Object.assign(sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, near: 0.1, far: tamano * 3 });
      sol.shadow.camera.updateProjectionMatrix();
      // Un texel de la sombra, para que las caras no se manchen solas.
      sol.shadow.normalBias = ((2 * lado) / 2048) * 1.5;
      redibujar({ sombras: true });
    },
    alTocar(tocables, aviso) {
      let abajo: [number, number] | null = null;
      render.domElement.addEventListener("pointerdown", (evento) => {
        // Con dos dedos se hace zoom: no es un toque.
        abajo = evento.isPrimary ? [evento.clientX, evento.clientY] : null;
      });
      render.domElement.addEventListener("pointerup", (evento) => {
        if (!abajo) return;
        const movido = Math.hypot(evento.clientX - abajo[0], evento.clientY - abajo[1]);
        abajo = null;
        if (movido > TOLERANCIA_TOQUE) return;
        const r = render.domElement.getBoundingClientRect();
        const rayo = new THREE.Raycaster();
        rayo.setFromCamera(
          new THREE.Vector2(
            ((evento.clientX - r.left) / r.width) * 2 - 1,
            -((evento.clientY - r.top) / r.height) * 2 + 1,
          ),
          camara,
        );
        aviso(rayo.intersectObjects(tocables(), true)[0]?.object ?? null);
      });
    },
    alDesmontar(aviso) {
      alSalir.push(aviso);
    },
    desmontar() {
      for (const aviso of alSalir) aviso();
      cancelAnimationFrame(cuadro);
      tema.disconnect();
      tamanos.disconnect();
      controles.removeEventListener("change", alOrbitar);
      controles.dispose();
      liberarMallas(escena, materiales);
      materiales.liberar();
      sol.dispose();
      // Los navegadores limitan los contextos WebGL vivos; dispose no lo suelta.
      render.forceContextLoss();
      render.dispose();
      render.domElement.remove();
      etiquetas.domElement.remove();
    },
  };
}
