import "server-only";

import type { Sexo } from "@/dominio/condicion";
import {
  BUCKET_FOTOS_PERSONAS,
  fotoParaMostrar,
  fotosFirmadas,
  type Persona,
} from "@/dominio/personas";
import { supabaseServidor } from "../supabase-servidor";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

export function sexoGuardado(valor: string): Sexo {
  if (valor === "M" || valor === "F") return valor;
  throw new Error("Sexo de persona desconocido.");
}

/** Personas del club, por apellido y nombre. */
export async function personasDelClub(clubId: string): Promise<Persona[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("persona")
    .select(
      "id, nombre, apellido, documento, nacimiento, sexo, email, telefono, usuario_id, foto_ruta, foto_bucket",
    )
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;

  const filas = data ?? [];
  const porBucket = new Map<string, string[]>();
  for (const fila of filas) {
    if (!fila.foto_ruta) continue;
    const bucket = fila.foto_bucket || BUCKET_FOTOS_PERSONAS;
    const rutas = porBucket.get(bucket) ?? [];
    rutas.push(fila.foto_ruta);
    porBucket.set(bucket, rutas);
  }

  const firmas = new Map<string, string>();
  for (const [bucket, rutas] of porBucket) {
    const { data: firmadas, error: errorFirmas } = await supabase.storage
      .from(bucket)
      .createSignedUrls(rutas, VIGENCIA_FOTO_SEGUNDOS);
    if (!errorFirmas) {
      for (const [ruta, url] of fotosFirmadas(firmadas ?? [])) {
        firmas.set(ruta, url);
      }
    }
  }

  return filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
    nacimiento: fila.nacimiento,
    sexo: sexoGuardado(fila.sexo),
    email: fila.email,
    telefono: fila.telefono,
    usuarioId: fila.usuario_id,
    ...fotoParaMostrar(fila.foto_ruta, firmas),
  }));
}
