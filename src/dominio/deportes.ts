/**
 * Catálogo de deportes (#73, #219): lo arma el Super Admin y habilita los
 * deportes de cada club. El deporte no tiene condición: define tipo de cancha
 * y formatos. El ícono se elige de un set en código; la base solo acepta esas
 * claves (deporte_icono_check).
 */

import { textoOpcional } from "./contacto";

/** El set de íconos, en el orden en que se ofrecen. Cada clave tiene su ícono de lucide en `ui`. */
export const ICONOS_DEPORTE = [
  { clave: "rugby", nombre: "Rugby" },
  { clave: "hockey", nombre: "Hockey" },
  { clave: "futbol", nombre: "Fútbol" },
  { clave: "voley", nombre: "Vóley" },
  { clave: "natacion", nombre: "Natación" },
  { clave: "atletismo", nombre: "Atletismo" },
  { clave: "running", nombre: "Running" },
  { clave: "ciclismo", nombre: "Ciclismo" },
  { clave: "remo", nombre: "Remo" },
  { clave: "vela", nombre: "Vela" },
  { clave: "montania", nombre: "Montaña" },
  { clave: "gimnasio", nombre: "Gimnasio" },
  { clave: "tiro", nombre: "Tiro" },
  { clave: "esgrima", nombre: "Esgrima" },
  { clave: "boxeo", nombre: "Boxeo" },
  { clave: "trofeo", nombre: "Trofeo" },
] as const;

export type ClaveIconoDeporte = (typeof ICONOS_DEPORTE)[number]["clave"];

/** El ícono de un deporte nuevo, y el que se muestra si una clave no se reconoce. */
export const ICONO_DEPORTE_POR_DEFECTO: ClaveIconoDeporte = "trofeo";

export const LARGO_MAXIMO_NOMBRE_DEPORTE = 60;
export const LARGO_MAXIMO_DESCRIPCION_DEPORTE = 280;
export const LARGO_MAXIMO_TIPO_CANCHA = 60;
export const LARGO_MAXIMO_NOMBRE_FORMATO = 60;

export function esClaveIconoDeporte(valor: string): valor is ClaveIconoDeporte {
  return ICONOS_DEPORTE.some((icono) => icono.clave === valor);
}

/** Un deporte del catálogo. `borradoEn` es null mientras no se borra (soft delete). */
export type Deporte = {
  id: string;
  nombre: string;
  icono: ClaveIconoDeporte;
  descripcion: string;
  /** Tipo de cancha del deporte. Null si el Super Admin no lo cargó. */
  tipoCancha: string | null;
  borradoEn: string | null;
};

export type DeporteInput = {
  nombre: string;
  icono: string;
  descripcion: string;
  tipoCancha: string;
};

export type ErroresDeporte = {
  nombre?: string;
  icono?: string;
  descripcion?: string;
  tipoCancha?: string;
};

export type FormatoDeporte = {
  id: string;
  deporteId: string;
  nombre: string;
  /** Null: usa el tipo de cancha del deporte. */
  tipoCancha: string | null;
  orden: number;
};

export type FormatoInput = {
  nombre: string;
  tipoCancha: string;
};

export type ErroresFormato = {
  nombre?: string;
  tipoCancha?: string;
};

function errorTipoCancha(valor: string): string | undefined {
  if (valor.trim().length > LARGO_MAXIMO_TIPO_CANCHA) {
    return `El tipo de cancha puede tener hasta ${LARGO_MAXIMO_TIPO_CANCHA} caracteres.`;
  }
  return undefined;
}

export function validarDeporte(input: DeporteInput): ErroresDeporte {
  const errores: ErroresDeporte = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné un nombre, por ejemplo «Rugby masculino».";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_DEPORTE) {
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_DEPORTE} caracteres.`;
  }
  if (!esClaveIconoDeporte(input.icono)) {
    errores.icono = "Elegí un ícono.";
  }
  if (input.descripcion.trim().length > LARGO_MAXIMO_DESCRIPCION_DEPORTE) {
    errores.descripcion = `La descripción puede tener hasta ${LARGO_MAXIMO_DESCRIPCION_DEPORTE} caracteres.`;
  }
  const tipo = errorTipoCancha(input.tipoCancha);
  if (tipo) errores.tipoCancha = tipo;
  return errores;
}

/** Solo para un input que pasó `validarDeporte`. */
export function deporteParaGuardar(input: DeporteInput): {
  nombre: string;
  icono: ClaveIconoDeporte;
  descripcion: string | null;
  tipoCancha: string | null;
} {
  if (!esClaveIconoDeporte(input.icono)) {
    throw new Error(`Ícono de deporte desconocido: ${input.icono}`);
  }
  return {
    nombre: input.nombre.trim(),
    icono: input.icono,
    descripcion: textoOpcional(input.descripcion),
    tipoCancha: textoOpcional(input.tipoCancha),
  };
}

export function validarFormato(input: FormatoInput): ErroresFormato {
  const errores: ErroresFormato = {};
  const nombre = input.nombre.trim();
  if (!nombre) {
    errores.nombre = "Poné un nombre, por ejemplo «Rugby 15».";
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_FORMATO) {
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE_FORMATO} caracteres.`;
  }
  const tipo = errorTipoCancha(input.tipoCancha);
  if (tipo) errores.tipoCancha = tipo;
  return errores;
}

