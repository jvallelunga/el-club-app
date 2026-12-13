import "server-only";

import { fotoParaMostrar, fotosFirmadas } from "@/dominio/socios";
import {
  esClavePuestoStaff,
  type ClavePuestoStaff,
  type IntegranteStaff,
} from "@/dominio/staff";
import { sexoGuardado } from "./socios";
import { supabaseServidor } from "../supabase-servidor";

export { personasParaStaff, fichasStaffDelClub, sociosParaStaff } from "./staff-referencias";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

type FilaAsignacion = {
  id: string;
  puesto: string;
  persona_id: string;
  persona: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    sexo: string;
    email: string | null;
    telefono: string | null;
    foto_ruta: string | null;
    foto_bucket: string;
  } | null;
};

function puestoGuardado(valor: string): ClavePuestoStaff {
  if (!esClavePuestoStaff(valor)) {
    throw new Error(`Puesto de staff desconocido: ${valor}`);
  }
  return valor;
}

/**
 * Staff confirmado de una división-año. Vacío hasta asignar o traer.
 * Fotos firmadas desde el bucket de la Persona.
 */
export async function staffDeDivisionAnio(
  clubId: string,
  divisionAnioId: string,
  divisionId: string,
): Promise<IntegranteStaff[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("staff_division_anio")
    .select(
      `
      id,
      puesto,
      persona_id,
      persona!staff_division_anio_persona_club_fkey (
        nombre, apellido, documento, nacimiento, sexo, email, telefono, foto_ruta, foto_bucket
      )
    `,
    )
    .eq("club_id", clubId)
    .eq("division_anio_id", divisionAnioId);
  if (error) throw error;

  const filas = (data ?? []) as unknown as FilaAsignacion[];
  const porBucket = new Map<string, string[]>();
  for (const fila of filas) {
    if (!fila.persona?.foto_ruta) continue;
    const bucket = fila.persona.foto_bucket || "fotos-socios";
    const rutas = porBucket.get(bucket) ?? [];
    rutas.push(fila.persona.foto_ruta);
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

  const lista: IntegranteStaff[] = [];
  for (const fila of filas) {
    if (!fila.persona) continue;
    const puesto = puestoGuardado(fila.puesto);
    const foto = fotoParaMostrar(fila.persona.foto_ruta, firmas);
    lista.push({
      id: fila.id,
      divisionId,
      puesto,
      nombre: fila.persona.nombre,
      apellido: fila.persona.apellido,
      documento: fila.persona.documento,
      personaId: fila.persona_id,
      nacimiento: fila.persona.nacimiento,
      sexo: sexoGuardado(fila.persona.sexo),
      email: fila.persona.email,
      telefono: fila.persona.telefono,
      ...foto,
    });
  }

  lista.sort(
    (a, b) =>
      a.puesto.localeCompare(b.puesto) ||
      a.apellido.localeCompare(b.apellido, "es") ||
      a.nombre.localeCompare(b.nombre, "es"),
  );
  return lista;
}
