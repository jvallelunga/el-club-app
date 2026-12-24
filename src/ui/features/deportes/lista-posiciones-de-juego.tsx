"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import type { ResultadoSimple } from "@/dominio/resultado";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";

export function ListaPosicionesDeJuego({
  deporteId,
  nombreDeporte,
  posiciones,
  crear,
  renombrar,
  reordenar,
  borrar,
}: {
  deporteId: string;
  nombreDeporte: string;
  /** Solo las del catálogo de hoy, sin las eliminadas. */
  posiciones: PosicionDeJuego[];
  crear: (deporteId: string, nombre: string) => Promise<ResultadoSimple>;
  renombrar: (posicionId: string, nombre: string) => Promise<ResultadoSimple>;
  reordenar: (posicionId: string, hacia: number) => Promise<ResultadoSimple>;
  borrar: (posicionId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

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
    <section className="flex flex-col gap-4 rounded-md border border-border bg-muted/20 p-4">
      <h2 className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        Posiciones de juego
      </h2>
      {posiciones.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {nombreDeporte} todavía no tiene posiciones de juego.
        </p>
      ) : (
        <ol className="divide-y divide-border rounded-md border border-border bg-card">
          {posiciones.map((posicion, indice) => (
            <li key={posicion.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-5 text-xs text-muted-foreground">{indice + 1}</span>
              <input
                aria-label={`Nombre de ${posicion.nombre}`}
                defaultValue={posicion.nombre}
                className="min-w-32 flex-1 bg-transparent text-sm outline-none"
                onBlur={(evento) => {
                  const valor = evento.target.value;
                  if (valor.trim() === posicion.nombre) return;
                  correr(() => renombrar(posicion.id, valor));
                }}
              />
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={`Subir ${posicion.nombre}`}
                disabled={pendiente || indice === 0}
                onClick={() => correr(() => reordenar(posicion.id, indice))}
              >
                <ChevronUp />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={`Bajar ${posicion.nombre}`}
                disabled={pendiente || indice === posiciones.length - 1}
                onClick={() => correr(() => reordenar(posicion.id, indice + 2))}
              >
                <ChevronDown />
              </Button>
              <BotonEliminar
                etiqueta="Eliminar"
                titulo={`¿Eliminar «${posicion.nombre}»?`}
                tamano="sm"
                eliminar={() => borrar(posicion.id)}
                alEliminar={() => router.refresh()}
              >
                <p>
                  Se quita de las posiciones de {nombreDeporte}. Quien ya la tiene asignada la
                  conserva, con su historial.
                </p>
              </BotonEliminar>
            </li>
          ))}
        </ol>
      )}
      <form
        className="flex gap-2"
        onSubmit={(evento) => {
          evento.preventDefault();
          correr(async () => {
            const resultado = await crear(deporteId, nueva);
            if (resultado.ok) setNueva("");
            return resultado;
          });
        }}
      >
        <Input
          value={nueva}
          onChange={(evento) => setNueva(evento.target.value)}
          placeholder="Nueva posición de juego"
          aria-label={`Nueva posición de juego de ${nombreDeporte}`}
        />
        <Button type="submit" disabled={pendiente}>
          Sumar
        </Button>
      </form>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
