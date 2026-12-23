"use client";

/**
 * El lienzo del editor de elementos personalizados (#240): las piezas sobre
 * una grilla de 1 m, con la elegida recuadrada. Se orbita, se hace zoom, se
 * vuelve a la vista inicial y se toca una pieza para elegirla.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { piezas3DDePieza, type PiezaPersonalizada } from "@/dominio/elemento-personalizado";
import { Button } from "@/ui/nativos/button";
import { COLOR_TINTA, montarLienzo, type Lienzo3D } from "./lienzo-3d";
import { liberarMallas, mallasDePiezas } from "./mallas-3d";

export type PiezaEnEditor = PiezaPersonalizada & { id: string };

/** Lo mínimo que se muestra alrededor del centro, en metros. */
const LADO_MINIMO = 12;
/** A cuánto de la pieza más adelantada va el letrero «Frente». */
const AIRE_DEL_FRENTE = 1.5;
const ZOOM = 1.25;

type Escena = {
  lienzo: Lienzo3D;
  piezas: Map<string, { pieza: PiezaEnEditor; grupo: THREE.Group }>;
  recuadro: THREE.LineSegments | null;
  piso: THREE.Group;
  ladoDelPiso: number;
  /** El letrero de qué lado queda el frente. */
  frente: CSS2DObject;
};

/** La grilla de 1 m, con los ejes más marcados. */
function dibujarPiso(escena: Escena, lado: number) {
  const { lienzo, piso } = escena;
  if (escena.ladoDelPiso === lado) return;
  escena.ladoDelPiso = lado;
  liberarMallas(piso, lienzo.materiales);
  piso.clear();
  const medio = lado / 2;
  const [finas, ejes]: [THREE.Vector3[], THREE.Vector3[]] = [[], []];
  for (let i = -medio; i <= medio; i++) {
    (i === 0 ? ejes : finas).push(
      new THREE.Vector3(i, 0, -medio),
      new THREE.Vector3(i, 0, medio),
      new THREE.Vector3(-medio, 0, i),
      new THREE.Vector3(medio, 0, i),
    );
  }
  const lineas = (puntos: THREE.Vector3[], opacidad: number) =>
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(puntos),
      lienzo.materiales.deLinea(COLOR_TINTA, opacidad),
    );
  piso.add(lineas(finas, 0.12), lineas(ejes, 0.4));
}

function letreroDelFrente(): CSS2DObject {
  const letrero = document.createElement("span");
  letrero.textContent = "Frente";
  letrero.className = "rounded-sm bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground";
  return new CSS2DObject(letrero);
}

/** Lo que ocupan las piezas, con un mínimo para que una sola no llene el lienzo. */
function espacioDe({ piezas }: Escena): THREE.Box3 {
  const caja = new THREE.Box3(new THREE.Vector3(-2.5, 0, -2.5), new THREE.Vector3(2.5, 2.5, 2.5));
  for (const { grupo } of piezas.values()) caja.expandByObject(grupo);
  return caja;
}

function encuadrar(escena: Escena) {
  const { min, max } = espacioDe(escena);
  const esquinas = [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
  );
  escena.lienzo.encuadrar({
    centro: new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5),
    desde: new THREE.Vector3(0.42, 0.38, 0.95),
    puntos: [...esquinas, escena.frente.position],
  });
}

function actualizarPiezas(escena: Escena, piezas: readonly PiezaEnEditor[]) {
  const { lienzo } = escena;
  const ahora = new Map(piezas.map((p) => [p.id, p]));
  for (const [id, { pieza, grupo }] of escena.piezas) {
    if (ahora.get(id) === pieza) continue;
    liberarMallas(grupo, lienzo.materiales);
    grupo.removeFromParent();
    escena.piezas.delete(id);
  }
  for (const pieza of piezas) {
    if (escena.piezas.has(pieza.id)) continue;
    const grupo = new THREE.Group();
    grupo.userData.id = pieza.id;
    grupo.add(...mallasDePiezas([{ piezas: piezas3DDePieza(pieza) }], lienzo.materiales));
    lienzo.escena.add(grupo);
    escena.piezas.set(pieza.id, { pieza, grupo });
  }

  const { min, max } = espacioDe(escena);
  const lejos = Math.max(-min.x, max.x, -min.z, max.z, max.y / 2);
  const lado = Math.max(LADO_MINIMO, 2 * Math.ceil(lejos + 2));
  dibujarPiso(escena, lado);
  escena.frente.position.set(0, 0, max.z + AIRE_DEL_FRENTE);
  lienzo.abarcar(new THREE.Vector3(), lado * 1.6);
  // El suelo va justo abajo de la grilla: las piezas se apoyan en él.
  lienzo.terreno.position.y = -0.01;
}

