/**
 * El entorno del predio (#239) en la escena: el paisaje de
 * src/dominio/entorno-3d.ts, el cielo y los límites de la cámara. Lo que está
 * lejos se funde con el horizonte y no se puede salir del predio, así que el
 * final del paisaje no se ve nunca.
 */

import * as THREE from "three";
import { BAJO_EL_ENTORNO, entornoDelPredio } from "@/dominio/entorno-3d";
import type { Luz } from "@/dominio/piezas-3d";
import type { Punto } from "@/dominio/predio";
import type { Lienzo3D } from "./lienzo-3d";
import { enEscena, lugarDe, mallasDePiezas } from "./mallas-3d";

/** Medidas del paisaje, en veces su escala. */
const RADIO_SUELO = 10;
const RADIO_CIELO = 11;
const NIEBLA = { cerca: 2.6, lejos: 13 };
/** Cuánto se corre la mirada del centro, contra la diagonal del predio. */
const CORRIMIENTO = 0.42;
/** Lo más bajo que mira la cámara: no llega a quedar entre los árboles. */
const ANGULO_MAS_BAJO = THREE.MathUtils.degToRad(80);
const ESTRELLAS = 700;

/** Una cúpula que va del color del horizonte al del cielo alto. */
function cupula() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { horizonte: { value: new THREE.Color() }, alto: { value: new THREE.Color() } },
    vertexShader: `
      varying float vAltura;
      void main() {
        vAltura = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 horizonte;
      uniform vec3 alto;
      varying float vAltura;
      void main() {
        gl_FragColor = vec4(mix(horizonte, alto, smoothstep(0.02, 0.5, vAltura)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const malla = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
  malla.renderOrder = -1;
  return { malla, material };
}

/** Estrellas repartidas parejo por encima del horizonte, siempre en el mismo lugar. */
function estrellas() {
  const puntos: THREE.Vector3[] = [];
  const AUREO = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < ESTRELLAS; i++) {
    const y = 0.08 + 0.9 * ((i * 0.618034) % 1);
    const radio = Math.sqrt(1 - y * y);
    const vuelta = i * i * AUREO;
    puntos.push(new THREE.Vector3(radio * Math.cos(vuelta), y, radio * Math.sin(vuelta)));
  }
  return new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(puntos),
    new THREE.PointsMaterial({ color: "#dfe8ff", size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false }),
  );
}

/** Arma el paisaje alrededor del área y le pone límites a la cámara. Devuelve también los faroles de la calle. */
export function montarEntorno(
  lienzo: Lienzo3D,
  area: readonly Punto[],
): { centro: THREE.Vector3; tamano: number; luces: Luz[] } {
  const { escena, camara, controles, terreno, materiales } = lienzo;
  const { partes, luces, tamano, escala, ...entorno } = entornoDelPredio(area);
  const centro = enEscena(entorno.centro);
  lienzo.abarcar(centro, tamano);

  escena.add(
    ...mallasDePiezas(
      partes.map(({ piezas, posicion, rotacion }) => ({ piezas, lugar: lugarDe(posicion, rotacion) })),
      materiales,
    ),
  );
  terreno.position.y = -BAJO_EL_ENTORNO * escala;
  terreno.scale.setScalar(2 * RADIO_SUELO * escala);
  const niebla = escena.fog as THREE.Fog;
  niebla.near = NIEBLA.cerca * escala;
  niebla.far = NIEBLA.lejos * escala;
  camara.far = 2 * RADIO_CIELO * escala;
  camara.updateProjectionMatrix();

  const cielo = cupula();
  const conEstrellas = estrellas();
  for (const objeto of [cielo.malla, conEstrellas]) {
    objeto.position.copy(centro);
    objeto.scale.setScalar(RADIO_CIELO * escala);
  }
  escena.add(cielo.malla, conEstrellas);
  lienzo.alAmbientar(({ fondo, alto, noche }) => {
    cielo.material.uniforms.horizonte.value.set(fondo);
    cielo.material.uniforms.alto.value.set(alto);
    conEstrellas.visible = noche;
  });

  // Correrse de lado va por el piso y no pasa del predio.
  controles.screenSpacePanning = false;
  controles.cursor.copy(centro);
  controles.maxTargetRadius = tamano * CORRIMIENTO;
  controles.maxPolarAngle = ANGULO_MAS_BAJO;
  return { centro, tamano, luces };
}
