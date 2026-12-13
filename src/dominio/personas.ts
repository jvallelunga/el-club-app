/**
 * Persona del club (#141): entidad base con períodos de membresía de Socio.
 * Un externo es una Persona sin períodos. El historial cuelga de la Persona.
 */

import type { AsignacionParaFicha } from "./asignacion-roles";
import type { Sexo } from "./condicion";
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

export const MENSAJE_PERIODOS_SOLAPADOS =
  "Los períodos de socio de una misma persona no se pueden solapar.";

export const MENSAJE_BAJA_ANTES_DE_ALTA =
  "La fecha de baja no puede ser anterior a la de alta.";

export const MENSAJE_SIN_PERIODO_ACTIVO =
  "No hay un período de socio activo para dar de baja.";

export const MENSAJE_YA_ES_SOCIO_ACTIVO =
  "Esta persona ya es socia activa.";

export type PestanaPersonas = "activos" | "ex" | "externos";

export type PeriodoMembresia = {
  id: string;
  /** ISO yyyy-mm-dd */
  alta: string;
  /** ISO yyyy-mm-dd o null si sigue activo. */
  baja: string | null;
  motivoBaja: string | null;
};

export type AltaPersona = {
  nombre: string;
  apellido: string;
  documento: string;
  /** ISO yyyy-mm-dd. */
  nacimiento: string;
  sexo: "" | Sexo;
  email: string;
  telefono: string;
  /** Si true, crea un período de Socio con fechaAlta. */
  comoSocio: boolean;
  /** ISO yyyy-mm-dd. Obligatorio solo si comoSocio. */
  fechaAlta: string;
};

export type ErroresAltaPersona = Partial<
  Record<
    | "nombre"
    | "apellido"
    | "documento"
    | "nacimiento"
    | "sexo"
    | "email"
    | "telefono"
    | "fechaAlta",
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
  periodos: PeriodoMembresia[];
};

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function periodoVigenteEn(
  periodo: Pick<PeriodoMembresia, "alta" | "baja">,
  dia: string,
): boolean {
  if (periodo.alta > dia) return false;
  if (periodo.baja === null) return true;
  return periodo.baja >= dia;
}

export function esSocioActivo(
  periodos: readonly PeriodoMembresia[],
  hoy = hoyIso(),
): boolean {
  return periodos.some((p) => periodoVigenteEn(p, hoy));
}

export function esExSocio(
  periodos: readonly PeriodoMembresia[],
  hoy = hoyIso(),
): boolean {
  if (esSocioActivo(periodos, hoy)) return false;
  return periodos.some((p) => p.baja !== null);
}

export function clasificarPersona(
  periodos: readonly PeriodoMembresia[],
  hoy = hoyIso(),
): PestanaPersonas {
  if (esSocioActivo(periodos, hoy)) return "activos";
  if (esExSocio(periodos, hoy)) return "ex";
  return "externos";
}

export function etiquetaEstadoPersona(
  periodos: readonly PeriodoMembresia[],
  hoy = hoyIso(),
): string {
  const c = clasificarPersona(periodos, hoy);
  if (c === "activos") return "Socio activo";
  if (c === "ex") return "Ex-socio";
  return "Externo";
}

export function periodoActivo(
  periodos: readonly PeriodoMembresia[],
  hoy = hoyIso(),
): PeriodoMembresia | null {
  return periodos.find((p) => periodoVigenteEn(p, hoy)) ?? null;
}

