"use server";

import { revalidatePath } from "next/cache";
import { sePuedeArmarElAnio } from "@/dominio/archivado";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { EntradaSesionPuntual } from "@/dominio/sesion-entrenamiento";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenSesiones } from "../almacen-sesiones";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { materializarDivisionAnio } from "../division-anio";
import {
  agregarEntrenamientoExtra,
  reprogramarSesionEnDivisionAnio,
  suspenderSesionEnDivisionAnio,
} from "../sesiones";
import { supabaseServidor } from "../supabase-servidor";

function entradaSegura(entrada: EntradaSesionPuntual): EntradaSesionPuntual {
  const modo = entrada?.modoLugar === "externo" ? "externo" : "instalacion";
  return {
    fecha: String(entrada?.fecha ?? ""),
    horaInicio: String(entrada?.horaInicio ?? ""),
    horaFin: String(entrada?.horaFin ?? ""),
    modoLugar: modo,
    instalacionId: String(entrada?.instalacionId ?? ""),
    nota: String(entrada?.nota ?? ""),
    lugarExterno: String(entrada?.lugarExterno ?? ""),
    lugarExternoMapsUrl: String(entrada?.lugarExternoMapsUrl ?? ""),
  };
}

async function revalidar(clubId: string, deporteId: string, divisionId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("club").select("slug").eq("id", clubId).maybeSingle();
  if (data?.slug) {
    revalidatePath(`/c/${data.slug}/deportes/${deporteId}/divisiones/${divisionId}`);
  }
}

async function divisionDelDeporte(
  clubId: string,
  deporteId: string,
  divisionId: string,
): Promise<boolean> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division")
    .select("id")
    .eq("id", divisionId)
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function rechazoSiNoSeEdita(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
): Promise<string | null> {
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "entrenamientos.gestionar_cronograma",
    enAlgunAlcance: true,
  });
  if (permiso) return permiso;
  const archivado = await mensajeSiArchivado(await supabaseServidor(), {
    clubId,
    deporteId,
    divisionId,
  });
  if (archivado) return archivado;
  const anioEnCurso = new Date().getFullYear();
  if (!sePuedeArmarElAnio({ anio, anioEnCurso, archivado: false })) {
    return MENSAJE_ESQUEMA_SOLO_LECTURA;
  }
  const supabase = await supabaseServidor();
  const { data: anioFila } = await supabase
    .from("division_anio")
    .select("id")
    .eq("club_id", clubId)
    .eq("division_id", divisionId)
    .eq("anio", anio)
    .maybeSingle();
  const divisionAnioId =
    anioFila?.id ??
    (
      await materializarDivisionAnio(
        { id: divisionId, clubId, deporteId },
        anio,
        almacenDivisionAnio(supabase),
      )
    ).id;
  const { error: permisoEnDivision } = await errorSiFaltaPermiso({
    clubId,
    codigo: "entrenamientos.gestionar_cronograma",
    divisionAnioId,
  });
  if (permisoEnDivision) return permisoEnDivision;
  return null;
}

/** Cambia fecha, horario o lugar de una sola sesión. */
export async function reprogramarSesionDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  sesionId: string,
  entrada: EntradaSesionPuntual,
): Promise<ResultadoSimple> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const resultado = await reprogramarSesionEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        sesionId,
        entrada: entradaSegura(entrada),
      },
      almacenSesiones(await supabaseServidor()),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo reprogramar la sesión. Probá de nuevo." };
  }
}

/** Suspende la sesión. El motivo puede ir vacío. */
export async function suspenderSesionDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  sesionId: string,
  motivo: string,
): Promise<ResultadoSimple> {
  return fijarSuspension(clubId, deporteId, divisionId, anio, sesionId, true, motivo);
}

/** Vuelve a la sesión al horario y lugar que tenía, sin el motivo. */
export async function reactivarSesionDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  sesionId: string,
): Promise<ResultadoSimple> {
  return fijarSuspension(clubId, deporteId, divisionId, anio, sesionId, false, "");
}

async function fijarSuspension(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  sesionId: string,
  suspendida: boolean,
  motivo: string,
): Promise<ResultadoSimple> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const resultado = await suspenderSesionEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        sesionId,
        motivo,
        suspendida,
      },
      almacenSesiones(await supabaseServidor()),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return {
      ok: false,
      error: suspendida
        ? "No se pudo suspender la sesión. Probá de nuevo."
        : "No se pudo reactivar la sesión. Probá de nuevo.",
    };
  }
}

/** Entrenamiento suelto, fuera del esquema, con fecha dentro del año. */
export async function agregarEntrenamientoExtraDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  entrada: EntradaSesionPuntual,
): Promise<ResultadoConId> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const supabase = await supabaseServidor();
    const resultado = await agregarEntrenamientoExtra(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        entrada: entradaSegura(entrada),
      },
      almacenSesiones(supabase),
      async () => {
        await materializarDivisionAnio(
          { id: divisionId, clubId, deporteId },
          anio,
          almacenDivisionAnio(supabase),
        );
      },
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo agregar el entrenamiento. Probá de nuevo." };
  }
}
