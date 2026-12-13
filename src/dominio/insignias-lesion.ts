/**
 * Badge operativo de lesión para plantel y asistencia (#148). Lógica pura: el
 * estado por fecha lo resuelve `estadoOperativoPorFecha` (#146); acá solo se
 * arma lo que viaja al cliente. El diagnóstico solo va con `lesiones.ver`.
 */

import {
  estadoDeLesionEnFecha,
  type CambioDeEstado,
  type EstadoOperativo,
  type Lesion,
  type ZonaCuerpo,
} from "./lesiones";

export const ETIQUETAS_BADGE_OPERATIVO: Record<EstadoOperativo, string> = {
  reposo_total: "Reposo",
  diferenciado: "Diferenciado",
};

export type DetalleLesionVisible = {
  estado: EstadoOperativo;
  zonaCuerpo: ZonaCuerpo;
  descripcion: string;
  fechaInicio: string;
  fechaEstimadaAlta: string | null;
};

/** `detalle` es null para quien no tiene `lesiones.ver`: sin zona, descripción ni notas. */
export type InsigniaLesion = {
  estado: EstadoOperativo;
  detalle: DetalleLesionVisible[] | null;
};

export type LesionParaDetalle = Pick<
  Lesion,
  | "personaId"
  | "estado"
  | "zonaCuerpo"
  | "descripcion"
  | "fechaInicio"
  | "fechaEstimadaAlta"
  | "fechaAltaReal"
> & { evolucion?: readonly CambioDeEstado[] };

/**
 * Una insignia por Persona con badge. `lesiones` es null cuando el usuario no puede
 * ver el detalle: en ese caso `detalle` queda en null.
 */
export function armarInsignias(
  estados: Record<string, EstadoOperativo | null>,
  lesiones: readonly LesionParaDetalle[] | null,
  fecha: string,
): Record<string, InsigniaLesion> {
  const resultado: Record<string, InsigniaLesion> = {};
  for (const [personaId, estado] of Object.entries(estados)) {
    if (estado === null) continue;
    const detalle =
      lesiones === null
        ? null
        : lesiones
            .filter((l) => l.personaId === personaId)
            .flatMap((l): DetalleLesionVisible[] => {
              const estadoEnFecha = estadoDeLesionEnFecha(l, fecha);
              return estadoEnFecha === null
                ? []
                : [
                    {
                      estado: estadoEnFecha,
                      zonaCuerpo: l.zonaCuerpo,
                      descripcion: l.descripcion,
                      fechaInicio: l.fechaInicio,
                      fechaEstimadaAlta: l.fechaEstimadaAlta,
                    },
                  ];
            })
            .sort((a, b) => Number(b.estado === "reposo_total") - Number(a.estado === "reposo_total"));
    resultado[personaId] = { estado, detalle };
  }
  return resultado;
}
