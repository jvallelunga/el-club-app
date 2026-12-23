"use client";

/**
 * Visor 3D del predio, de solo lectura (#44, variante D del mock).
 *
 * Piso de pasto estilizado (sin foto satelital), rodeado por un entorno
 * inventado (#239, entorno-3d.ts) del que la cámara no puede salir, y cada instalación ubicada,
 * cada elemento de referencia (#46), cada camino o valla (#47: siguen sus
 * puntos) y cada elemento personalizado del club (#240), armados con sus
 * piezas (src/dominio/piezas-3d.ts). Se orbita y se hace zoom.
 *
 * Se ve de día o de noche. De noche se prenden las ventanas y las luminarias.
 *
 * Lo que entra en la leyenda lleva su número encima (#45). Solo eso se puede
 * tocar: el número o el elemento. Lo demás es decorado.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { piezas3DDeElemento } from "@/dominio/elemento-personalizado";
import {
  PALETA_3D,
  luzDeReferencia,
  piezasDeInstalacion,
  piezasDeLinea,
  piezasDeReferencia,
  type Pieza,
} from "@/dominio/piezas-3d";
import { puntoMedioDeLinea, type Punto } from "@/dominio/predio";
import type { PredioEnVisor } from "@/dominio/predio-3d";
import { montarEntorno } from "./entorno-3d";
import { montarLienzo, type Lienzo3D, type Momento } from "./lienzo-3d";
import { montarLuces } from "./luces-3d";
import { enEscena, lugarDe, mallasDePiezas } from "./mallas-3d";

/** Más claro que el pasto de las canchas, para que se recorten. */
const PASTO_DEL_PREDIO = "#b3c99b";

/** Cuánto se puede alejar la cámara, contra la distancia en que entra todo el predio. */
const AIRE_AL_ALEJARSE = 1.15;

/** Altura del número sobre lo más alto del elemento, en metros. */
const ALTURA_NUMERO = 4;

/** El número de la leyenda sobre un elemento: un botón que se puede tocar. */
function botonNumero(
  id: string,
  numero: number,
  nombre: string,
  onTocar: () => void,
): HTMLButtonElement {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.dataset.numeroDe = id;
  boton.textContent = String(numero);
  boton.title = nombre;
  boton.setAttribute("aria-label", `${numero}. ${nombre}`);
  boton.className =
    "pointer-events-auto flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-foreground text-[13px] font-bold text-background shadow-md data-[elegido=true]:bg-primary data-[elegido=true]:text-primary-foreground";
  boton.addEventListener("click", (evento) => {
    evento.stopPropagation();
    onTocar();
  });
  return boton;
}

type Elemento = {
  id: string;
  nombre: string;
  numero: number | null;
  piezas: Pieza[];
  lugar: THREE.Matrix4;
  /** Dónde va el número, si no es sobre el centro (un camino en L). */
  ancla?: Punto;
};

function elementosDe(predio: PredioEnVisor): Elemento[] {
  return [
    ...predio.instalaciones.map((i) => ({
      ...i,
      piezas: piezasDeInstalacion(i.tipo, i.medidas),
      lugar: lugarDe(i.posicion, i.rotacion),
    })),
    ...predio.referencias.map((r) => ({
      ...r,
      piezas: piezasDeReferencia(r.tipo, r.medidas),
      lugar: lugarDe(r.posicion, r.rotacion),
    })),
    ...predio.personalizados.map((p) => ({
      ...p,
      piezas: piezas3DDeElemento(p.piezas),
      lugar: lugarDe(p.posicion, p.rotacion, p.escala),
    })),
    // Los caminos y las vallas ya traen sus piezas en la escena (#47).
    ...predio.lineas.map((l) => ({
      ...l,
      piezas: piezasDeLinea(l.tipo, l.puntos, l.medidas),
      lugar: new THREE.Matrix4(),
      ancla: puntoMedioDeLinea(l.puntos),
    })),
  ];
}

