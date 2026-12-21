import "server-only";

import {
  CLAVE_SUPER_ADMIN,
  permisosEfectivosDelRol,
  type AlcanceRol,
  type AsignacionActivaResumen,
  type Rol,
} from "@/dominio/roles";
import { supabaseServidor } from "../supabase-servidor";

type FilaRol = {
  id: string;
  nombre: string;
  descripcion: string | null;
  alcance: string;
  permisos: string[] | null;
  fijo: boolean;
  clave: string | null;
  club_id: string | null;
};

function mapearRol(fila: FilaRol): Rol {
  const permisosGuardados = fila.permisos ?? [];
  return {
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    alcance: fila.alcance as AlcanceRol,
    permisos: permisosEfectivosDelRol({
      fijo: fila.fijo,
      clave: fila.clave,
      permisos: permisosGuardados,
    }),
    fijo: fila.fijo,
    clave: fila.clave,
    clubId: fila.club_id,
  };
}

const SELECT_ROL =
  "id, nombre, descripcion, alcance, permisos, fijo, clave, club_id";

/** El rol fijo del sistema, para el Panel del Super Admin. */
export async function listarRolSuperAdmin(): Promise<Rol[]> {
  const roles = await listarRoles();
  return roles.filter((rol) => rol.fijo);
}

/** Roles del catálogo. Super Admin primero. Si hay clubId, solo ese club. */
export async function listarRoles(clubId?: string): Promise<Rol[]> {
  const supabase = await supabaseServidor();
  let consulta = supabase.from("rol").select(SELECT_ROL);
  if (clubId) {
    consulta = consulta.eq("club_id", clubId);
  }
  const { data, error } = await consulta.order("nombre", { ascending: true });
  if (error) throw error;
  const roles = (data ?? []).map((fila) => mapearRol(fila as FilaRol));
  return roles.sort((a, b) => {
    if (a.clave === CLAVE_SUPER_ADMIN) return -1;
    if (b.clave === CLAVE_SUPER_ADMIN) return 1;
    if (a.fijo !== b.fijo) return a.fijo ? -1 : 1;
    return a.nombre.localeCompare(b.nombre, "es");
  });
}

/** Asignaciones activas de un rol (stub #143): para avisar al eliminar. */
export async function asignacionesActivasDelRol(
  rolId: string,
): Promise<AsignacionActivaResumen[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("asignacion_rol")
    .select("persona_id, club_id")
    .eq("rol_id", rolId)
    .is("baja", null);
  if (error) throw error;
  if (!data?.length) return [];

  const personaIds = [...new Set(data.map((f) => f.persona_id))];
  const clubIds = [...new Set(data.map((f) => f.club_id))];

  const [{ data: personas }, { data: clubes }] = await Promise.all([
    supabase
      .from("persona")
      .select("id, nombre, apellido")
      .in("id", personaIds),
    supabase.from("club").select("id, nombre").in("id", clubIds),
  ]);

  const personaPorId = new Map(
    (personas ?? []).map((p) => [p.id, `${p.apellido}, ${p.nombre}`]),
  );
  const clubPorId = new Map((clubes ?? []).map((c) => [c.id, c.nombre]));

  return data.map((fila) => ({
    personaNombre: personaPorId.get(fila.persona_id) ?? "Persona",
    detalle: clubPorId.get(fila.club_id) ?? "Club",
  }));
}
