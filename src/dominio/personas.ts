/**
 * Persona del club (#141 / #165): entidad base con datos personales.
 * El historial deportivo cuelga de la Persona.
 */

import type { AsignacionParaFicha } from "./asignacion-roles";
import type { Sexo } from "./condicion";
import type { EstadoOperativo } from "./lesiones";
import type { VinculoLista } from "./lista-personas";
import { emailValido, normalizarEmail } from "./email";
import {
  BUCKET_FOTOS_SOCIOS,
  FOTO_ACCEPT,
  FOTO_TAMANIO_MAX,
  FOTO_TIPOS_ACEPTADOS,
  BODY_ACCION_MAX,
  fotoParaMostrar,
  fotosFirmadas,
  inicialesDelSocio,
  validarArchivoFoto,
  type FirmaDeFoto,
} from "./socios";

export const BUCKET_FOTOS_PERSONAS = BUCKET_FOTOS_SOCIOS;

export {
  FOTO_ACCEPT,
  FOTO_TAMANIO_MAX,
  FOTO_TIPOS_ACEPTADOS,
  BODY_ACCION_MAX,
  fotoParaMostrar,
  fotosFirmadas,
  validarArchivoFoto,
  type FirmaDeFoto,
};

export const inicialesDePersona = inicialesDelSocio;

export const MENSAJE_DOCUMENTO_EXISTENTE =
  "Ya hay una persona con ese documento. Abrí su ficha en lugar de duplicarla.";

export type AltaPersona = {
  nombre: string;
  apellido: string;
  documento: string;
  /** ISO yyyy-mm-dd. */
  nacimiento: string;
  sexo: "" | Sexo;
  email: string;
  telefono: string;
};

export type ErroresAltaPersona = Partial<
  Record<
    | "nombre"
    | "apellido"
    | "documento"
    | "nacimiento"
    | "sexo"
    | "email"
    | "telefono",
    string
  >
>;

export type Persona = {
  id: string;
  nombre: string;
  apellido: string;
  documento: string;
  nacimiento: string;
  sexo: Sexo;
  email: string | null;
  telefono: string | null;
  usuarioId?: string | null;
  fotoUrl: string | null;
  fotoNoSePudoMostrar: boolean;
};

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

/** Dos intervalos [alta, baja|∞] se solapan si se interceptan en al menos un día. */
export function periodosSeSolapan(
  existentes: readonly { alta: string; baja: string | null; id?: string }[],
  candidato: { alta: string; baja: string | null },
  ignorarId?: string,
): boolean {
  for (const otro of existentes) {
    if (ignorarId && otro.id === ignorarId) continue;
    const a1 = candidato.alta;
    const b1 = candidato.baja;
    const a2 = otro.alta;
    const b2 = otro.baja;
    // [a1, b1] overlaps [a2, b2] iff a1 <= (b2 ?? ∞) && a2 <= (b1 ?? ∞)
    const candTerminaAntes = b1 !== null && b1 < a2;
    const otroTerminaAntes = b2 !== null && b2 < a1;
    if (!candTerminaAntes && !otroTerminaAntes) return true;
  }
  return false;
}

export function validarAltaPersona(
  alta: AltaPersona,
  documentos: readonly string[],
  documentoActual?: string,
): ErroresAltaPersona {
  const errores: ErroresAltaPersona = {};
  if (!alta.nombre.trim()) errores.nombre = "Poné el nombre.";
  if (!alta.apellido.trim()) errores.apellido = "Poné el apellido.";
  const documento = alta.documento.trim();
  const actual = documentoActual?.trim() ?? "";
  if (!documento) errores.documento = "Poné el documento.";
  else if (
    !(actual && documento === actual) &&
    documentos.some((existente) => existente.trim() === documento)
  ) {
    errores.documento = MENSAJE_DOCUMENTO_EXISTENTE;
  }
  if (!alta.nacimiento) errores.nacimiento = "Poné la fecha de nacimiento.";
  else if (alta.nacimiento > hoyIso()) {
    errores.nacimiento = "La fecha no puede ser futura.";
  }
  if (alta.sexo !== "M" && alta.sexo !== "F") {
    errores.sexo = "Elegí masculino o femenino.";
  }
  const email = alta.email.trim();
  if (email && !emailValido(normalizarEmail(email))) {
    errores.email = "El email no es válido.";
  }
  return errores;
}

const FOTO_EXTENSIONES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Ruta en el bucket: <club_id>/<persona_id>.<ext>. */
export function rutaFotoPersona(
  clubId: string,
  personaId: string,
  tipo: string,
): string {
  const ext = FOTO_EXTENSIONES[tipo];
  if (!ext) throw new Error("Tipo de foto no aceptado.");
  return `${clubId}/${personaId}.${ext}`;
}