export function formatoParaGuardar(input: FormatoInput): {
  nombre: string;
  tipoCancha: string | null;
} {
  return {
    nombre: input.nombre.trim(),
    tipoCancha: textoOpcional(input.tipoCancha),
  };
}

/** El tipo de cancha del formato si lo tiene; si no, el del deporte. */
export function tipoCanchaEfectivo(
  tipoCanchaDeporte: string | null,
  tipoCanchaFormato: string | null,
): string | null {
  return tipoCanchaFormato ?? tipoCanchaDeporte;
}

/** Solo el Super Admin habilita o quita deportes de un club (#219). */
export function puedeHabilitarDeportesDelClub(esSuperAdmin: boolean): boolean {
  return esSuperAdmin;
}

export const MENSAJE_SOLO_SUPER_ADMIN_HABILITA_DEPORTES =
  "Solo el Super Admin habilita o quita los deportes de un club.";

/** Cuántos clubes eligieron cada deporte, por id. Sin entrada, ninguno. */
export type ClubesPorDeporte = Record<string, number>;

/** Cuántos jugadores hay en cada deporte (todos los clubes), por id. Sin entrada, ninguno. */
export type JugadoresPorDeporte = Record<string, number>;

/** «0 clubes», «1 club», «3 clubes». */
export function textoClubes(cantidad: number): string {
  return cantidad === 1 ? "1 club" : `${cantidad} clubes`;
}

/** «0 jugadores», «1 jugador», «12 jugadores». */
export function textoCantidadJugadores(cantidad: number): string {
  return cantidad === 1 ? "1 jugador" : `${cantidad} jugadores`;
}

/** «N clubes · M jugadores» en la columna Uso del catálogo (#107). */
export function textoUsoColumna(clubes: number, jugadores: number): string {
  return `${textoClubes(clubes)} · ${textoCantidadJugadores(jugadores)}`;
}

/**
 * Confirmación al soft-delete: cuántos clubes y jugadores siguen asociados.
 * Los vínculos no se cortan (#107).
 */
export function textoUso(clubes: number, jugadores: number): string {
  const verbo = clubes === 1 ? "Lo usa" : "Lo usan";
  return `${verbo} ${textoUsoColumna(clubes, jugadores)}.`;
}

/** Los deportes activos y los borrados, cada grupo ordenado por nombre. */
export function separarBorrados(deportes: Deporte[]): {
  activos: Deporte[];
  borrados: Deporte[];
} {
  const porNombre = [...deportes].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
  );
  return {
    activos: porNombre.filter((deporte) => deporte.borradoEn === null),
    borrados: porNombre.filter((deporte) => deporte.borradoEn !== null),
  };
}

/** El deporte que abre la pantalla de detalle. Null si no está o está borrado. */
export function deporteEditable(catalogo: Deporte[], deporteId: string): Deporte | null {
  return (
    catalogo.find((deporte) => deporte.id === deporteId && deporte.borradoEn === null) ?? null
  );
}

/** Un deporte habilitado en el club. */
export type DeporteElegido = {
  deporteId: string;
  /** Archivado: no se usa para armar el año en curso (#126). */
  archivado?: boolean;
};

/**
 * Un deporte como lo ve un club: `enClub` dice si el Super Admin lo habilitó.
 * `archivado` es el deporte del club que ya tuvo plantel y se quitó.
 */
export type DeporteDelClub = Deporte & {
  enClub: boolean;
  archivado: boolean;
};

/**
 * La lista de deportes de la pantalla del club: los habilitados, y al final
 * los borrados del catálogo que el club tenía. El Admin ya no elige del
 * catálogo: solo ve los que el Super Admin habilitó.
 */
export function deportesDelClub(
  catalogo: Deporte[],
  elegidos: readonly DeporteElegido[],
): DeporteDelClub[] {
  const delClub = new Map(elegidos.map((elegido) => [elegido.deporteId, elegido]));
  const comoDelClub = (deporte: Deporte): DeporteDelClub => {
    const elegido = delClub.get(deporte.id);
    return {
      ...deporte,
      enClub: elegido !== undefined,
      archivado: elegido?.archivado ?? false,
    };
  };
  const { activos, borrados } = separarBorrados(catalogo);
  return [
    ...activos.filter((deporte) => delClub.has(deporte.id)).map(comoDelClub),
    ...borrados.filter((deporte) => delClub.has(deporte.id)).map(comoDelClub),
  ];
}

/** Deportes del catálogo que el Super Admin puede habilitar en un club. */
export function deportesParaHabilitar(
  catalogo: Deporte[],
  elegidos: readonly DeporteElegido[],
): DeporteDelClub[] {
  const delClub = new Map(elegidos.map((elegido) => [elegido.deporteId, elegido]));
  const comoDelClub = (deporte: Deporte): DeporteDelClub => {
    const elegido = delClub.get(deporte.id);
    return {
      ...deporte,
      enClub: elegido !== undefined,
      archivado: elegido?.archivado ?? false,
    };
  };
  const { activos, borrados } = separarBorrados(catalogo);
  return [
    ...activos.map(comoDelClub),
    ...borrados.filter((deporte) => delClub.has(deporte.id)).map(comoDelClub),
  ];
}
