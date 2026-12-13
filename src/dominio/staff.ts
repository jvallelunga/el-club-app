/**
 * Staff de una división (#113 / #124 / #141): puestos fijos e integrantes
 * (siempre una Persona). Los puestos viven en código (mismo criterio que
 * ADR 0001). Sin login ni permisos de app (#67).
 */

import type { Sexo } from "./condicion";
import { emailValido, normalizarEmail } from "./email";
import { MENSAJE_DOCUMENTO_EXISTENTE } from "./personas";
import {
  FOTO_TIPOS_ACEPTADOS,
  validarArchivoFoto as validarArchivoFotoSocio,
} from "./socios";

export const BUCKET_FOTOS_STAFF = "fotos-staff";

export const MENSAJE_DOCUMENTO_DE_SOCIO = MENSAJE_DOCUMENTO_EXISTENTE;

export const MENSAJE_PUESTO_INVALIDO = "Elegí un puesto de la lista.";

export const MENSAJE_ASIGNACION_REPETIDA =
  "Esa persona ya tiene ese puesto en esta división.";

const FOTO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Puesto del staff, definido en código. */
export type PuestoStaff = {
  clave: string;
  nombre: string;
};

/** En el orden en que se ofrecen. */
export const PUESTOS_STAFF = [
  { clave: "entrenador", nombre: "Entrenador" },
  { clave: "manager", nombre: "Manager" },
  { clave: "director_tecnico", nombre: "Director técnico" },
  { clave: "preparador_fisico", nombre: "Preparador físico" },
] as const satisfies readonly PuestoStaff[];

export type ClavePuestoStaff = (typeof PUESTOS_STAFF)[number]["clave"];

export const CLAVE_PUESTOS_STAFF: readonly ClavePuestoStaff[] = PUESTOS_STAFF.map(
  (puesto) => puesto.clave,
);

const PUESTO_POR_CLAVE = new Map<string, PuestoStaff>(
  PUESTOS_STAFF.map((puesto) => [puesto.clave, puesto]),
);

export function esClavePuestoStaff(valor: string): valor is ClavePuestoStaff {
  return PUESTO_POR_CLAVE.has(valor);
}

export function textoPuestoStaff(clave: ClavePuestoStaff): string {
  return PUESTO_POR_CLAVE.get(clave)!.nombre;
}

export type FichaStaffInput = {
  nombre: string;
  apellido: string;
  documento: string;
  /** ISO yyyy-mm-dd. */
  nacimiento: string;
  sexo: "" | Sexo;
  email: string;
  telefono: string;
};

export type ErroresFichaStaff = Partial<
  Record<
    "nombre" | "apellido" | "documento" | "nacimiento" | "sexo" | "email" | "telefono",
    string
  >
>;

export type FichaStaffParaGuardar = {
  nombre: string;
  apellido: string;
  documento: string;
  nacimiento: string;
  sexo: Sexo;
  email: string | null;
  telefono: string | null;
};

export type OpcionesValidarFichaStaff = {
  /** Documentos de Personas del club. */
  documentosPersonas: readonly string[];
  /** Al editar, el documento actual no cuenta como repetido. */
  documentoActual?: string;
};

export type PersonaReferencia = {
  id: string;
  documento: string;
  nombre: string;
  apellido: string;
};

/** Persona ya resuelta para una asignación. */
export type PersonaStaffResuelta = { tipo: "persona"; personaId: string };

export type AsignacionExistente = {
  puesto: ClavePuestoStaff;
  personaId: string;
};

/** Integrante del staff tal como lo muestra la lista de una división-año. */
export type IntegranteStaff = {
  id: string;
  divisionId: string;
  puesto: ClavePuestoStaff | null;
  nombreRol: string;
  desde: string;
  nombre: string;
  apellido: string;
  documento: string;
  personaId: string;
  nacimiento: string;
  sexo: Sexo;
  email: string | null;
  telefono: string | null;
  fotoUrl: string | null;
  fotoNoSePudoMostrar: boolean;
};

export type EntradaAsignacionStaff =
  | { modo: "persona"; personaId: string; puesto: string }
  | { modo: "ficha"; ficha: FichaStaffInput; puesto: string };

