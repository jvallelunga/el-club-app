import "server-only";

import {
  clubNoAfiliadoEnPicker,
  esEstadoClubNoAfiliado,
  urlLogoRival,
  type EstadoClubNoAfiliado,
  type RivalExternoDetalle,
  type RivalExternoEnLista,
} from "@/dominio/rival-externo";
import type { RivalParaSumar } from "@/dominio/invitacion-torneo";
import { urlYClaveAnon } from "../env-supabase";
import { supabaseServidor } from "../supabase-servidor";

export type { RivalExternoDetalle, RivalExternoEnLista };

function estadoDe(valor: string): EstadoClubNoAfiliado {
  return esEstadoClubNoAfiliado(valor) ? valor : "aprobado";
}

async function deportesDeRivales(
  ids: string[],
): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>();
  if (ids.length === 0) return mapa;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rival_externo_deporte")
    .select("rival_id, deporte_id")
    .in("rival_id", ids);
  if (error) throw new Error(error.message);
  for (const fila of data ?? []) {
    const lista = mapa.get(fila.rival_id) ?? [];
    lista.push(fila.deporte_id);
    mapa.set(fila.rival_id, lista);
  }
  return mapa;
}

export async function listarRivalesExternos(): Promise<RivalExternoEnLista[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rival_externo")
    .select(
      "id, nombre, logo_ruta, color_principal, color_2, estado, creado_por_club_id",
    )
    .order("nombre");
  if (error) throw new Error(error.message);
  const base = urlYClaveAnon().url;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    logoUrl: urlLogoRival(base, fila.logo_ruta),
    colorPrincipal: fila.color_principal,
    color2: fila.color_2,
    estado: estadoDe(fila.estado),
    creadoPorClubId: fila.creado_por_club_id,
  }));
}

export async function listarClubesNoAfiliadosParaTorneo(params: {
  deporteId: string;
  clubCreadorId: string | null;
}): Promise<RivalParaSumar[]> {
  const lista = await listarRivalesExternos();
  const deportes = await deportesDeRivales(lista.map((item) => item.id));
  return lista
    .filter((item) =>
      clubNoAfiliadoEnPicker(
        {
          estado: item.estado,
          creadoPorClubId: item.creadoPorClubId,
          deporteIds: deportes.get(item.id) ?? [],
        },
        params,
      ),
    )
    .map((item) => ({ id: item.id, nombre: item.nombre }));
}

export async function rivalExterno(
  rivalId: string,
): Promise<RivalExternoDetalle | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rival_externo")
    .select(
      "id, nombre, logo_ruta, color_principal, color_2, telefono, email, direccion, web, ubicacion, estado, creado_por_club_id",
    )
    .eq("id", rivalId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const [
    { data: redes, error: errorRedes },
    { data: sedes, error: errorSedes },
    { data: deportes, error: errorDeportes },
  ] = await Promise.all([
    supabase
      .from("rival_externo_red_social")
      .select("red, etiqueta, valor, orden")
      .eq("rival_id", rivalId)
      .order("orden"),
    supabase
      .from("rival_externo_sede")
      .select("nombre, direccion, maps_url")
      .eq("rival_id", rivalId)
      .order("nombre"),
    supabase
      .from("rival_externo_deporte")
      .select("deporte_id")
      .eq("rival_id", rivalId),
  ]);
  if (errorRedes) throw new Error(errorRedes.message);
  if (errorSedes) throw new Error(errorSedes.message);
  if (errorDeportes) throw new Error(errorDeportes.message);

  return {
    id: data.id,
    nombre: data.nombre,
    logoUrl: urlLogoRival(urlYClaveAnon().url, data.logo_ruta),
    logoRuta: data.logo_ruta,
    colorPrincipal: data.color_principal,
    color2: data.color_2,
    telefono: data.telefono ?? "",
    email: data.email ?? "",
    direccion: data.direccion ?? "",
    web: data.web ?? "",
    ubicacion: data.ubicacion ?? "",
    estado: estadoDe(data.estado),
    redes: (redes ?? []).map((red) => ({
      red: red.red,
      etiqueta: red.etiqueta ?? "",
      valor: red.valor,
    })),
    sedes: (sedes ?? []).map((sede) => ({
      nombre: sede.nombre,
      direccion: sede.direccion ?? "",
      mapsUrl: sede.maps_url ?? "",
    })),
    deporteIds: (deportes ?? []).map((fila) => fila.deporte_id),
    creadoPorClubId: data.creado_por_club_id,
  };
}
