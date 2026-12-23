"use server";

import { revalidatePath } from "next/cache";
import { errorSiNoPuedeEditarPredio } from "@/dominio/permisos";
import { errorDelPredio, predioParaGuardar, type DatosPredio } from "@/dominio/predio";
import {
  CLAVE_TIPO_OTRA,
  esClaveTipoInstalacion,
  type ClaveTipoInstalacion,
} from "@/dominio/tipos-instalacion";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";
import type { ResultadoSimple } from "@/dominio/resultado";

/**
 * Guarda el origen, el área, las instalaciones ubicadas, los elementos de
 * referencia (con caminos y vallas) y los elementos personalizados del predio
 * de una sede, con su descripción y su lugar en la leyenda, todo junto. Solo
 * el Super Admin.
 */
export async function guardarPredio(
  clubId: string,
  sedeId: string,
  datos: DatosPredio,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  const permiso = errorSiNoPuedeEditarPredio(sesion);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data: sede } = await supabase
    .from("sede")
    .select("id, club:club_id (slug, elemento_personalizado (id)), instalacion (id, tipo)")
    .eq("id", sedeId)
    .eq("club_id", clubId)
    .maybeSingle();
  if (!sede) return { ok: false, error: "No encontramos esa sede." };

  // Igual que sedePorId: un tipo que el código no conoce cuenta como «Otra».
  const tiposDeLaSede = new Map<string, ClaveTipoInstalacion>(
    sede.instalacion.map((i) => [
      i.id,
      esClaveTipoInstalacion(i.tipo) ? i.tipo : CLAVE_TIPO_OTRA,
    ]),
  );
  const club = sede.club as { slug: string; elemento_personalizado: { id: string }[] } | null;
  const elementosDelClub = new Set(club?.elemento_personalizado.map((e) => e.id));
  // Lo que se borró mientras se editaba ya no se ubica.
  const lista = <T,>(valor: T[] | undefined) => (Array.isArray(valor) ? valor : []);
  const deLaSede = {
    ...datos,
    instalaciones: lista(datos?.instalaciones).filter((i) => tiposDeLaSede.has(i?.instalacionId)),
    personalizados: lista(datos?.personalizados).filter((p) => elementosDelClub.has(p?.elementoId)),
  };

  const invalido = errorDelPredio(deLaSede, tiposDeLaSede, elementosDelClub);
  if (invalido) return { ok: false, error: invalido };
  const { origen, area, instalaciones, referencias, lineas, personalizados } =
    predioParaGuardar(deLaSede);

  const { error } = await supabase.rpc("guardar_predio", {
    p_sede_id: sedeId,
    p_origen_lat: origen.lat,
    p_origen_lng: origen.lng,
    p_area: area,
    p_instalaciones: instalaciones.map((i) => ({
      instalacion_id: i.instalacionId,
      este: i.posicion[0],
      norte: i.posicion[1],
      rotacion: i.rotacion,
      medidas: i.medidas,
      descripcion: i.descripcion,
      orden_leyenda: i.ordenLeyenda,
    })),
    // Los caminos y las vallas van con los demás elementos de referencia, con
    // sus puntos en vez de posición y rotación (#47).
    p_referencias: [
      ...referencias.map((r) => ({
        id: r.id,
        tipo: r.tipo,
        nombre: r.nombre,
        este: r.posicion[0],
        norte: r.posicion[1],
        rotacion: r.rotacion,
        medidas: r.medidas,
        descripcion: r.descripcion,
        orden_leyenda: r.ordenLeyenda,
      })),
      ...lineas.map((l) => ({
        id: l.id,
        tipo: l.tipo,
        nombre: l.nombre,
        puntos: l.puntos,
        medidas: l.medidas,
        descripcion: l.descripcion,
        orden_leyenda: l.ordenLeyenda,
      })),
    ],
    p_personalizados: personalizados.map((p) => ({
      id: p.id,
      elemento_id: p.elementoId,
      este: p.posicion[0],
      norte: p.posicion[1],
      rotacion: p.rotacion,
      escala: p.escala,
      descripcion: p.descripcion,
      orden_leyenda: p.ordenLeyenda,
    })),
  });
  if (error) {
    return { ok: false, error: "No se pudo guardar el predio. Probá de nuevo." };
  }

  if (club) {
    revalidatePath(`/c/${club.slug}/club/sedes/${sedeId}`);
    // La Inicio muestra el predio si el club tiene una sola sede (#44).
    revalidatePath(`/c/${club.slug}`);
  }
  return { ok: true };
}
