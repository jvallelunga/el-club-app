/**
 * Lo que necesita el visor 3D del predio (#44): cuándo se muestra y qué trae.
 * Las piezas con las que se dibuja cada cosa están en piezas-3d.ts.
 */

import type { ElementoPersonalizado } from "./elemento-personalizado";
import { numerosDeLeyenda } from "./leyenda";
import {
  elementosEnLeyenda,
  type DatosPredio,
  type InstalacionDeLaSede,
  type InstalacionUbicada,
  type LineaUbicada,
  type PersonalizadoUbicado,
  type Punto,
  type ReferenciaUbicada,
} from "./predio";
import {
  medidasPorDefecto,
  tipoInstalacion,
  type ClaveTipoInstalacion,
} from "./tipos-instalacion";
import {
  esClaveTipoLinea,
  tipoLinea,
  tipoReferencia,
  type ClaveTipoLinea,
  type ClaveTipoReferencia,
} from "./tipos-referencia";

/**
 * Un predio está armado si tiene área y al menos una instalación ubicada.
 * Solo un predio armado se muestra en el club.
 */
export function predioArmado(predio: DatosPredio | null): boolean {
  return !!predio && predio.area.length > 0 && predio.instalaciones.length > 0;
}

/** Una instalación ubicada, con lo que el visor necesita para dibujarla. */
export type InstalacionEnVisor = InstalacionDeLaSede &
  Pick<InstalacionUbicada, "posicion" | "rotacion" | "medidas" | "descripcion"> & {
    /** Su número en la leyenda, o null: sin número no se puede tocar. */
    numero: number | null;
  };

/** Un elemento de referencia ubicado, con lo que el visor necesita para dibujarlo. */
export type ReferenciaEnVisor = Pick<
  ReferenciaUbicada,
  "id" | "tipo" | "posicion" | "rotacion" | "medidas" | "descripcion"
> & {
  /** Su nombre propio o, si no tiene, el de su tipo («Gradas»). */
  nombre: string;
  /** Su número en la leyenda, o null: sin número no se puede tocar. */
  numero: number | null;
};

/** Un camino o una valla, con lo que el visor necesita para dibujarlo. */
export type LineaEnVisor = Pick<LineaUbicada, "id" | "tipo" | "puntos" | "medidas" | "descripcion"> & {
  /** Su nombre propio o, si no tiene, el de su tipo («Camino»). */
  nombre: string;
  /** Su número en la leyenda, o null: sin número no se puede tocar. */
  numero: number | null;
};

/** Un elemento personalizado (#240), con lo que el visor necesita para dibujarlo. */
export type PersonalizadoEnVisor = Pick<
  PersonalizadoUbicado,
  "id" | "posicion" | "rotacion" | "escala" | "descripcion"
> &
  Pick<ElementoPersonalizado, "nombre" | "piezas"> & {
    /** Su número en la leyenda, o null: sin número no se puede tocar. */
    numero: number | null;
  };

/** El nombre con el que se muestra un elemento de referencia, puntual o línea. */
export function nombreDeReferencia(referencia: {
  tipo: ClaveTipoReferencia | ClaveTipoLinea;
  nombre: string | null;
}): string {
  const { tipo, nombre } = referencia;
  return nombre ?? (esClaveTipoLinea(tipo) ? tipoLinea(tipo) : tipoReferencia(tipo)).nombre;
}

/** Una línea de la leyenda: el número, el nombre y la descripción. */
export type EntradaLeyenda = {
  /** El id de la instalación o del elemento. */
  id: string;
  numero: number;
  nombre: string;
  descripcion: string | null;
};

export type PredioEnVisor = {
  area: Punto[];
  instalaciones: InstalacionEnVisor[];
  referencias: ReferenciaEnVisor[];
  /** Los caminos y las vallas (#47). */
  lineas: LineaEnVisor[];
  personalizados: PersonalizadoEnVisor[];
  /** Lo que tiene número, en el orden de la leyenda. */
  leyenda: EntradaLeyenda[];
};