/** Dos intervalos [alta, baja|∞) se solapan si se interceptan en al menos un día. */
export function periodosSeSolapan(
  existentes: readonly Pick<PeriodoMembresia, "alta" | "baja" | "id">[],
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

export function validarPeriodoMembresia(
  periodo: { alta: string; baja: string | null; motivoBaja: string | null },
  existentes: readonly PeriodoMembresia[] = [],
  ignorarId?: string,
): string | null {
  if (!periodo.alta) return "Poné la fecha de alta.";
  if (periodo.baja !== null && periodo.baja < periodo.alta) {
    return MENSAJE_BAJA_ANTES_DE_ALTA;
  }
  if (periodosSeSolapan(existentes, periodo, ignorarId)) {
    return MENSAJE_PERIODOS_SOLAPADOS;
  }
  return null;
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
  if (alta.comoSocio) {
    if (!alta.fechaAlta) errores.fechaAlta = "Poné la fecha de alta.";
  }
  return errores;
}

export function validarBajaMembresia(
  periodos: readonly PeriodoMembresia[],
  fechaBaja: string,
  hoy = hoyIso(),
): string | null {
  const activo = periodoActivo(periodos, hoy);
  if (!activo) return MENSAJE_SIN_PERIODO_ACTIVO;
  if (!fechaBaja) return "Poné la fecha de baja.";
  if (fechaBaja < activo.alta) return MENSAJE_BAJA_ANTES_DE_ALTA;
  return null;
}

export function validarReAltaMembresia(
  periodos: readonly PeriodoMembresia[],
  fechaAlta: string,
  hoy = hoyIso(),
): string | null {
  if (esSocioActivo(periodos, hoy)) return MENSAJE_YA_ES_SOCIO_ACTIVO;
  if (!fechaAlta) return "Poné la fecha de alta.";
  return validarPeriodoMembresia(
    { alta: fechaAlta, baja: null, motivoBaja: null },
    [...periodos],
  );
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

export type EventoTimeline = {
  id: string;
  fecha: string;
  tipo: "membresia" | "jugador" | "staff";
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
};

export function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

export function resumenListadoPersona(
  persona: Pick<Persona, "periodos"> & {
    vinculoExterno?: string | null;
  },
  hoy = hoyIso(),
): string {
  const c = clasificarPersona(persona.periodos, hoy);
  if (c === "activos") {
    const activo = periodoActivo(persona.periodos, hoy);
    return activo ? `Socio desde ${fechaCorta(activo.alta)}` : "Socio activo";
  }
  if (c === "ex") {
    const ultimo = [...persona.periodos]
      .filter((p) => p.baja)
      .sort((a, b) => (b.baja ?? "").localeCompare(a.baja ?? ""))[0];
    return ultimo
      ? `Ex-socio ${fechaCorta(ultimo.alta)} – ${fechaCorta(ultimo.baja!)}`
      : "Ex-socio";
  }
  return persona.vinculoExterno ?? "Sin membresía de socio";
}

/** Timeline unificado: membresía + jugador + staff, cronológico. */
export function eventosTimelineUnificados(params: {
  periodos: readonly PeriodoMembresia[];
  comoJugador: readonly VinculoHistorial[];
  comoStaff: readonly VinculoHistorial[];
}): EventoTimeline[] {
  const out: EventoTimeline[] = [];

  for (const per of params.periodos) {
    out.push({
      id: `${per.id}-alta`,
      fecha: per.alta,
      tipo: "membresia",
      titulo: "Alta como socio",
      detalle: null,
    });
    if (per.baja) {
      out.push({
        id: `${per.id}-baja`,
        fecha: per.baja,
        tipo: "membresia",
        titulo: "Baja de socio",
        detalle: per.motivoBaja
          ? `Motivo: ${per.motivoBaja}`
          : "Sin motivo registrado",
      });
    }
  }

  for (const j of params.comoJugador) {
    out.push({
      id: `${j.id}-jugador`,
      fecha: j.desde,
      tipo: "jugador",
      titulo: `Jugador · ${j.etiqueta}`,
      detalle: j.hasta ? `Hasta ${fechaCorta(j.hasta)}` : "En plantel",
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

  return out.sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id),
  );
}

export function conteosPorPestana(
  personas: readonly { periodos: readonly PeriodoMembresia[] }[],
  hoy = hoyIso(),
): Record<PestanaPersonas, number> {
  const conteos = { activos: 0, ex: 0, externos: 0 };
  for (const p of personas) {
    conteos[clasificarPersona(p.periodos, hoy)] += 1;
  }
  return conteos;
}