export type ResolucionPersonaStaff =
  | { tipo: "persona"; personaId: string }
  | { tipo: "ficha_nueva"; ficha: FichaStaffParaGuardar }
  | { tipo: "error"; error: string };

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function mismoDocumento(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

function textoOpcional(valor: string): string | null {
  const texto = valor.trim();
  return texto ? texto : null;
}

function primerError(errores: ErroresFichaStaff): string | undefined {
  return Object.values(errores).find((valor): valor is string => Boolean(valor));
}

/** Errores de la ficha (alta). Si el documento ya es de una Persona, no crea otra. */
export function validarFichaStaff(
  input: FichaStaffInput,
  opciones: OpcionesValidarFichaStaff,
): ErroresFichaStaff {
  const errores: ErroresFichaStaff = {};
  if (!input.nombre.trim()) errores.nombre = "Poné el nombre.";
  if (!input.apellido.trim()) errores.apellido = "Poné el apellido.";

  const documento = input.documento.trim();
  if (!documento) {
    errores.documento = "Poné el documento.";
  } else {
    const actual = opciones.documentoActual?.trim() ?? "";
    const esActual = actual && mismoDocumento(documento, actual);
    if (
      !esActual &&
      opciones.documentosPersonas.some((existente) =>
        mismoDocumento(existente, documento),
      )
    ) {
      errores.documento = MENSAJE_DOCUMENTO_EXISTENTE;
    }
  }

  if (!input.nacimiento) errores.nacimiento = "Poné la fecha de nacimiento.";
  else if (input.nacimiento > hoyIso()) {
    errores.nacimiento = "La fecha no puede ser futura.";
  }
  if (input.sexo !== "M" && input.sexo !== "F") {
    errores.sexo = "Elegí masculino o femenino.";
  }

  const email = input.email.trim();
  if (email && !emailValido(email)) {
    errores.email = "Revisá el email, no parece válido.";
  }

  return errores;
}

/** Solo para un input que pasó `validarFichaStaff` (sexo M/F). */
export function fichaStaffParaGuardar(input: FichaStaffInput): FichaStaffParaGuardar {
  if (input.sexo !== "M" && input.sexo !== "F") {
    throw new Error("Sexo inválido.");
  }
  const email = textoOpcional(input.email);
  return {
    nombre: input.nombre.trim(),
    apellido: input.apellido.trim(),
    documento: input.documento.trim(),
    nacimiento: input.nacimiento,
    sexo: input.sexo,
    email: email ? normalizarEmail(email) : null,
    telefono: textoOpcional(input.telefono),
  };
}

/**
 * Resuelve a quién asignar: Persona existente o ficha nueva (Persona externa).
 * Si el documento ya es de una Persona, se usa esa (nunca ficha paralela).
 */
export function resolverPersonaStaff(
  entrada: EntradaAsignacionStaff,
  contexto: {
    personas: readonly PersonaReferencia[];
  },
): ResolucionPersonaStaff {
  if (!esClavePuestoStaff(entrada.puesto)) {
    return { tipo: "error", error: MENSAJE_PUESTO_INVALIDO };
  }

  if (entrada.modo === "persona") {
    const persona = contexto.personas.find((item) => item.id === entrada.personaId);
    if (!persona) return { tipo: "error", error: "Esa persona no está en el club." };
    return { tipo: "persona", personaId: persona.id };
  }

  const documento = entrada.ficha.documento.trim();
  const porDoc = contexto.personas.find((item) =>
    mismoDocumento(item.documento, documento),
  );
  if (porDoc) {
    return { tipo: "persona", personaId: porDoc.id };
  }

  const errores = validarFichaStaff(entrada.ficha, {
    documentosPersonas: contexto.personas.map((item) => item.documento),
  });
  const mensaje = primerError(errores);
  if (mensaje) return { tipo: "error", error: mensaje };

  return { tipo: "ficha_nueva", ficha: fichaStaffParaGuardar(entrada.ficha) };
}

/** Null si la asignación es válida; mensaje si no. */
export function validarAsignacionStaff(input: {
  puesto: string;
  persona: PersonaStaffResuelta;
  asignaciones: readonly AsignacionExistente[];
}): string | null {
  if (!esClavePuestoStaff(input.puesto)) return MENSAJE_PUESTO_INVALIDO;
  const puesto = input.puesto;
  const repetida = input.asignaciones.some(
    (asignacion) =>
      asignacion.puesto === puesto &&
      asignacion.personaId === input.persona.personaId,
  );
  if (repetida) return MENSAJE_ASIGNACION_REPETIDA;
  return null;
}

/** «0 del staff», «1 del staff», «3 del staff». */
export function textoCantidadStaff(cantidad: number): string {
  return cantidad === 1 ? "1 del staff" : `${cantidad} del staff`;
}

/** Misma regla de archivo que socios. */
export function validarArchivoFotoStaff(tipo: string, tamanio: number): string | null {
  return validarArchivoFotoSocio(tipo, tamanio);
}

/** Ruta en el bucket: <club_id>/<persona_id>.<ext>. */
export function rutaFotoStaff(
  clubId: string,
  personaId: string,
  tipo: string,
): string {
  const ext = FOTO_EXTENSIONES[tipo];
  if (!ext || !FOTO_TIPOS_ACEPTADOS.includes(tipo as (typeof FOTO_TIPOS_ACEPTADOS)[number])) {
    throw new Error("Tipo de foto no aceptado.");
  }
  return `${clubId}/${personaId}.${ext}`;
}