/**
 * Lo que muestra el visor, o null si no hay nada que mostrar: el predio no
 * está armado o ninguna de sus instalaciones ubicadas sigue en la sede.
 */
export function predioParaVisor(
  guardado: DatosPredio | null,
  deLaSede: readonly InstalacionDeLaSede[],
  delClub: readonly ElementoPersonalizado[],
): PredioEnVisor | null {
  if (!guardado) return null;
  const porId = new Map(deLaSede.map((i) => [i.id, i]));
  const elementos = new Map(delClub.map((e) => [e.id, e]));
  // Lo que se borró mientras se miraba el predio no se dibuja.
  const vigente = {
    ...guardado,
    instalaciones: guardado.instalaciones.filter((ubicada) => porId.has(ubicada.instalacionId)),
    personalizados: guardado.personalizados.filter((ubicado) => elementos.has(ubicado.elementoId)),
  };
  if (!predioArmado(vigente)) return null;
  // Se numera después de filtrar: lo que ya no está no deja un hueco.
  const numeros = numerosDeLeyenda(elementosEnLeyenda(vigente));
  const instalaciones = vigente.instalaciones.map(
    ({ instalacionId, posicion, rotacion, medidas, descripcion }) => ({
      ...porId.get(instalacionId)!,
      posicion,
      rotacion,
      medidas,
      descripcion,
      numero: numeros.get(instalacionId) ?? null,
    }),
  );
  const referencias = vigente.referencias.map(
    ({ id, tipo, nombre, posicion, rotacion, medidas, descripcion }) => ({
      id,
      tipo,
      nombre: nombreDeReferencia({ tipo, nombre }),
      posicion,
      rotacion,
      medidas,
      descripcion,
      numero: numeros.get(id) ?? null,
    }),
  );
  const lineas = vigente.lineas.map(({ id, tipo, nombre, puntos, medidas, descripcion }) => ({
    id,
    tipo,
    nombre: nombreDeReferencia({ tipo, nombre }),
    puntos,
    medidas,
    descripcion,
    numero: numeros.get(id) ?? null,
  }));
  const personalizados = vigente.personalizados.map(
    ({ id, elementoId, posicion, rotacion, escala, descripcion }) => {
      const { nombre, piezas } = elementos.get(elementoId)!;
      return { id, nombre, piezas, posicion, rotacion, escala, descripcion, numero: numeros.get(id) ?? null };
    },
  );
  const leyenda = [...instalaciones, ...referencias, ...lineas, ...personalizados]
    .flatMap(({ id, numero, nombre, descripcion }) =>
      numero === null ? [] : [{ id, numero, nombre, descripcion }],
    )
    .sort((a, b) => a.numero - b.numero);
  return { area: vigente.area, instalaciones, referencias, lineas, personalizados, leyenda };
}

/** Pasto que rodea a la instalación en la vista previa, en metros. */
const MARGEN_MUESTRA = 5;

/**
 * Un predio con una sola instalación de ese tipo, con sus medidas por defecto,
 * para ver cómo se va a dibujar.
 */
export function predioDeMuestra(tipo: ClaveTipoInstalacion): PredioEnVisor {
  const medidas = medidasPorDefecto(tipo);
  const x = medidas.largo / 2 + (medidas.ingoal ?? 0) + MARGEN_MUESTRA;
  const z = medidas.ancho / 2 + MARGEN_MUESTRA;
  return {
    area: [[-x, -z], [x, -z], [x, z], [-x, z]],
    instalaciones: [
      {
        id: "muestra",
        tipo,
        nombre: tipoInstalacion(tipo).nombre,
        posicion: [0, 0],
        rotacion: 0,
        medidas,
        descripcion: null,
        numero: null,
      },
    ],
    referencias: [],
    lineas: [],
    personalizados: [],
    leyenda: [],
  };
}
