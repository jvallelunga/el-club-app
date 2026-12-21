"use server";

import { revalidatePath } from "next/cache";
import { sePuedeArmarElAnio } from "@/dominio/archivado";
import { MENSAJE_ESQUEMA_SOLO_LECTURA } from "@/dominio/esquema-semanal";
import { fechaLocal } from "@/dominio/sesion-entrenamiento";
import type { EntradaEsquemaSemanal } from "@/dominio/esquema-semanal";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { almacenDivisionAnio } from "../almacen-division-anio";
import { almacenEsquemaSemanal } from "../almacen-esquema-semanal";
import { almacenSesiones } from "../almacen-sesiones";
import { mensajeSiArchivado } from "../mensaje-archivado";
import { materializarDivisionAnio } from "../division-anio";
import {
  eliminarEsquemaEnDivisionAnio,
  guardarEsquemaEnDivisionAnio,
  guardarPeriodoDeActividadesEnDivisionAnio,
} from "../esquema-semanal";
import { supabaseServidor } from "../supabase-servidor";

function entradaSegura(entrada: EntradaEsquemaSemanal): EntradaEsquemaSemanal {
  const modo = entrada?.modoLugar === "externo" ? "externo" : "instalacion";
  return {
    dias: Array.isArray(entrada?.dias) ? entrada.dias.map((dia) => Number(dia)) : [],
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

/** Crea o edita un esquema. El año se graba en el primer guardado. */
export async function guardarEsquemaDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  esquemaId: string | null,
  entrada: EntradaEsquemaSemanal,
): Promise<ResultadoConId> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const supabase = await supabaseServidor();
    const resultado = await guardarEsquemaEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        esquemaId,
        entrada: entradaSegura(entrada),
        hoy: fechaLocal(),
      },
      almacenEsquemaSemanal(supabase),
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
    return { ok: false, error: "No se pudo guardar el esquema. Probá de nuevo." };
  }
}

/** Borra el esquema. Las sesiones pasadas y las ya cambiadas quedan. */
export async function eliminarEsquemaDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  esquemaId: string,
): Promise<ResultadoSimple> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const supabase = await supabaseServidor();
    const resultado = await eliminarEsquemaEnDivisionAnio(
      {
        divisionId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        esquemaId,
        hoy: fechaLocal(),
      },
      almacenEsquemaSemanal(supabase),
      almacenSesiones(supabase),
    );
    if (!resultado.ok) return resultado;
    await revalidar(clubId, deporteId, divisionId);
    return resultado;
  } catch {
    return { ok: false, error: "No se pudo eliminar el esquema. Probá de nuevo." };
  }
}

/**
 * Fija el inicio y el fin de actividades de la división-año y regenera las
 * sesiones de sus esquemas. Vacíos: vuelve al año completo. El año se graba
 * en el primer guardado.
 */
export async function guardarPeriodoDeActividadesDeLaDivision(
  clubId: string,
  deporteId: string,
  divisionId: string,
  anio: number,
  inicio: string,
  fin: string,
): Promise<ResultadoSimple> {
  const rechazo = await rechazoSiNoSeEdita(clubId, deporteId, divisionId, anio);
  if (rechazo) return { ok: false, error: rechazo };

  try {
    if (!(await divisionDelDeporte(clubId, deporteId, divisionId))) {
      return { ok: false, error: "Esa división ya no está en el deporte." };
    }
    const supabase = await supabaseServidor();
    const resultado = await guardarPeriodoDeActividadesEnDivisionAnio(
      {
        divisionId,
        clubId,
        anio,
        anioEnCurso: new Date().getFullYear(),
        archivado: false,
        inicio: String(inicio ?? ""),
        fin: String(fin ?? ""),
        hoy: fechaLocal(),
      },
      almacenEsquemaSemanal(supabase),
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
    return { ok: false, error: "No se pudo guardar el período. Probá de nuevo." };
  }
}
