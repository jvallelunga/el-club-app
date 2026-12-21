import "server-only";

import { CONDICION_VACIA, validarCondicion, type Condicion } from "@/dominio/condicion";
import {
  BUCKET_LOGOS_TORNEO,
  esCriterioDesempate,
  esTipoBonusOfensivo,
  puedeBorrarTorneo,
  puedeCambiarDeporteYAnio,
  torneoSoloLectura,
  type CriterioDesempate,
  type DeporteParaTorneo,
  type PuntuacionTorneo,
  type TorneoDetalle,
  type TorneoEnLista,
} from "@/dominio/torneo";
import { urlYClaveAnon } from "../env-supabase";
import { supabaseServidor } from "../supabase-servidor";

export type { TorneoDetalle, TorneoEnLista };

export function urlLogoTorneo(ruta: string | null | undefined): string | null {
  if (!ruta) return null;
  const base = urlYClaveAnon().url.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${BUCKET_LOGOS_TORNEO}/${ruta}`;
}

function puntuacionDeFila(fila: {
  puntos_ganado: number;
  puntos_empate: number;
  puntos_perdido: number;
  bonus_ofensivo_tipo: string | null;
  bonus_ofensivo_n: number | null;
  bonus_ofensivo_puntos: number | null;
  bonus_defensivo_margen: number | null;
  bonus_defensivo_puntos: number | null;
}): PuntuacionTorneo {
  const tipo = fila.bonus_ofensivo_tipo;
  return {
    ganado: fila.puntos_ganado,
    empate: fila.puntos_empate,
    perdido: fila.puntos_perdido,
    bonusOfensivo:
      tipo !== null &&
      esTipoBonusOfensivo(tipo) &&
      fila.bonus_ofensivo_n !== null &&
      fila.bonus_ofensivo_puntos !== null
        ? { tipo, n: fila.bonus_ofensivo_n, puntos: fila.bonus_ofensivo_puntos }
        : null,
    bonusDefensivo:
      fila.bonus_defensivo_margen !== null && fila.bonus_defensivo_puntos !== null
        ? { margen: fila.bonus_defensivo_margen, puntos: fila.bonus_defensivo_puntos }
        : null,
  };
}

function desempateDeFila(valores: string[]): CriterioDesempate[] {
  return valores.filter(esCriterioDesempate);
}

function condicionDeFila(valor: unknown): Condicion {
  const leida = validarCondicion(valor);
  return leida.ok ? leida.condicion : CONDICION_VACIA;
}

const COLUMNAS =
  "id, club_id, nombre, logo_ruta, deporte_id, anio, condicion, puntos_ganado, puntos_empate, puntos_perdido, bonus_ofensivo_tipo, bonus_ofensivo_n, bonus_ofensivo_puntos, bonus_defensivo_margen, bonus_defensivo_puntos, desempate, deporte:deporte_id (nombre)";

type FilaTorneo = {
  id: string;
  club_id: string | null;
  nombre: string;
  logo_ruta: string | null;
  deporte_id: string;
  anio: number;
  condicion: unknown;
  puntos_ganado: number;
  puntos_empate: number;
  puntos_perdido: number;
  bonus_ofensivo_tipo: string | null;
  bonus_ofensivo_n: number | null;
  bonus_ofensivo_puntos: number | null;
  bonus_defensivo_margen: number | null;
  bonus_defensivo_puntos: number | null;
  desempate: string[];
  deporte: { nombre: string } | { nombre: string }[] | null;
};

function nombreDeporte(fila: FilaTorneo): string {
  if (!fila.deporte) return "";
  return Array.isArray(fila.deporte) ? (fila.deporte[0]?.nombre ?? "") : fila.deporte.nombre;
}

async function detalleDeFila(fila: FilaTorneo, anioEnCurso: number): Promise<TorneoDetalle> {
  const supabase = await supabaseServidor();
  const { count, error } = await supabase
    .from("invitacion_torneo")
    .select("id", { count: "exact", head: true })
    .eq("torneo_id", fila.id)
    .eq("estado", "aceptada");
  if (error) throw error;
  const divisionesAnioAnotadas = count ?? 0;
  const [{ count: confirmados, error: errorConfirmados }, { count: propuestas, error: errorPropuestas }] =
    await Promise.all([
      supabase
        .from("partido_torneo")
        .select("id", { count: "exact", head: true })
        .eq("torneo_id", fila.id)
        .not("confirmado_en", "is", null),
      supabase
        .from("propuesta_resultado")
        .select("id, partido_torneo!inner(torneo_id)", { count: "exact", head: true })
        .eq("partido_torneo.torneo_id", fila.id),
    ]);
  if (errorConfirmados) throw errorConfirmados;
  if (errorPropuestas) throw errorPropuestas;
  const hayResultadoConfirmado = (confirmados ?? 0) > 0;
  const hayPropuestaPendiente = (propuestas ?? 0) > 0;
  const soloLectura = torneoSoloLectura(fila.anio, anioEnCurso);
  return {
    id: fila.id,
    clubId: fila.club_id,
    nombre: fila.nombre,
    logoUrl: urlLogoTorneo(fila.logo_ruta),
    logoRuta: fila.logo_ruta,
    deporteId: fila.deporte_id,
    deporteNombre: nombreDeporte(fila),
    anio: fila.anio,
    condicion: condicionDeFila(fila.condicion),
    puntuacion: puntuacionDeFila(fila),
    desempate: desempateDeFila(fila.desempate ?? []),
    soloLectura,
    deporteYAnioFijos: !puedeCambiarDeporteYAnio(divisionesAnioAnotadas),
    puedeBorrar:
      !soloLectura &&
      puedeBorrarTorneo({
        hayResultadoConfirmado,
        hayPropuestaPendiente,
      }),
  };
}

export async function torneosDelClub(
  clubId: string,
): Promise<TorneoEnLista[]> {
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: invitaciones, error: errorInvitaciones }] =
    await Promise.all([
      supabase
        .from("torneo")
        .select(COLUMNAS)
        .eq("club_id", clubId)
        .order("anio", { ascending: false })
        .order("nombre", { ascending: true }),
      supabase.from("invitacion_torneo").select("torneo_id").eq("club_id", clubId),
    ]);
  if (error) throw error;
  if (errorInvitaciones) throw errorInvitaciones;
  const propios = (data ?? []) as FilaTorneo[];
  const idsPropios = new Set(propios.map((fila) => fila.id));
  const idsInvitados = [
    ...new Set(
      (invitaciones ?? [])
        .map((fila) => fila.torneo_id)
        .filter((id) => !idsPropios.has(id)),
    ),
  ];
  let invitados: FilaTorneo[] = [];
  if (idsInvitados.length > 0) {
    const { data: filas, error: errorInvitados } = await supabase
      .from("torneo")
      .select(COLUMNAS)
      .in("id", idsInvitados);
    if (errorInvitados) throw errorInvitados;
    invitados = (filas ?? []) as FilaTorneo[];
  }
  return [...propios, ...invitados]
    .sort((a, b) => b.anio - a.anio || a.nombre.localeCompare(b.nombre, "es"))
    .map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      anio: fila.anio,
      deporteNombre: nombreDeporte(fila),
      logoUrl: urlLogoTorneo(fila.logo_ruta),
    }));
}

export async function torneosExternos(): Promise<TorneoEnLista[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .select(COLUMNAS)
    .is("club_id", null)
    .order("anio", { ascending: false })
    .order("nombre", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as FilaTorneo[]).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    anio: fila.anio,
    deporteNombre: nombreDeporte(fila),
    logoUrl: urlLogoTorneo(fila.logo_ruta),
  }));
}

export async function torneoDelClub(
  clubId: string,
  torneoId: string,
  anioEnCurso: number,
): Promise<TorneoDetalle | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .select(COLUMNAS)
    .eq("id", torneoId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const fila = data as FilaTorneo;
  if (fila.club_id !== clubId) {
    const { data: invitacion, error: errorInvitacion } = await supabase
      .from("invitacion_torneo")
      .select("id")
      .eq("torneo_id", torneoId)
      .eq("club_id", clubId)
      .limit(1)
      .maybeSingle();
    if (errorInvitacion) throw errorInvitacion;
    if (!invitacion) return null;
  }
  return detalleDeFila(fila, anioEnCurso);
}

export async function torneoExterno(
  torneoId: string,
  anioEnCurso: number,
): Promise<TorneoDetalle | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("torneo")
    .select(COLUMNAS)
    .eq("id", torneoId)
    .is("club_id", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return detalleDeFila(data as FilaTorneo, anioEnCurso);
}

export async function deportesParaTorneoDelClub(
  clubId: string,
  deporteActualId?: string,
): Promise<DeporteParaTorneo[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("deporte_id, archivado_en, deporte:deporte_id (id, nombre, borrado_en)")
    .eq("club_id", clubId);
  if (error) throw error;
  const deportes: DeporteParaTorneo[] = [];
  for (const fila of data ?? []) {
    const deporte = Array.isArray(fila.deporte) ? fila.deporte[0] : fila.deporte;
    if (!deporte) continue;
    const esActual = deporte.id === deporteActualId;
    if (!esActual && (fila.archivado_en || deporte.borrado_en)) continue;
    deportes.push({ id: deporte.id, nombre: deporte.nombre });
  }
  return deportes.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function deportesParaTorneoExterno(): Promise<DeporteParaTorneo[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("deporte")
    .select("id, nombre")
    .is("borrado_en", null)
    .order("nombre", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
