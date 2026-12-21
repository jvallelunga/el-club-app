import "server-only";

import { cache } from "react";
import {
  permisosVacios,
  resolverPermisosEfectivos,
  rolesParaUsuarioEnClub,
  type DivisionAnioParaAlcance,
  type PermisosEfectivos,
  type RolActivoParaPermisos,
} from "@/dominio/permisos-efectivos";
import type { SesionApp } from "@/dominio/permisos";
import { permisosEfectivosDelRol, type AlcanceRol } from "@/dominio/roles";
import { rolesActivosDesdeEstado } from "@/dominio/simulacion";
import { sesionDelPedido } from "./sesion";
import { estadoSimulacionDelPedido } from "./simulacion";
import { supabaseServidor } from "../supabase-servidor";

async function asignacionesDeUsuarioEnClub(
  usuarioId: string,
  clubId: string,
): Promise<RolActivoParaPermisos[]> {
  const supabase = await supabaseServidor();
  const { data: persona, error: errorPersona } = await supabase
    .from("persona")
    .select("id")
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (errorPersona) throw errorPersona;
  if (!persona) return [];

  const { data, error } = await supabase
    .from("asignacion_rol")
    .select(
      "alta, baja, division_anio_id, deporte_id, actividad_id, rol:rol_id (alcance, permisos, fijo, clave)",
    )
    .eq("club_id", clubId)
    .eq("persona_id", persona.id);
  if (error) throw error;

  const roles: RolActivoParaPermisos[] = [];
  for (const fila of data ?? []) {
    const rol = fila.rol;
    if (!rol || Array.isArray(rol)) continue;
    roles.push({
      alcance: rol.alcance as AlcanceRol,
      permisos: permisosEfectivosDelRol({
        fijo: rol.fijo,
        clave: rol.clave,
        permisos: rol.permisos ?? [],
      }),
      divisionAnioId: fila.division_anio_id,
      deporteId: fila.deporte_id,
      actividadId: fila.actividad_id,
      alta: fila.alta,
      baja: fila.baja,
    });
  }
  return roles;
}

export async function cargarPermisosEfectivosDelClub(
  sesion: SesionApp,
  clubId: string,
): Promise<PermisosEfectivos> {
  if (sesion.esSuperAdmin) {
    // Solo el Super Admin real puede tener simulación; el override alimenta
    // UI y actions (#145) sin tocar RLS ni cuentas.
    const simulacion = await estadoSimulacionDelPedido(clubId);
    if (simulacion) {
      const divisionesAnio = await divisionesAnioParaAlcance(clubId);
      return resolverPermisosEfectivos({
        esSuperAdmin: true,
        rolesActivos: [],
        override: resolverPermisosEfectivos({
          esSuperAdmin: false,
          rolesActivos: rolesActivosDesdeEstado(simulacion),
          divisionesAnio,
        }),
      });
    }
    return resolverPermisosEfectivos({ esSuperAdmin: true, rolesActivos: [] });
  }

  const esAdminMiembro = sesion.membresias.some(
    (m) => m.clubId === clubId && m.rol === "admin",
  );
  const [asignaciones, divisionesAnio] = await Promise.all([
    asignacionesDeUsuarioEnClub(sesion.usuarioId, clubId),
    divisionesAnioParaAlcance(clubId),
  ]);
  return resolverPermisosEfectivos({
    esSuperAdmin: false,
    rolesActivos: rolesParaUsuarioEnClub({ esAdminMiembro, asignaciones }),
    divisionesAnio,
  });
}

async function divisionesAnioParaAlcance(
  clubId: string,
): Promise<DivisionAnioParaAlcance[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, deporte_id, division_id")
    .eq("club_id", clubId);
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return [];
  const divisionIds = [...new Set(filas.map((f) => f.division_id))];
  const { data: divisiones, error: errorDiv } = await supabase
    .from("division")
    .select("id, actividad_id")
    .in("id", divisionIds);
  if (errorDiv) throw errorDiv;
  const actividadPorDivision = new Map(
    (divisiones ?? []).map((d) => [d.id, d.actividad_id]),
  );
  return filas.map((fila) => ({
    id: fila.id,
    deporteId: fila.deporte_id,
    actividadId: actividadPorDivision.get(fila.division_id) ?? "",
  }));
}

/** Permisos del club en el pedido en curso (una carga por clubId). */
export const permisosDelClubDelPedido = cache(
  async (clubId: string): Promise<PermisosEfectivos> => {
    const sesion = await sesionDelPedido();
    if (!sesion) return permisosVacios();
    return cargarPermisosEfectivosDelClub(sesion, clubId);
  },
);
