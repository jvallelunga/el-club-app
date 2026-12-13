/** PROTOTIPO #141 — tipos de demo (throwaway). */

export type PeriodoMembresia = {
  id: string;
  alta: string; // yyyy-mm-dd
  baja: string | null;
  motivoBaja: string | null;
};

export type VinculoDivision = {
  id: string;
  etiqueta: string; // ej. "Rugby · M18 · 2026"
  /** Fecha del evento en la línea temporal. */
  desde: string;
  hasta?: string | null;
};

export type PersonaDemo = {
  id: string;
  nombre: string;
  apellido: string;
  documento: string;
  nacimiento: string;
  email: string | null;
  telefono: string | null;
  fotoUrl: string | null;
  periodos: PeriodoMembresia[];
  comoJugador: VinculoDivision[];
  comoStaff: VinculoDivision[];
};

export type PestanaListado = "activos" | "ex" | "externos";

export type TipoEventoHistorial = "membresia" | "jugador" | "staff";

export type EventoHistorial = {
  id: string;
  fecha: string;
  tipo: TipoEventoHistorial;
  titulo: string;
  detalle: string | null;
};

export function esSocioActivo(p: PersonaDemo, hoy = hoyIso()): boolean {
  return p.periodos.some((per) => per.alta <= hoy && (per.baja === null || per.baja >= hoy));
}

export function esExSocio(p: PersonaDemo, hoy = hoyIso()): boolean {
  if (esSocioActivo(p, hoy)) return false;
  return p.periodos.some((per) => per.baja !== null);
}

export function esExterno(p: PersonaDemo, hoy = hoyIso()): boolean {
  return p.periodos.length === 0 || (!esSocioActivo(p, hoy) && !esExSocio(p, hoy));
}

export function clasificar(p: PersonaDemo, hoy = hoyIso()): PestanaListado {
  if (esSocioActivo(p, hoy)) return "activos";
  if (esExSocio(p, hoy)) return "ex";
  return "externos";
}

export function etiquetaEstado(p: PersonaDemo): string {
  const c = clasificar(p);
  if (c === "activos") return "Socio activo";
  if (c === "ex") return "Ex-socio";
  return "Externo";
}

export function resumenListado(p: PersonaDemo): string {
  const c = clasificar(p);
  if (c === "activos") {
    const activo = p.periodos.find((per) => per.baja === null);
    return activo ? `Socio desde ${fechaCorta(activo.alta)}` : "Socio activo";
  }
  if (c === "ex") {
    const ultimo = [...p.periodos].reverse().find((per) => per.baja);
    return ultimo
      ? `Ex-socio ${fechaCorta(ultimo.alta)} – ${fechaCorta(ultimo.baja!)}`
      : "Ex-socio";
  }
  const staff = p.comoStaff[0];
  return staff ? staff.etiqueta : "Sin membresía de socio";
}

/** Una sola línea temporal: membresía + jugador + staff, de más viejo a más nuevo. */
export function eventosUnificados(p: PersonaDemo): EventoHistorial[] {
  const out: EventoHistorial[] = [];

  for (const per of p.periodos) {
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

  for (const j of p.comoJugador) {
    out.push({
      id: `${j.id}-alta`,
      fecha: j.desde,
      tipo: "jugador",
      titulo: `Jugador · ${j.etiqueta}`,
      detalle: j.hasta ? `Hasta ${fechaCorta(j.hasta)}` : "En plantel",
    });
  }

  for (const s of p.comoStaff) {
    out.push({
      id: `${s.id}-alta`,
      fecha: s.desde,
      tipo: "staff",
      titulo: `Staff · ${s.etiqueta}`,
      detalle: s.hasta ? `Hasta ${fechaCorta(s.hasta)}` : "Activo",
    });
  }

  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
}

export function etiquetaTipoEvento(tipo: TipoEventoHistorial): string {
  if (tipo === "membresia") return "Membresía";
  if (tipo === "jugador") return "Jugador";
  return "Staff";
}

export function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

export function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}
