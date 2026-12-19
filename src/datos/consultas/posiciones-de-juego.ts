import "server-only";

import {
  posicionesOrdenadas,
  type PosicionDeJuego,
} from "@/dominio/posiciones-de-juego";
import { supabaseServidor } from "../supabase-servidor";

export async function posicionesPorDeporte(): Promise<
  Record<string, PosicionDeJuego[]>
> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("posicion_de_juego")
    .select("id, deporte_id, nombre, orden, ofrecida");
  if (error) throw error;

  const mapa: Record<string, PosicionDeJuego[]> = {};
  for (const fila of data ?? []) {
    const lista = mapa[fila.deporte_id] ?? [];
    lista.push({
      id: fila.id,
      nombre: fila.nombre,
      orden: fila.orden,
      ofrecida: fila.ofrecida,
    });
    mapa[fila.deporte_id] = lista;
  }
  for (const id of Object.keys(mapa)) {
    mapa[id] = posicionesOrdenadas(mapa[id]);
  }
  return mapa;
}
