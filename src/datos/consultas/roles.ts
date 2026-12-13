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
  };
}

/** Roles del catálogo para el Panel del Super Admin. Super Admin primero. */
export async function listarRoles(): Promise<Rol[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rol")
    .select("id, nombre, descripcion, alcance, permisos, fijo, clave")
    .order("nombre", { ascending: true });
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
