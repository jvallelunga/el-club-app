import "server-only";

import type { ConteosAsistencia } from "@/dominio/asistencia";
import type { EsquemaEnLista, EsquemaParaAviso, SedeParaEsquema } from "@/dominio/esquema-semanal";
import { fechaLocal, type ListaDeSesiones } from "@/dominio/sesion-entrenamiento";
import { almacenEsquemaSemanal } from "../almacen-esquema-semanal";
import { almacenSesiones } from "../almacen-sesiones";
import { listarEsquemasDeLaDivisionAnio } from "../esquema-semanal";
import { listarSesionesDeLaDivisionAnio } from "../sesiones";
import { supabaseServidor } from "../supabase-servidor";
import { conteosDeAsistencia } from "./asistencia";
import { listarSedes, sedePorId } from "./sedes";

export type EntrenamientosDeLaDivision = {
  esquemas: EsquemaEnLista[];
  otros: EsquemaParaAviso[];
  sedes: SedeParaEsquema[];
  sesiones: ListaDeSesiones;
  conteos: Record<string, ConteosAsistencia>;
  hoy: string;
};

async function sedesParaEsquema(clubId: string): Promise<SedeParaEsquema[]> {
  const lista = await listarSedes(clubId);
  const detalles = await Promise.all(lista.map((sede) => sedePorId(clubId, sede.id)));
  return detalles.flatMap((sede) => {
    if (!sede) return [];
    return [
      {
        id: sede.id,
        nombre: sede.nombre,
        instalaciones: sede.instalaciones.map((item) => ({
          id: item.id,
          nombre: item.nombre,
        })),
      },
    ];
  });
}

/** Esquemas y sesiones del año, los de otras división-año (para el aviso) y las sedes. */
export async function entrenamientosDeLaDivision(input: {
  clubId: string;
  divisionId: string;
  anio: number;
}): Promise<EntrenamientosDeLaDivision> {
  const supabase = await supabaseServidor();
  const esquemas = almacenEsquemaSemanal(supabase);
  const sesiones = almacenSesiones(supabase);
  const [vista, lista, sedes, anioGrabado] = await Promise.all([
    listarEsquemasDeLaDivisionAnio(input, esquemas),
    listarSesionesDeLaDivisionAnio(input, sesiones),
    sedesParaEsquema(input.clubId),
    esquemas.buscarAnio(input.divisionId, input.anio),
  ]);
  const conteos = anioGrabado
    ? await conteosDeAsistencia({
        divisionAnioId: anioGrabado.id,
        sesionIds: lista.sesiones.map((sesion) => sesion.id),
      })
    : {};
  return {
    esquemas: vista.esquemas,
    otros: vista.otros,
    sedes,
    sesiones: lista,
    conteos,
    hoy: fechaLocal(),
  };
}
