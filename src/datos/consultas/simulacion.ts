import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import {
  COOKIE_SIMULACION,
  parsearCookieSimulacion,
  type EstadoSimulacion,
  type PersonaOpcionSimulacion,
  type RolActivoDePersona,
} from "@/dominio/simulacion";
import { permisosEfectivosDelRol, type AlcanceRol } from "@/dominio/roles";
import { fechaHoyIso, hayRolActivo } from "@/dominio/asignacion-roles";
import { supabaseServidor } from "../supabase-servidor";
import type { JarSimulacion, RolCatalogoSimulacion } from "../simulacion";

export async function jarSimulacionCookie(): Promise<JarSimulacion> {
  const jar = await cookies();
  return {
    get() {
      return jar.get(COOKIE_SIMULACION)?.value ?? null;
    },
    set(valor: string) {
      jar.set(COOKIE_SIMULACION, valor, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      });
    },
    clear() {
      jar.set(COOKIE_SIMULACION, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
        secure: process.env.NODE_ENV === "production",
      });
    },
  };
}

/**
 * Estado de simulación del pedido, solo si coincide el club.
 * Un club distinto desactiva el override (la cookie queda hasta Salir
 * o hasta activar otra simulación); no se muta acá (Server Component).
 */
export const estadoSimulacionDelPedido = cache(
  async (clubId: string): Promise<EstadoSimulacion | null> => {
    const jar = await jarSimulacionCookie();
    return parsearCookieSimulacion(jar.get(), clubId);
  },
);

/**
 * Personas del club con al menos un rol vigente, para el selector «Ver como…».
 */
export async function personasConRolesActivosParaSimular(
  clubId: string,
): Promise<PersonaOpcionSimulacion[]> {
  const supabase = await supabaseServidor();
  const hoy = fechaHoyIso();

  const { data: asignaciones, error } = await supabase
    .from("asignacion_rol")
    .select(
      "persona_id, rol_id, division_anio_id, deporte_id, actividad_id, alta, baja, rol:rol_id (id, nombre, alcance, permisos, fijo, clave)",
    )
    .eq("club_id", clubId);
  if (error) throw error;

  const vigentes = (asignaciones ?? []).filter((a) =>
    hayRolActivo(
      [
        {
          id: "x",
          rolId: a.rol_id,
          divisionAnioId: a.division_anio_id,
          deporteId: a.deporte_id,
          actividadId: a.actividad_id,
          alta: a.alta,
          baja: a.baja,
        },
      ],
      hoy,
    ),
  );
  if (vigentes.length === 0) return [];

  const personaIds = [...new Set(vigentes.map((a) => a.persona_id))];
  const daIds = [
    ...new Set(
      vigentes
        .map((a) => a.division_anio_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [{ data: personas }, etiquetas] = await Promise.all([
    supabase
      .from("persona")
      .select("id, nombre, apellido")
      .eq("club_id", clubId)
      .in("id", personaIds),
    etiquetasDivisionAnio(daIds),
  ]);

  const porPersona = new Map<string, RolActivoDePersona[]>();
  for (const fila of vigentes) {
    const rol = fila.rol;
    if (!rol || Array.isArray(rol) || rol.fijo) continue;
    const item: RolActivoDePersona = {
      rolId: fila.rol_id,
      nombre: rol.nombre,
      alcance: rol.alcance as AlcanceRol,
      divisionAnioId: fila.division_anio_id,
      deporteId: fila.deporte_id,
      actividadId: fila.actividad_id,
      etiquetaDivisionAnio: fila.division_anio_id
        ? (etiquetas.get(fila.division_anio_id) ?? null)
        : null,
      permisos: permisosEfectivosDelRol({
        fijo: rol.fijo,
        clave: rol.clave,
        permisos: rol.permisos ?? [],
      }),
    };
    const lista = porPersona.get(fila.persona_id) ?? [];
    lista.push(item);
    porPersona.set(fila.persona_id, lista);
  }

  const out: PersonaOpcionSimulacion[] = [];
  for (const p of personas ?? []) {
    const roles = porPersona.get(p.id);
    if (!roles || roles.length === 0) continue;
    out.push({
      id: p.id,
      nombre: p.nombre,
      apellido: p.apellido,
      rolesActivos: roles,
      etiqueta: `${p.apellido}, ${p.nombre}`,
    });
  }
  out.sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es"));
  return out;
}

export async function rolesParaSimular(
  clubId: string,
): Promise<RolCatalogoSimulacion[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rol")
    .select("id, nombre, alcance, permisos, fijo, clave")
    .eq("fijo", false)
    .eq("club_id", clubId)
    .in("alcance", ["club", "division_anio"])
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    nombre: r.nombre,
    alcance: r.alcance as AlcanceRol,
    permisos: permisosEfectivosDelRol({
      fijo: r.fijo,
      clave: r.clave,
      permisos: r.permisos ?? [],
    }),
    fijo: r.fijo,
  }));
}

async function etiquetasDivisionAnio(
  ids: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, anio, division_id, deporte_id")
    .in("id", ids);
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return out;

  const divisionIds = [...new Set(filas.map((f) => f.division_id))];
  const deporteIds = [...new Set(filas.map((f) => f.deporte_id))];
  const [{ data: divisiones }, { data: deportes }] = await Promise.all([
    supabase.from("division").select("id, nombre").in("id", divisionIds),
    supabase.from("deporte").select("id, nombre").in("id", deporteIds),
  ]);
  const divPorId = new Map((divisiones ?? []).map((d) => [d.id, d.nombre]));
  const depPorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));

  for (const fila of filas) {
    const dep = depPorId.get(fila.deporte_id) ?? "Deporte";
    const div = divPorId.get(fila.division_id) ?? "División";
    out.set(fila.id, `${dep} ${div} ${fila.anio}`);
  }
  return out;
}

export async function etiquetasDaDelClub(
  clubId: string,
): Promise<Record<string, string>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id")
    .eq("club_id", clubId);
  if (error) throw error;
  const ids = (data ?? []).map((f) => f.id);
  const map = await etiquetasDivisionAnio(ids);
  return Object.fromEntries(map);
}
