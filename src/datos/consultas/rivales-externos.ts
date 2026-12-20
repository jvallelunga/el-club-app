import "server-only";

import {
  urlLogoRival,
  type ClubParaVincular,
  type RivalExternoDetalle,
  type RivalExternoEnLista,
} from "@/dominio/rival-externo";
import { listarClubes } from "./clubes";
import { urlYClaveAnon } from "../env-supabase";
import { supabaseServidor } from "../supabase-servidor";

export type { RivalExternoDetalle, RivalExternoEnLista };

export async function listarRivalesExternos(): Promise<RivalExternoEnLista[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rival_externo")
    .select("id, nombre, logo_ruta, color_principal, color_2")
    .order("nombre");
  if (error) throw new Error(error.message);
  const base = urlYClaveAnon().url;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    logoUrl: urlLogoRival(base, fila.logo_ruta),
    colorPrincipal: fila.color_principal,
    color2: fila.color_2,
  }));
}

export async function rivalExterno(
  rivalId: string,
): Promise<RivalExternoDetalle | null> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("rival_externo")
    .select(
      "id, nombre, logo_ruta, color_principal, color_2, telefono, email, direccion, web, club_id, creado_por_club_id",
    )
    .eq("id", rivalId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const [{ data: redes, error: errorRedes }, { data: sedes, error: errorSedes }] =
    await Promise.all([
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
    ]);
  if (errorRedes) throw new Error(errorRedes.message);
  if (errorSedes) throw new Error(errorSedes.message);

  let clubNombre: string | null = null;
  if (data.club_id) {
    const { data: club } = await supabase
      .from("club")
      .select("nombre")
      .eq("id", data.club_id)
      .maybeSingle();
    clubNombre = club?.nombre ?? null;
  }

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
    clubId: data.club_id,
    clubNombre,
    creadoPorClubId: data.creado_por_club_id,
  };
}

export async function clubesParaVincularRival(): Promise<ClubParaVincular[]> {
  const clubes = await listarClubes();
  return clubes.map((club) => ({ id: club.id, nombre: club.nombre }));
}