/** Arma la escena y encuadra la cámara. Devuelve los grupos que se pueden tocar. */
function armarEscena(lienzo: Lienzo3D, predio: PredioEnVisor, onTocar: (id: string) => void) {
  const { escena, controles, materiales } = lienzo;
  const { centro, tamano, luces } = montarEntorno(lienzo, predio.area);
  montarLuces(lienzo, [...luces, ...predio.referencias.flatMap((r) => luzDeReferencia(r) ?? [])]);

  const forma = new THREE.Shape(predio.area.map(([e, n]) => new THREE.Vector2(e, n)));
  const area = new THREE.Mesh(new THREE.ShapeGeometry(forma), materiales.de(PASTO_DEL_PREDIO));
  area.rotation.x = -Math.PI / 2;
  area.receiveShadow = true;

  const borde = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(predio.area.map((p) => enEscena(p, 0.05))),
    materiales.deLinea(PALETA_3D.cal),
  );
  escena.add(area, borde);

  const elementos = elementosDe(predio);
  // Lo que no se toca va todo junto: menos mallas para dibujar al orbitar.
  const fijas = mallasDePiezas(elementos.filter((e) => e.numero === null), materiales);
  if (fijas.length > 0) escena.add(...fijas);

  const tocables: THREE.Object3D[] = [];
  for (const elemento of elementos) {
    if (elemento.numero === null) continue;
    const grupo = new THREE.Group();
    grupo.name = elemento.nombre;
    grupo.userData.id = elemento.id;
    grupo.add(...mallasDePiezas([elemento], materiales));
    escena.add(grupo);
    tocables.push(grupo);

    const marca = new CSS2DObject(
      botonNumero(elemento.id, elemento.numero, elemento.nombre, () => onTocar(elemento.id)),
    );
    const ocupa = new THREE.Box3().setFromObject(grupo);
    const arriba = elemento.ancla ? enEscena(elemento.ancla) : ocupa.getCenter(new THREE.Vector3());
    marca.position.set(arriba.x, ocupa.max.y + ALTURA_NUMERO, arriba.z);
    escena.add(marca);
  }

  controles.minDistance = 12;
  // Desde el sureste, en diagonal y no muy alto: entran todo el predio y las montañas del fondo.
  lienzo.encuadrar({
    centro,
    desde: new THREE.Vector3(0.38, 0.22, 0.66),
    puntos: predio.area.map((p) => enEscena(p)),
  });
  // Hasta donde entra el predio y un poco más: nunca se ve dónde termina el entorno.
  controles.maxDistance = Math.max(lienzo.camara.position.distanceTo(centro) * AIRE_AL_ALEJARSE, tamano);

  return tocables;
}

export function VisorPredio({
  predio,
  etiqueta,
  seleccion = null,
  onElegir,
  momento = "dia",
  className = "",
}: {
  predio: PredioEnVisor;
  /** Para lectores de pantalla, por ejemplo «Predio 3D de la sede Los Cardos». */
  etiqueta: string;
  /** El elemento con número elegido, que se marca con el color del club. */
  seleccion?: string | null;
  /** Al tocar algo con número (su id) o el resto del predio (null). */
  onElegir?: (id: string | null) => void;
  momento?: Momento;
  className?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const lienzoActual = useRef<Lienzo3D | null>(null);
  const [sinWebGL, setSinWebGL] = useState(false);
  // La escena se arma con el predio; el aviso al elegir puede cambiar sin rearmarla.
  const elegir = useRef(onElegir);
  useLayoutEffect(() => {
    elegir.current = onElegir;
  });

  useEffect(() => {
    const cont = contenedor.current;
    if (!cont) return;

    const lienzo = montarLienzo(cont);
    if (!lienzo) {
      setSinWebGL(true);
      return;
    }
    const tocables = armarEscena(lienzo, predio, (id) => elegir.current?.(id));
    lienzo.alTocar(
      () => tocables,
      (objeto) => elegir.current?.((objeto?.parent?.userData.id as string | undefined) ?? null),
    );
    lienzoActual.current = lienzo;
    return () => {
      lienzoActual.current = null;
      lienzo.desmontar();
    };
  }, [predio]);

  // El día y la noche cambian la luz sin mover la cámara.
  useEffect(() => {
    lienzoActual.current?.ponerMomento(momento);
  }, [momento, predio]);

  // El número elegido se marca sin rearmar la escena.
  useEffect(() => {
    const botones = contenedor.current?.querySelectorAll<HTMLElement>("[data-numero-de]") ?? [];
    for (const boton of botones) {
      boton.setAttribute("data-elegido", String(boton.dataset.numeroDe === seleccion));
    }
  }, [seleccion, predio]);

  return (
    <div
      ref={contenedor}
      // Con números, adentro hay botones: un «img» los escondería.
      role={predio.leyenda.length > 0 ? "group" : "img"}
      aria-label={etiqueta}
      className={`relative overflow-hidden ${className}`}
    >
      {sinWebGL ? (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Este navegador no puede mostrar el predio en 3D.
        </p>
      ) : null}
    </div>
  );
}
