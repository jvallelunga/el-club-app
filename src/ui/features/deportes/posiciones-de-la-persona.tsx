"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import type { ResultadoSimple } from "@/dominio/resultado";

/** Chips de la lista de una Persona. Si se puede editar, suma y quita en el lugar. */
export function PosicionesDeLaPersona({
  posiciones,
  catalogo,
  puedeEditar,
  sumar,
  quitar,
}: {
  posiciones: PosicionDeJuego[];
  catalogo: PosicionDeJuego[];
  puedeEditar: boolean;
  sumar: (posicionId: string) => Promise<ResultadoSimple>;
  quitar: (posicionId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const ids = new Set(posiciones.map((posicion) => posicion.id));
  const paraSumar = catalogo.filter((posicion) => posicion.ofrecida && !ids.has(posicion.id));

  function correr(accion: () => Promise<ResultadoSimple>) {
    setError(null);
    start(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mt-1 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {posiciones.length === 0 ? (
          <span className="text-xs text-muted-foreground">Sin posiciones de juego.</span>
        ) : (
          posiciones.map((posicion) => (
            <span
              key={posicion.id}
              className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-muted px-1.5 py-0.5 text-xs"
            >
              {posicion.nombre}
              {puedeEditar ? (
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground"
                  disabled={pendiente}
                  aria-label={`Quitar ${posicion.nombre}`}
                  onClick={() => correr(() => quitar(posicion.id))}
                >
                  ×
                </button>
              ) : null}
            </span>
          ))
        )}
        {puedeEditar && paraSumar.length > 0 ? (
          <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <span className="sr-only">Sumar posición de juego</span>
            <select
              className="h-7 rounded-[4px] border border-input bg-background px-1.5 text-xs"
              disabled={pendiente}
              defaultValue=""
              onChange={(evento) => {
                const id = evento.target.value;
                evento.target.value = "";
                if (id) correr(() => sumar(id));
              }}
            >
              <option value="">Sumar…</option>
              {paraSumar.map((posicion) => (
                <option key={posicion.id} value={posicion.id}>
                  {posicion.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
