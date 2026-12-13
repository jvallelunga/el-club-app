import "server-only";

import type { Sexo } from "@/dominio/condicion";
import {
  BUCKET_FOTOS_PERSONAS,
  fotoParaMostrar,
  fotosFirmadas,
  type PeriodoMembresia,
  type Persona,
} from "@/dominio/personas";
import { supabaseServidor } from "../supabase-servidor";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

export function sexoGuardado(valor: string): Sexo {
  if (valor === "M" || valor === "F") return valor;
  throw new Error("Sexo de persona desconocido.");
}

/** Personas del club con períodos de membresía, por apellido y nombre. */
export async function personasDelClub(clubId: string): Promise<Persona[]> {
  const supabase = await supabaseServidor();
  const [{ data, error }, { data: periodos, error: errorPeriodos }] =
    await Promise.all([
      supabase
        .from("persona")
        .select(
          "id, nombre, apellido, documento, nacimiento, sexo, email, telefono, usuario_id, foto_ruta, foto_bucket",
        )
        .eq("club_id", clubId)
        .order("apellido")
        .order("nombre"),
      supabase
        .from("membresia_socio")
        .select("id, persona_id, alta, baja, motivo_baja")
        .eq("club_id", clubId)
        .order("alta"),
    ]);
  if (error) throw error;
  if (errorPeriodos) throw errorPeriodos;

  const porPersona = new Map<string, PeriodoMembresia[]>();
  for (const fila of periodos ?? []) {
    const lista = porPersona.get(fila.persona_id) ?? [];
    lista.push({
      id: fila.id,
      alta: fila.alta,
      baja: fila.baja,
      motivoBaja: fila.motivo_baja,
    });
    porPersona.set(fila.persona_id, lista);
  }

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
    periodos: porPersona.get(fila.id) ?? [],
    ...fotoParaMostrar(fila.foto_ruta, firmas),
  }));
}
