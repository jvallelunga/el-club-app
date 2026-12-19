"use client";

import { fechaCorta } from "@/dominio/personas";
import type { DeporteConPosiciones } from "@/dominio/posiciones-de-juego-de-la-persona";
import type { ResultadoSimple } from "@/dominio/resultado";
import { PosicionesDeLaPersona } from "@/ui/features/deportes/posiciones-de-la-persona";

export type { DeporteConPosiciones };

/** Lista actual de posiciones de juego de la Persona, por deporte. */
export function PosicionesEnFicha({
  deportes,
  sumar,
  quitar,
}: {
  deportes: DeporteConPosiciones[];
  sumar: (deporteId: string, posicionId: string) => Promise<ResultadoSimple>;
  quitar: (deporteId: string, posicionId: string) => Promise<ResultadoSimple>;
}) {
  if (deportes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Las posiciones de juego se cargan si alguna vez estuvo en un plantel de ese deporte.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {deportes.map((deporte) => (
        <section key={deporte.deporteId} className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">{deporte.nombre}</h3>
          <PosicionesDeLaPersona
            posiciones={deporte.posiciones}
            catalogo={deporte.catalogo}
            puedeEditar={deporte.puedeEditar}
            sumar={(posicionId) => sumar(deporte.deporteId, posicionId)}
            quitar={(posicionId) => quitar(deporte.deporteId, posicionId)}
          />
          {deporte.historial.length === 0 ? (
            <p className="text-xs text-muted-foreground">Todavía no hay altas ni bajas.</p>
          ) : (
            <ol className="mt-2 flex flex-col gap-1">
              {deporte.historial.map((evento) => (
                <li key={evento.id} className="text-xs text-muted-foreground">
                  <span className="tabular-nums">{fechaCorta(evento.fecha)}</span>
                  {" · "}
                  <span className="text-foreground">{evento.titulo}</span>
                  {evento.detalle ? ` · ${evento.detalle}` : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