export const SECCIONES_FICHA = [
  "Datos",
  "Divisiones",
  "Posiciones de juego",
  "Staff",
  "Roles",
  "Lesiones",
] as const;

export type SeccionFicha = (typeof SECCIONES_FICHA)[number];

export type EventoTimeline = {
  id: string;
  fecha: string;
  tipo: "jugador" | "staff" | "rol" | "posiciones_de_juego";
  titulo: string;
  detalle: string | null;
};

/** Período de jugador o staff en la línea temporal de la ficha. */
export type VinculoHistorial = {
  id: string;
  etiqueta: string;
  desde: string;
  hasta?: string | null;
};

/** Persona lista para la ficha master-detail (historial + roles). */
export type PersonaEnFicha = Persona & {
  comoJugador: VinculoHistorial[];
  comoStaff: VinculoHistorial[];
  vinculoExterno?: string | null;
  asignaciones: AsignacionParaFicha[];
  vinculos: VinculoLista[];
  nombresDeportes: string[];
  /** Con una lesión activa que quien mira puede ver. */
  lesion?: EstadoOperativo;
};

export function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

export function resumenListadoPersona(
  persona: Pick<Persona, "documento"> & {
    vinculoExterno?: string | null;
  },
): string {
  return persona.vinculoExterno ?? `DNI ${persona.documento}`;
}

/** Timeline unificado: jugador, staff y roles, cronológico. */
export function eventosTimelineUnificados(params: {
  comoJugador: readonly VinculoHistorial[];
  comoStaff: readonly VinculoHistorial[];
  roles?: readonly VinculoHistorial[];
  posiciones?: readonly { id: string; fecha: string; titulo: string; detalle: string | null }[];
}): EventoTimeline[] {
  const out: EventoTimeline[] = [];

  for (const j of params.comoJugador) {
    out.push({
      id: `${j.id}-jugador`,
      fecha: j.desde,
      tipo: "jugador",
      titulo: `Jugador · ${j.etiqueta}`,
      detalle: j.hasta ? `Hasta ${fechaCorta(j.hasta)}` : "En plantel",
    });
  }

  for (const r of params.roles ?? []) {
    out.push({
      id: `${r.id}-rol`,
      fecha: r.desde,
      tipo: "rol",
      titulo: `Rol · ${r.etiqueta}`,
      detalle: r.hasta ? `Hasta ${fechaCorta(r.hasta)}` : "Activo",
    });
  }

  for (const s of params.comoStaff) {
    out.push({
      id: `${s.id}-staff`,
      fecha: s.desde,
      tipo: "staff",
      titulo: `Staff · ${s.etiqueta}`,
      detalle: s.hasta ? `Hasta ${fechaCorta(s.hasta)}` : "Activo",
    });
  }

  for (const evento of params.posiciones ?? []) {
    out.push({
      id: `${evento.id}-posiciones`,
      fecha: evento.fecha,
      tipo: "posiciones_de_juego",
      titulo: evento.titulo,
      detalle: evento.detalle,
    });
  }

  return out.sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id),
  );
}

export function rolesParaTimeline(
  asignaciones: readonly {
    id: string;
    nombreRol: string;
    etiquetaDivisionAnio: string | null;
    alta: string;
    baja: string | null;
  }[],
): VinculoHistorial[] {
  return asignaciones.map((asignacion) => ({
    id: asignacion.id,
    etiqueta: asignacion.etiquetaDivisionAnio
      ? `${asignacion.nombreRol} · ${asignacion.etiquetaDivisionAnio}`
      : asignacion.nombreRol,
    desde: asignacion.alta,
    hasta: asignacion.baja,
  }));
}

/** Staff de la ficha: roles de alcance división-año, vigentes y pasados. */
export function staffDeAsignacionesParaFicha(
  asignaciones: readonly Pick<
    AsignacionParaFicha,
    "id" | "nombreRol" | "alcance" | "etiquetaDivisionAnio" | "alta" | "baja"
  >[],
): VinculoHistorial[] {
  return asignaciones
    .filter((asignacion) => asignacion.alcance === "division_anio")
    .map((asignacion) => {
      const periodo = `${fechaCorta(asignacion.alta)} → ${
        asignacion.baja ? fechaCorta(asignacion.baja) : "hoy"
      }`;
      const lugar = asignacion.etiquetaDivisionAnio
        ? `${asignacion.nombreRol} · ${asignacion.etiquetaDivisionAnio}`
        : asignacion.nombreRol;
      return {
        id: asignacion.id,
        etiqueta: `${lugar} · ${periodo}`,
        desde: asignacion.alta,
        hasta: asignacion.baja,
      };
    });
}
