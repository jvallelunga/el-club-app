// Genera los íconos de la app a partir del escudo (public/marca/logo-icon.svg).
// Se corre a mano cuando cambia el escudo: node scripts/generar-iconos.mjs
// `sharp` viene con Next.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import sharp from "sharp";

const NARANJA = "#FF8C42";
const svg = await readFile("public/marca/logo-icon.svg", "utf8");
const escudo = svg.match(/<path[^>]*\/>/)?.[0];
if (!escudo) throw new Error("No se encontró el escudo en logo-icon.svg");

/** Fondo hasta el borde y opaco: iOS y Android le dan ellos la forma. */
function cuadrado(escala) {
  const margen = (1000 * (1 - escala)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
    <rect width="1000" height="1000" fill="${NARANJA}"/>
    <g transform="translate(${margen} ${margen}) scale(${escala})">${escudo}</g>
  </svg>`;
}

const png = (fuente, lado) =>
  sharp(Buffer.from(fuente), { density: (72 * lado) / 1000 * 4 })
    .resize(lado, lado)
    .png({ compressionLevel: 9 });

const opaco = (fuente, lado) => png(fuente, lado).flatten({ background: NARANJA }).toBuffer();
const redondeado = (lado) => png(svg, lado).toBuffer();

/** Un .ico con los PNG adentro: encabezado, una entrada de 16 bytes por tamaño y los datos. */
async function ico(lados) {
  const imagenes = await Promise.all(lados.map(redondeado));
  const encabezado = Buffer.alloc(6 + 16 * lados.length);
  encabezado.writeUInt16LE(1, 2);
  encabezado.writeUInt16LE(lados.length, 4);
  let desde = encabezado.length;
  imagenes.forEach((imagen, i) => {
    const entrada = 6 + 16 * i;
    encabezado.writeUInt8(lados[i], entrada);
    encabezado.writeUInt8(lados[i], entrada + 1);
    encabezado.writeUInt16LE(1, entrada + 4);
    encabezado.writeUInt16LE(32, entrada + 6);
    encabezado.writeUInt32LE(imagen.length, entrada + 8);
    encabezado.writeUInt32LE(desde, entrada + 12);
    desde += imagen.length;
  });
  return Buffer.concat([encabezado, ...imagenes]);
}

await mkdir("public/iconos", { recursive: true });
await Promise.all([
  // En la raíz: iOS también lo busca ahí por su cuenta.
  opaco(cuadrado(1), 180).then((b) => writeFile("public/apple-touch-icon.png", b)),
  redondeado(192).then((b) => writeFile("public/iconos/icono-192.png", b)),
  redondeado(512).then((b) => writeFile("public/iconos/icono-512.png", b)),
  // Android recorta hasta un círculo del 80 %: el escudo va más chico para entrar.
  opaco(cuadrado(0.85), 512).then((b) => writeFile("public/iconos/icono-maskable-512.png", b)),
  ico([16, 32, 48]).then((b) => writeFile("src/app/favicon.ico", b)),
]);
