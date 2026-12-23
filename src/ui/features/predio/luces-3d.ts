/**
 * La luz de las luminarias del predio, de noche (#239). No son luces de
 * three.js, que cuestan una por una en cada cuadro: lo que iluminan se pinta
 * una vez en una textura vista desde arriba y los materiales la suman
 * (Materiales3D.iluminar). Cada foco lleva además un halo.
 */

import * as THREE from "three";
import type { Luz } from "@/dominio/piezas-3d";
import type { Lienzo3D } from "./lienzo-3d";
import { enEscena } from "./mallas-3d";

const LADO_MAXIMO = 2048;
/** Detalle de la textura, en puntos por metro. */
const DETALLE = 3;

const COLOR: Record<Luz["tipo"], { color: string; fuerza: number; halo: number }> = {
  reflector: { color: "255, 246, 224", fuerza: 0.72, halo: 13 },
  farol: { color: "255, 205, 135", fuerza: 0.7, halo: 6 },
};

function resplandor(ctx: CanvasRenderingContext2D, x: number, y: number, radio: number, color: string, fuerza: number) {
  const degrade = ctx.createRadialGradient(x, y, 0, x, y, radio);
  for (const [donde, parte] of [[0, 1], [0.35, 0.8], [0.7, 0.3], [1, 0]]) {
    degrade.addColorStop(donde, `rgba(${color}, ${fuerza * parte})`);
  }
  ctx.fillStyle = degrade;
  ctx.fillRect(x - radio, y - radio, 2 * radio, 2 * radio);
}

function mapaDeLuz(luces: readonly Luz[]) {
  const zona = new THREE.Box2();
  for (const { centro, alcance } of luces) {
    const { x, z } = enEscena(centro);
    zona.expandByPoint(new THREE.Vector2(x - alcance, z - alcance));
    zona.expandByPoint(new THREE.Vector2(x + alcance, z + alcance));
  }
  const medida = zona.getSize(new THREE.Vector2());
  const detalle = Math.min(DETALLE, LADO_MAXIMO / Math.max(medida.x, medida.y));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.ceil(medida.x * detalle);
  lienzo.height = Math.ceil(medida.y * detalle);
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.globalCompositeOperation = "lighter";
  for (const { tipo, centro, alcance } of luces) {
    const { x, z } = enEscena(centro);
    const { color, fuerza } = COLOR[tipo];
    resplandor(ctx, (x - zona.min.x) * detalle, (z - zona.min.y) * detalle, alcance * detalle, color, fuerza);
  }
  return {
    textura: new THREE.CanvasTexture(lienzo),
    zona: new THREE.Vector4(zona.min.x, zona.min.y, medida.x, medida.y),
  };
}

function texturaDeHalo(color: string): THREE.CanvasTexture {
  const lienzo = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const ctx = lienzo.getContext("2d")!;
  resplandor(ctx, 32, 32, 9, color, 0.9);
  resplandor(ctx, 32, 32, 32, color, 0.35);
  return new THREE.CanvasTexture(lienzo);
}

export function montarLuces(lienzo: Lienzo3D, luces: readonly Luz[]): void {
  if (luces.length === 0) return;
  const mapa = mapaDeLuz(luces);
  const halos = (["reflector", "farol"] as const).flatMap((tipo) => {
    const focos = luces.filter((luz) => luz.tipo === tipo);
    if (focos.length === 0) return [];
    const { color, halo } = COLOR[tipo];
    return new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(focos.map(({ posicion, alto }) => enEscena(posicion, alto))),
      new THREE.PointsMaterial({
        map: texturaDeHalo(color),
        size: halo,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  });
  lienzo.escena.add(...halos);
  lienzo.alAmbientar(({ noche }) => {
    lienzo.materiales.iluminar(noche ? mapa : null);
    for (const halo of halos) halo.visible = noche;
  });
  lienzo.alDesmontar(() => {
    mapa.textura.dispose();
    for (const halo of halos) halo.material.map?.dispose();
  });
}
