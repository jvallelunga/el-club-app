import {
  esSocioActivo,
  hoyIso,
  type PeriodoMembresia,
  type PersonaDemo,
} from "./tipos";

/** PROTOTIPO #141 — mutaciones en memoria (sin backend). */

export function registrarBaja(
  personas: PersonaDemo[],
  id: string,
  motivo: string,
  hoy = hoyIso(),
): PersonaDemo[] {
  return personas.map((p) => {
    if (p.id !== id || !esSocioActivo(p, hoy)) return p;
    return {
      ...p,
      periodos: p.periodos.map((per) =>
        per.baja === null
          ? { ...per, baja: hoy, motivoBaja: motivo.trim() || null }
          : per,
      ),
    };
  });
}

export function registrarReAlta(
  personas: PersonaDemo[],
  id: string,
  hoy = hoyIso(),
): PersonaDemo[] {
  return personas.map((p) => {
    if (p.id !== id || esSocioActivo(p, hoy)) return p;
    const nuevo: PeriodoMembresia = {
      id: `${id}-re-${hoy}`,
      alta: hoy,
      baja: null,
      motivoBaja: null,
    };
    return { ...p, periodos: [...p.periodos, nuevo] };
  });
}

export function darAltaComoSocio(
  personas: PersonaDemo[],
  id: string,
  hoy = hoyIso(),
): PersonaDemo[] {
  return registrarReAlta(personas, id, hoy);
}

export function altaPersona(
  personas: PersonaDemo[],
  alta: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    comoSocio: boolean;
  },
  hoy = hoyIso(),
): PersonaDemo[] {
  const id = `demo-nueva-${Date.now()}`;
  const persona: PersonaDemo = {
    id,
    nombre: alta.nombre.trim(),
    apellido: alta.apellido.trim(),
    documento: alta.documento.trim(),
    nacimiento: alta.nacimiento,
    email: null,
    telefono: null,
    fotoUrl: null,
    periodos: alta.comoSocio
      ? [{ id: `${id}-p`, alta: hoy, baja: null, motivoBaja: null }]
      : [],
    comoJugador: [],
    comoStaff: [],
  };
  return [...personas, persona].sort((a, b) =>
    `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"),
  );
}

/** Demo: anota un vínculo de jugador en una división-año inventada. */
export function anotarComoJugador(
  personas: PersonaDemo[],
  id: string,
  hoy = hoyIso(),
): PersonaDemo[] {
  return personas.map((p) => {
    if (p.id !== id) return p;
    const n = p.comoJugador.length + 1;
    return {
      ...p,
      comoJugador: [
        ...p.comoJugador,
        {
          id: `${id}-j-demo-${Date.now()}`,
          etiqueta: `Rugby · M${16 + (n % 4)} · ${hoy.slice(0, 4)}`,
          desde: hoy,
          hasta: null,
        },
      ],
    };
  });
}

/** Demo: anota un puesto de staff en una división-año inventada. */
export function anotarComoStaff(
  personas: PersonaDemo[],
  id: string,
  hoy = hoyIso(),
): PersonaDemo[] {
  const puestos = ["Entrenador", "Manager", "DT", "PF"];
  return personas.map((p) => {
    if (p.id !== id) return p;
    const puesto = puestos[p.comoStaff.length % puestos.length]!;
    return {
      ...p,
      comoStaff: [
        ...p.comoStaff,
        {
          id: `${id}-s-demo-${Date.now()}`,
          etiqueta: `${puesto} · Rugby M18 · ${hoy.slice(0, 4)}`,
          desde: hoy,
          hasta: null,
        },
      ],
    };
  });
}
