import "server-only";

import { puestoStaffDesdeClaveRol } from "@/dominio/asignacion-roles";
import { fotoParaMostrar, fotosFirmadas } from "@/dominio/socios";
import type { IntegranteStaff } from "@/dominio/staff";
import { sexoGuardado } from "./socios";
import { supabaseServidor } from "../supabase-servidor";

export { personasParaStaff, fichasStaffDelClub, sociosParaStaff } from "./staff-referencias";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

type FilaAsignacion = {
  id: string;
  alta: string;
  rol_id: string;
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

/**
 * Staff confirmado de una división-año, desde roles de alcance division_anio.
 * Fotos firmadas desde el bucket de la Persona.
 */
export async function staffDeDivisionAnio(
  clubId: string,
  divisionAnioId: string,
  divisionId: string,
): Promise<IntegranteStaff[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("asignacion_rol")
    .select(
      `
      id,
      alta,
      rol_id,
      persona_id,
      persona!asignacion_rol_persona_club_fkey (
        nombre, apellido, documento, nacimiento, sexo, email, telefono, foto_ruta, foto_bucket
      )
    `,
    )
    .eq("club_id", clubId)
    .eq("division_anio_id", divisionAnioId)
    .is("baja", null);
  if (error) throw error;

  const filas = (data ?? []) as unknown as FilaAsignacion[];
  const rolIds = [...new Set(filas.map((f) => f.rol_id))];
  const { data: roles } =
    rolIds.length > 0
      ? await supabase.from("rol").select("id, nombre, clave").in("id", rolIds)
      : { data: [] };
  const rolPorId = new Map((roles ?? []).map((r) => [r.id, r]));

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
    const rol = rolPorId.get(fila.rol_id);
    const foto = fotoParaMostrar(fila.persona.foto_ruta, firmas);
    lista.push({
      id: fila.id,
      divisionId,
      puesto: puestoStaffDesdeClaveRol(rol?.clave ?? null),
      nombreRol: rol?.nombre ?? "Rol",
      desde: fila.alta,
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
      a.nombreRol.localeCompare(b.nombreRol, "es") ||
      a.apellido.localeCompare(b.apellido, "es") ||
      a.nombre.localeCompare(b.nombre, "es"),
  );
  return lista;
}
