import "server-only";

import type { Sexo } from "@/dominio/condicion";
import { BUCKET_FOTOS_SOCIOS, type Socio } from "@/dominio/socios";
import { supabaseServidor } from "../supabase-servidor";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

function sexoGuardado(valor: string): Sexo {
  if (valor === "M" || valor === "F") return valor;
  throw new Error("Sexo de socio desconocido.");
}

/** Los socios del club, por apellido y nombre. La foto, si hay, es una URL firmada. */
export async function sociosDelClub(clubId: string): Promise<Socio[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("socio")
    .select("id, nombre, apellido, documento, nacimiento, sexo, foto_ruta")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;

  const filas = data ?? [];
  const rutas = filas.flatMap((fila) => (fila.foto_ruta ? [fila.foto_ruta] : []));
  const firmas = new Map<string, string>();
  if (rutas.length > 0) {
    const { data: firmadas, error: errorFirmas } = await supabase.storage
      .from(BUCKET_FOTOS_SOCIOS)
      .createSignedUrls(rutas, VIGENCIA_FOTO_SEGUNDOS);
    if (errorFirmas) throw errorFirmas;
    for (const item of firmadas ?? []) {
      if (!item.path || !item.signedUrl) {
        throw new Error(item.error ?? "No se pudo mostrar la foto.");
      }
      firmas.set(item.path, item.signedUrl);
    }
  }

  return filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
    nacimiento: fila.nacimiento,
    sexo: sexoGuardado(fila.sexo),
    fotoUrl: fila.foto_ruta ? (firmas.get(fila.foto_ruta) ?? null) : null,
  }));
}
