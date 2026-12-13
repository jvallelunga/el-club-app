/**
 * Activar / salir de la simulación del Super Admin (#145).
 * El jar es el borde con la cookie de sesión; los tests usan uno en memoria.
 */

import type { SesionApp } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { AlcanceRol } from "@/dominio/roles";
import {
  serializarCookieSimulacion,
  validarSimulacionRoles,
  type EstadoSimulacion,
  type RolEnSimulacion,
  type RolParaSimular,
  type SeleccionRolSimulacion,
} from "@/dominio/simulacion";

export const MENSAJE_SOLO_SUPER_ADMIN_SIMULAR =
  "Solo el Super Admin puede simular otro perfil.";

export type JarSimulacion = {
  get(): string | null | undefined;
  set(valor: string): void;
  clear(): void;
};

export type RolCatalogoSimulacion = RolParaSimular & { fijo: boolean };

export type RolActivoDePersona = {
  rolId: string;
  nombre: string;
  alcance: AlcanceRol;
  divisionAnioId: string | null;
  etiquetaDivisionAnio: string | null;
  permisos: readonly string[];
};

export type PersonaParaSimular = {
  id: string;
  apellido: string;
  nombre: string;
  rolesActivos: readonly RolActivoDePersona[];
};

export function errorSiNoPuedeSimular(
  sesion: SesionApp | null,
): string | null {
  if (!sesion) return "Tenés que ingresar de nuevo.";
  if (!sesion.esSuperAdmin) return MENSAJE_SOLO_SUPER_ADMIN_SIMULAR;
  return null;
}

function etiquetaPersona(p: PersonaParaSimular): string {
  return `${p.apellido}, ${p.nombre}`;
}

export async function activarSimulacionPersona(
  input: {
    sesion: SesionApp | null;
    clubId: string;
    persona: PersonaParaSimular;
  },
  jar: JarSimulacion,
): Promise<ResultadoSimple> {
  const error = errorSiNoPuedeSimular(input.sesion);
  if (error) return { ok: false, error };

  const roles: RolEnSimulacion[] = input.persona.rolesActivos.map((r) => ({
    nombre: r.nombre,
    alcance: r.alcance,
    etiquetaDivisionAnio: r.etiquetaDivisionAnio,
    rolId: r.rolId,
    divisionAnioId: r.divisionAnioId,
    permisos: r.permisos,
  }));

  const estado: EstadoSimulacion = {
    clubId: input.clubId,
    modo: "persona",
    personaId: input.persona.id,
    etiquetaPersona: etiquetaPersona(input.persona),
    roles,
  };
  jar.set(serializarCookieSimulacion(estado));
  return { ok: true };
}

export async function activarSimulacionRoles(
  input: {
    sesion: SesionApp | null;
    clubId: string;
    selecciones: readonly SeleccionRolSimulacion[];
    etiquetasDa: Record<string, string>;
  },
  jar: JarSimulacion,
): Promise<ResultadoSimple> {
  const error = errorSiNoPuedeSimular(input.sesion);
  if (error) return { ok: false, error };

  const mensaje = validarSimulacionRoles(input.selecciones);
  if (mensaje) return { ok: false, error: mensaje };

  const roles: RolEnSimulacion[] = [];
  for (const sel of input.selecciones) {
    if (sel.rol.alcance === "club") {
      roles.push({
        nombre: sel.rol.nombre,
        alcance: "club",
        etiquetaDivisionAnio: null,
        rolId: sel.rol.id,
        divisionAnioId: null,
        permisos: sel.rol.permisos,
      });
      continue;
    }
    for (const daId of sel.divisionAnioIds) {
      roles.push({
        nombre: sel.rol.nombre,
        alcance: "division_anio",
        etiquetaDivisionAnio: input.etiquetasDa[daId] ?? daId,
        rolId: sel.rol.id,
        divisionAnioId: daId,
        permisos: sel.rol.permisos,
      });
    }
  }

  const estado: EstadoSimulacion = {
    clubId: input.clubId,
    modo: "roles",
    roles,
  };
  jar.set(serializarCookieSimulacion(estado));
  return { ok: true };
}

/** Salir limpia la cookie; no exige Super Admin (idempotente y seguro). */
export async function salirDeSimulacion(
  _input: { sesion: SesionApp | null },
  jar: JarSimulacion,
): Promise<ResultadoSimple> {
  jar.clear();
  return { ok: true };
}
