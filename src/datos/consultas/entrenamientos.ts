import "server-only";

import type { EsquemaEnLista, EsquemaParaAviso, SedeParaEsquema } from "@/dominio/esquema-semanal";
import { almacenEsquemaSemanal } from "../almacen-esquema-semanal";
import { listarEsquemasDeLaDivisionAnio } from "../esquema-semanal";
import { supabaseServidor } from "../supabase-servidor";
import { listarSedes, sedePorId } from "./sedes";

export type EntrenamientosDeLaDivision = {
  esquemas: EsquemaEnLista[];
  otros: EsquemaParaAviso[];
  sedes: SedeParaEsquema[];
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

/** Esquemas del año, los de otras división-año (para el aviso) y las sedes del club. */
export async function entrenamientosDeLaDivision(input: {
  clubId: string;
  divisionId: string;
  anio: number;
}): Promise<EntrenamientosDeLaDivision> {
  const supabase = await supabaseServidor();
  const [vista, sedes] = await Promise.all([
    listarEsquemasDeLaDivisionAnio(
      input,
      almacenEsquemaSemanal(supabase),
    ),
    sedesParaEsquema(input.clubId),
  ]);
  return { esquemas: vista.esquemas, otros: vista.otros, sedes };
}
