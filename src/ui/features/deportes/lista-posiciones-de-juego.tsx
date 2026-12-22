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
  ofrecer,
  borrar,
}: {
  deporteId: string;
  nombreDeporte: string;
  posiciones: PosicionDeJuego[];
  crear: (deporteId: string, nombre: string) => Promise<ResultadoSimple>;
  renombrar: (posicionId: string, nombre: string) => Promise<ResultadoSimple>;
  reordenar: (posicionId: string, hacia: number) => Promise<ResultadoSimple>;
  ofrecer: (posicionId: string, ofrecida: boolean) => Promise<ResultadoSimple>;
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
    <section className="rounded-md border border-border bg-muted/20 px-4 py-3">
      <h2 className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        Posiciones de juego
      </h2>
      {posiciones.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {nombreDeporte} todavía no tiene posiciones de juego.
        </p>
      ) : (
        <ol className="mt-2 divide-y divide-border rounded-md border border-border bg-card">
          {posiciones.map((posicion, indice) => (
            <li key={posicion.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-5 text-xs text-muted-foreground">{posicion.orden}</span>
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
              {!posicion.ofrecida ? (
                <span className="text-xs text-muted-foreground">No se ofrece</span>
              ) : null}
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={`Subir ${posicion.nombre}`}
                disabled={pendiente || indice === 0}
                onClick={() => correr(() => reordenar(posicion.id, posicion.orden - 1))}
              >
                <ChevronUp />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={`Bajar ${posicion.nombre}`}
                disabled={pendiente || indice === posiciones.length - 1}
                onClick={() => correr(() => reordenar(posicion.id, posicion.orden + 1))}
              >
                <ChevronDown />
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={pendiente}
                onClick={() => correr(() => ofrecer(posicion.id, !posicion.ofrecida))}
              >
                {posicion.ofrecida ? "Dejar de ofrecer" : "Volver a ofrecer"}
              </Button>
              <BotonEliminar
                etiqueta="Eliminar"
                titulo={`¿Eliminar «${posicion.nombre}»?`}
                tamano="sm"
                eliminar={() => borrar(posicion.id)}
                alEliminar={() => router.refresh()}
              >
                <p>Se quita de las posiciones de {nombreDeporte}. No se puede deshacer.</p>
              </BotonEliminar>
            </li>
          ))}
        </ol>
      )}
      <form
        className="mt-2 flex gap-2"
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
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
