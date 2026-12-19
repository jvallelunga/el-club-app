"use client";

import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import type { ResultadoSimple } from "@/dominio/resultado";
import { PosicionesDeLaPersona } from "@/ui/features/deportes/posiciones-de-la-persona";

export type DeporteConPosiciones = {
  deporteId: string;
  nombre: string;
  posiciones: PosicionDeJuego[];
  catalogo: PosicionDeJuego[];
  puedeEditar: boolean;
};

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
        </section>
      ))}
    </div>
  );
}