/** Las aristas de la caja de la pieza elegida, por encima de todo. */
function recuadrar(escena: Escena, pieza: PiezaEnEditor | undefined) {
  const { lienzo } = escena;
  if (escena.recuadro) {
    liberarMallas(escena.recuadro, lienzo.materiales);
    escena.recuadro.removeFromParent();
    escena.recuadro = null;
  }
  if (pieza) {
    const AIRE = 0.06;
    const caja = new THREE.BoxGeometry(pieza.ancho + AIRE, pieza.alto + AIRE, pieza.profundidad + AIRE);
    const recuadro = new THREE.LineSegments(new THREE.EdgesGeometry(caja), lienzo.materiales.deLinea(COLOR_TINTA));
    caja.dispose();
    recuadro.position.set(pieza.x, pieza.y + pieza.alto / 2, pieza.z);
    recuadro.rotation.y = -THREE.MathUtils.degToRad(pieza.rotacion);
    lienzo.escena.add(recuadro);
    escena.recuadro = recuadro;
  }
  lienzo.redibujar();
}

export function LienzoElemento({
  piezas,
  seleccion,
  onElegir,
  className = "",
}: {
  piezas: readonly PiezaEnEditor[];
  seleccion: string | null;
  /** Al tocar una pieza (su id) o el resto (null). */
  onElegir: (id: string | null) => void;
  className?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const [sinWebGL, setSinWebGL] = useState(false);
  const elegir = useRef(onElegir);
  useLayoutEffect(() => {
    elegir.current = onElegir;
  });

  useEffect(() => {
    const lienzo = contenedor.current && montarLienzo(contenedor.current);
    if (!lienzo) {
      setSinWebGL(true);
      return;
    }
    const piso = new THREE.Group();
    const frente = letreroDelFrente();
    lienzo.escena.add(piso, frente);
    lienzo.controles.minDistance = 2;
    const nueva: Escena = { lienzo, piezas: new Map(), recuadro: null, piso, ladoDelPiso: 0, frente };
    escena.current = nueva;
    lienzo.alTocar(
      () => [...nueva.piezas.values()].map(({ grupo }) => grupo),
      (objeto) => elegir.current((objeto?.parent?.userData.id as string | undefined) ?? null),
    );
    return () => {
      escena.current = null;
      lienzo.desmontar();
    };
  }, []);

  // La cámara se acomoda sola una vez; después la maneja quien edita.
  const encuadrada = useRef<Escena | null>(null);
  useEffect(() => {
    if (!escena.current) return;
    actualizarPiezas(escena.current, piezas);
    if (encuadrada.current === escena.current) return;
    encuadrada.current = escena.current;
    encuadrar(escena.current);
  }, [piezas]);

  useEffect(() => {
    if (escena.current) recuadrar(escena.current, piezas.find((p) => p.id === seleccion));
  }, [piezas, seleccion]);

  const controles = [
    { etiqueta: "Acercar", icono: Plus, accion: (e: Escena) => e.lienzo.acercar(1 / ZOOM) },
    { etiqueta: "Alejar", icono: Minus, accion: (e: Escena) => e.lienzo.acercar(ZOOM) },
    { etiqueta: "Volver a la vista inicial", icono: RotateCcw, accion: encuadrar },
  ];

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={contenedor} role="img" aria-label="Vista 3D del elemento" className="absolute inset-0 cursor-grab" />
      {sinWebGL ? (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Este navegador no puede mostrar el elemento en 3D.
        </p>
      ) : (
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          {controles.map(({ etiqueta, icono: Icono, accion }) => (
            <Button
              key={etiqueta}
              type="button"
              variant="outline"
              size="icon-lg"
              title={etiqueta}
              aria-label={etiqueta}
              onClick={() => escena.current && accion(escena.current)}
            >
              <Icono />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
