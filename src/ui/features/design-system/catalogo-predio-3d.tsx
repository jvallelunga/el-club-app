"use client";

import { useState } from "react";
import { piezaNueva, type ElementoPersonalizado } from "@/dominio/elemento-personalizado";
import { predioParaVisor } from "@/dominio/predio-3d";
import type { DatosPredio } from "@/dominio/predio";
import {
  esClaveTipoInstalacion,
  medidasPorDefecto,
  TIPOS_INSTALACION,
  type ClaveTipoInstalacion,
} from "@/dominio/tipos-instalacion";
import { medidasPorDefectoDeReferencia, type ClaveTipoReferencia } from "@/dominio/tipos-referencia";
import { Select } from "@/ui/nativos/select";
import { BloquePredio } from "@/ui/features/predio/bloque-predio";
import { conId, PiezasDelElemento } from "@/ui/features/predio/editor-elemento";
import { SeccionElementos } from "@/ui/features/predio/seccion-elementos";
import { VistaPreviaInstalacion } from "@/ui/features/predio/vista-previa-instalacion";

const INSTALACIONES = [
  { id: "rugby", tipo: "cancha_rugby", nombre: "Cancha 1", posicion: [80, 105], rotacion: 0 },
  { id: "futbol", tipo: "cancha_futbol", nombre: "Cancha 2", posicion: [215, 105], rotacion: 90 },
  { id: "hockey", tipo: "cancha_hockey", nombre: "Cancha de hockey", posicion: [65, 33], rotacion: 0 },
  { id: "tenis", tipo: "cancha_tenis", nombre: "Tenis", posicion: [140, 40], rotacion: 90 },
  { id: "house", tipo: "house", nombre: "House", posicion: [190, 28], rotacion: 0 },
  { id: "pileta", tipo: "pileta", nombre: "Pileta", posicion: [228, 28], rotacion: 90 },
  { id: "gym", tipo: "gym", nombre: "Gym", posicion: [262, 60], rotacion: -90 },
  { id: "vestuario", tipo: "vestuario", nombre: "Vestuarios", posicion: [163, 62], rotacion: 0 },
  { id: "quincho", tipo: "quincho", nombre: "Quincho", posicion: [262, 25], rotacion: 0 },
  { id: "salon", tipo: "salon", nombre: "Salón", posicion: [262, 105], rotacion: -90 },
] as const satisfies readonly {
  id: string;
  tipo: ClaveTipoInstalacion;
  nombre: string;
  posicion: [number, number];
  rotacion: number;
}[];

const REFERENCIAS: [ClaveTipoReferencia, number, number, number][] = [
  ["tribuna", 80, 149, 0],
  ["gradas", 173, 110, 90],
  ["bebedero", 148, 80, 0],
  ["piedra", 176, 48, 0],
  ["piedra", 179, 49, 40],
  ...[8, 24, 40, 120, 136, 152].map((x): [ClaveTipoReferencia, number, number, number] => ["arbol", x, 152, x]),
  ...[40, 60, 82, 128, 146].map((y): [ClaveTipoReferencia, number, number, number] => ["arbol", 279, y, y]),
  // Cuatro torres para la cancha de rugby y dos para la de fútbol, y los faroles del camino.
  ["torre_luces", 45, 145, 0],
  ["torre_luces", 112, 145, 0],
  ["torre_luces", 45, 65.5, 180],
  ["torre_luces", 112, 65.5, 180],
  ["torre_luces", 176, 90, 270],
  ["torre_luces", 176, 130, 270],
  ...[[152, 25], [152, 45], [152, 66], [172, 78], [200, 78], [228, 78], [186, 9], [194, 9]].map(
    ([x, y]): [ClaveTipoReferencia, number, number, number] => ["farol", x, y, 0],
  ),
  ["arbol", 210, 12, 20],
  ["arbol", 172, 12, 70],
];

const ELEMENTOS: ElementoPersonalizado[] = [
  {
    id: "entrada",
    nombre: "Arco de entrada",
    piezas: [
      { ...piezaNueva("arco"), ancho: 10, alto: 5.5, profundidad: 1, texto: "Bienvenidos", color: "club" },
      { ...piezaNueva("caja"), x: -7.5, ancho: 5, alto: 1.5 },
      { ...piezaNueva("caja"), x: 7.5, ancho: 5, alto: 1.5 },
    ],
  },
];

const PREDIO: DatosPredio = {
  origen: { lat: -37.3, lng: -59.1 },
  area: [[0, 0], [285, 0], [285, 160], [0, 160]],
  instalaciones: INSTALACIONES.map(({ id, tipo, posicion, rotacion }, i) => ({
    instalacionId: id,
    posicion: [...posicion],
    rotacion,
    medidas: medidasPorDefecto(tipo),
    descripcion: null,
    ordenLeyenda: i < 5 ? i + 1 : null,
  })),
  referencias: REFERENCIAS.map(([tipo, este, norte, rotacion], i) => ({
    id: `referencia-${i}`,
    tipo,
    nombre: null,
    posicion: [este, norte],
    rotacion,
    medidas: medidasPorDefectoDeReferencia(tipo),
    descripcion: null,
    ordenLeyenda: null,
  })),
  lineas: [
    {
      id: "camino",
      tipo: "camino",
      nombre: null,
      puntos: [[190, 0], [190, 12], [155, 12], [155, 75], [250, 75]],
      medidas: { ancho: 3 },
      descripcion: null,
      ordenLeyenda: null,
    },
    {
      id: "valla",
      tipo: "valla",
      nombre: null,
      puntos: [[15, 67], [145, 67]],
      medidas: { alto: 1.1 },
      descripcion: null,
      ordenLeyenda: null,
    },
  ],
  personalizados: [
    { id: "entrada-1", elementoId: "entrada", posicion: [190, 4], rotacion: 0, escala: 1.3, descripcion: null, ordenLeyenda: 6 },
  ],
};

/** El predio 3D (#239), su vista previa y el editor de elementos personalizados (#240). */
export function CatalogoPredio3D() {
  const [tipo, setTipo] = useState<ClaveTipoInstalacion>("house");
  const [visor] = useState(() => predioParaVisor(PREDIO, INSTALACIONES, ELEMENTOS));
  const [piezas, setPiezas] = useState(() => conId(ELEMENTOS[0].piezas));
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl uppercase">Predio 3D</h2>
      <p className="text-sm text-muted-foreground">
        Volúmenes limpios y mate para lo construido; facetado solo para árboles y piedras. Los
        detalles van con el color principal del club que se está mirando.
      </p>
      {visor ? <BloquePredio predio={visor} sedeNombre="Predio" /> : null}
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
        <Select
          aria-label="Tipo de instalación"
          value={tipo}
          onChange={(evento) => {
            if (esClaveTipoInstalacion(evento.target.value)) setTipo(evento.target.value);
          }}
        >
          {TIPOS_INSTALACION.map(({ clave, nombre }) => (
            <option key={clave} value={clave}>
              {nombre}
            </option>
          ))}
        </Select>
        <VistaPreviaInstalacion tipo={tipo} />
      </div>
      <h3 className="text-lg font-medium">Elementos personalizados</h3>
      <p className="text-sm text-muted-foreground">
        El Super Admin arma lo propio de un club con seis piezas simples. En el predio de arriba, el
        arco de entrada está puesto con su número. Este no guarda.
      </p>
      <SeccionElementos elementos={ELEMENTOS} hrefElementos="/design-system#elementos" />
      <PiezasDelElemento piezas={piezas} onCambio={setPiezas} />
    </section>
  );
}
