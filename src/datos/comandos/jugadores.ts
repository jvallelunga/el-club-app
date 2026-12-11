"use server";

import { revalidatePath } from "next/cache";
import {
  condicionEfectiva,
  CONDICION_VACIA,
  validarCondicion,
  type Condicion,
} from "@/dominio/condicion";
import { errorAlAnotar, idsParaSalidaAutomatica, personaDelSocio } from "@/dominio/jugadores";
import { errorSiNoPuedeAdministrarJugadores } from "@/dominio/permisos";
import type { ResultadoSimple } from "@/dominio/resultado";
import { jugadoresDelDeporte } from "../consultas/jugadores";
import { sexoGuardado } from "../consultas/socios";
import { cargarSesion } from "../consultas/sesion";
import { supabaseServidor } from "../supabase-servidor";

/** Violación de unicidad: el socio ya estaba anotado. */
const YA_ESTABA = "23505";
/** Lo rechaza la RLS: deporte borrado, sin permiso, etc. */
const RECHAZADO_POR_RLS = "42501";

async function revalidar(clubId: string, deporteId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes`);
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/jugadores`);
  }
}

async function deporteParaAnotar(
  deporteId: string,
): Promise<{ condicion: Condicion; borrado: boolean } | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("deporte")
    .select("condicion, borrado_en")
    .eq("id", deporteId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const validacion = validarCondicion(data.condicion);
  return {
    condicion: validacion.ok ? validacion.condicion : CONDICION_VACIA,
    borrado: data.borrado_en !== null,
  };
}

async function condicionDelClub(clubId: string, deporteId: string): Promise<Condicion | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("condicion")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const validacion = validarCondicion(data.condicion);
  return validacion.ok ? validacion.condicion : CONDICION_VACIA;
}

/**
 * Anota un socio como jugador del deporte. Tiene que cumplir la condición
 * efectiva (deporte Y club) y no estar ya anotado.
 */
export async function anotarJugador(
  clubId: string,
  deporteId: string,
  socioId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarJugadores(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const [{ data: socio, error: errorSocio }, deporte, condicionClub] = await Promise.all([
    supabase
      .from("socio")
      .select("id, nacimiento, sexo")
      .eq("id", socioId)
      .eq("club_id", clubId)
      .maybeSingle(),
    deporteParaAnotar(deporteId),
    condicionDelClub(clubId, deporteId),
  ]);
  if (errorSocio) return { ok: false, error: "No se pudo leer el socio. Probá de nuevo." };
  if (!socio) return { ok: false, error: "Ese socio no está en el club." };
  if (!deporte) return { ok: false, error: "Ese deporte no está en el catálogo." };
  if (!condicionClub) return { ok: false, error: "Ese deporte no está en el club." };

  const { data: yaAnotado, error: errorYa } = await supabase
    .from("jugador")
    .select("socio_id")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .eq("socio_id", socioId)
    .maybeSingle();
  if (errorYa) return { ok: false, error: "No se pudo verificar el listado. Probá de nuevo." };

  const rechazo = errorAlAnotar({
    efectiva: condicionEfectiva(deporte.condicion, condicionClub),
    persona: personaDelSocio({
      sexo: sexoGuardado(socio.sexo),
      nacimiento: socio.nacimiento,
    }),
    anioActual: new Date().getFullYear(),
    yaAnotado: yaAnotado !== null,
    deporteBorrado: deporte.borrado,
  });
  if (rechazo) return { ok: false, error: rechazo };

  const { error } = await supabase.from("jugador").insert({
    club_id: clubId,
    deporte_id: deporteId,
    socio_id: socioId,
  });
  if (error) {
    if (error.code === YA_ESTABA) {
      return { ok: false, error: "Ese socio ya está anotado en este deporte." };
    }
    if (error.code === RECHAZADO_POR_RLS) {
      return { ok: false, error: "No se puede anotar en ese deporte." };
    }
    return { ok: false, error: "No se pudo anotar al jugador. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/** Saca al socio del deporte. Sigue siendo socio; deja de ser jugador solo si no le queda otro. */
export async function sacarJugador(
  clubId: string,
  deporteId: string,
  socioId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarJugadores(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("jugador")
    .delete()
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .eq("socio_id", socioId)
    .select("socio_id");
  if (error) return { ok: false, error: "No se pudo sacar al jugador. Probá de nuevo." };
  if (!data?.length) return { ok: false, error: "Ese socio ya no estaba anotado en este deporte." };

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/**
 * Borra los vínculos de quienes ya no cumplen la condición efectiva (#110).
 * Se llama al listar jugadores o al endurecer la condición del club/deporte.
 * No toca el padrón: siguen siendo socios.
 */
export async function aplicarSalidaAutomatica(
  clubId: string,
  deporteId: string,
): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeAdministrarJugadores(await cargarSesion(), clubId);
  if (permiso) return { ok: false, error: permiso };

  const [anotados, deporte, condicionClub] = await Promise.all([
    jugadoresDelDeporte(clubId, deporteId),
    deporteParaAnotar(deporteId),
    condicionDelClub(clubId, deporteId),
  ]);
  if (!deporte) return { ok: false, error: "Ese deporte no está en el catálogo." };
  if (!condicionClub) return { ok: false, error: "Ese deporte no está en el club." };

  const aSalir = idsParaSalidaAutomatica(
    anotados,
    condicionEfectiva(deporte.condicion, condicionClub),
    new Date().getFullYear(),
  );
  if (aSalir.length === 0) return { ok: true };

  const supabase = await supabaseServidor();
  const { error } = await supabase
    .from("jugador")
    .delete()
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .in("socio_id", aSalir);
  if (error) {
    return { ok: false, error: "No se pudo actualizar el listado de jugadores. Probá de nuevo." };
  }

  await revalidar(clubId, deporteId);
  return { ok: true };
}

/**
 * Aplica la salida automática en todos los clubes que tienen el deporte
 * (p. ej. al endurecer la condición del catálogo, #110).
 */
export async function aplicarSalidaAutomaticaDelCatalogo(
  deporteId: string,
): Promise<ResultadoSimple> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("club_id")
    .eq("deporte_id", deporteId);
  if (error) {
    return { ok: false, error: "No se pudo actualizar el listado de jugadores. Probá de nuevo." };
  }
  for (const fila of data ?? []) {
    const resultado = await aplicarSalidaAutomatica(fila.club_id, deporteId);
    if (!resultado.ok) return resultado;
  }
  return { ok: true };
}
