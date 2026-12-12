import "server-only";

import { fotoParaMostrar, fotosFirmadas } from "@/dominio/socios";
import {
  BUCKET_FOTOS_STAFF,
  esClavePuestoStaff,
  type ClavePuestoStaff,
  type IntegranteStaff,
  type PersonaReferencia,
} from "@/dominio/staff";
import { sexoGuardado } from "./socios";
import { supabaseServidor } from "../supabase-servidor";

const VIGENCIA_FOTO_SEGUNDOS = 60 * 60;

type FilaAsignacion = {
  id: string;
  division_id: string;
  puesto: string;
  socio_id: string | null;
  staff_persona_id: string | null;
  socio: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    sexo: string;
    foto_ruta: string | null;
  } | null;
  staff_persona: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    sexo: string;
    email: string | null;
    telefono: string | null;
    foto_ruta: string | null;
  } | null;
};

function puestoGuardado(valor: string): ClavePuestoStaff {
  if (!esClavePuestoStaff(valor)) {
    throw new Error(`Puesto de staff desconocido: ${valor}`);
  }
  return valor;
}

/** Fichas propias del club (para resolver documento y listar referencias). */
export async function fichasStaffDelClub(
  clubId: string,
): Promise<PersonaReferencia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("staff_persona")
    .select("id, nombre, apellido, documento")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
  }));
}

/** Referencias de socios del club (id + documento + nombre) para asignar staff. */
export async function sociosParaStaff(
  clubId: string,
): Promise<PersonaReferencia[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("socio")
    .select("id, nombre, apellido, documento")
    .eq("club_id", clubId)
    .order("apellido")
    .order("nombre");
  if (error) throw error;
  return (data ?? []).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    apellido: fila.apellido,
    documento: fila.documento,
  }));
}

/**
 * Integrantes del staff de las divisiones del deporte, agrupados por división.
 * Fotos firmadas (socio o ficha); si falla una firma, la fila igual se muestra.
 */
export async function staffPorDivisionDelDeporte(
  clubId: string,
  deporteId: string,
): Promise<Record<string, IntegranteStaff[]>> {
  const supabase = await supabaseServidor();
  const { data: divisiones, error: errorDiv } = await supabase
    .from("division")
    .select("id")
    .eq("club_id", clubId)
    .eq("deporte_id", deporteId);
  if (errorDiv) throw errorDiv;
  const ids = (divisiones ?? []).map((fila) => fila.id);
  const porDivision: Record<string, IntegranteStaff[]> = {};
  for (const id of ids) porDivision[id] = [];
  if (ids.length === 0) return porDivision;

  const { data, error } = await supabase
    .from("staff_division")
    .select(
      `
      id,
      division_id,
      puesto,
      socio_id,
      staff_persona_id,
      socio!staff_division_socio_club_fkey (
        nombre, apellido, documento, nacimiento, sexo, foto_ruta
      ),
      staff_persona!staff_division_staff_persona_club_fkey (
        nombre, apellido, documento, nacimiento, sexo, email, telefono, foto_ruta
      )
    `,
    )
    .eq("club_id", clubId)
    .in("division_id", ids);
  if (error) throw error;

  const filas = (data ?? []) as unknown as FilaAsignacion[];
  const rutasSocios: string[] = [];
  const rutasStaff: string[] = [];
  for (const fila of filas) {
    if (fila.socio?.foto_ruta) rutasSocios.push(fila.socio.foto_ruta);
    if (fila.staff_persona?.foto_ruta) rutasStaff.push(fila.staff_persona.foto_ruta);
  }

  let firmasSocios = new Map<string, string>();
  let firmasStaff = new Map<string, string>();
  if (rutasSocios.length > 0) {
    const { data: firmadas, error: errorFirmas } = await supabase.storage
      .from("fotos-socios")
      .createSignedUrls(rutasSocios, VIGENCIA_FOTO_SEGUNDOS);
    if (!errorFirmas) firmasSocios = fotosFirmadas(firmadas ?? []);
  }
  if (rutasStaff.length > 0) {
    const { data: firmadas, error: errorFirmas } = await supabase.storage
      .from(BUCKET_FOTOS_STAFF)
      .createSignedUrls(rutasStaff, VIGENCIA_FOTO_SEGUNDOS);
    if (!errorFirmas) firmasStaff = fotosFirmadas(firmadas ?? []);
  }

  for (const fila of filas) {
    const puesto = puestoGuardado(fila.puesto);
    let integrante: IntegranteStaff;
    if (fila.socio_id && fila.socio) {
      const foto = fotoParaMostrar(fila.socio.foto_ruta, firmasSocios);
      integrante = {
        id: fila.id,
        divisionId: fila.division_id,
        puesto,
        nombre: fila.socio.nombre,
        apellido: fila.socio.apellido,
        documento: fila.socio.documento,
        socioId: fila.socio_id,
        staffPersonaId: null,
        nacimiento: fila.socio.nacimiento,
        sexo: sexoGuardado(fila.socio.sexo),
        email: null,
        telefono: null,
        ...foto,
      };
    } else if (fila.staff_persona_id && fila.staff_persona) {
      const foto = fotoParaMostrar(fila.staff_persona.foto_ruta, firmasStaff);
      integrante = {
        id: fila.id,
        divisionId: fila.division_id,
        puesto,
        nombre: fila.staff_persona.nombre,
        apellido: fila.staff_persona.apellido,
        documento: fila.staff_persona.documento,
        socioId: null,
        staffPersonaId: fila.staff_persona_id,
        nacimiento: fila.staff_persona.nacimiento,
        sexo: sexoGuardado(fila.staff_persona.sexo),
        email: fila.staff_persona.email,
        telefono: fila.staff_persona.telefono,
        ...foto,
      };
    } else {
      continue;
    }
    const lista = porDivision[fila.division_id] ?? (porDivision[fila.division_id] = []);
    lista.push(integrante);
  }

  for (const lista of Object.values(porDivision)) {
    lista.sort(
      (a, b) =>
        a.puesto.localeCompare(b.puesto) ||
        a.apellido.localeCompare(b.apellido, "es") ||
        a.nombre.localeCompare(b.nombre, "es"),
    );
  }
  return porDivision;
}
