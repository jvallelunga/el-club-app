"use client";

/**
 * Bloque «Predio» con el visor 3D, para quien no edita: el Admin del club en
 * la pantalla de la sede y todos en la Inicio de un club con una sola sede
 * (#44). Abajo, la leyenda (#45). three.js se carga recién en el navegador.
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import type { PredioEnVisor } from "@/dominio/predio-3d";
import type { Momento } from "./lienzo-3d";
import { FichaLeyenda, ListaLeyenda } from "./leyenda-predio";

const VisorPredio = dynamic(() => import("./visor-predio").then((m) => m.VisorPredio), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" />,
});

/** Cómo se usa el visor; si hay leyenda, también que los números se tocan. */
export function ayudaVisor(predio: PredioEnVisor | null): string {
  return predio && predio.leyenda.length > 0
    ? "Orbitá con el dedo o el mouse, acercate con zoom y tocá un número para ver qué es."
    : "Orbitá con el dedo o el mouse y acercate con zoom.";
}

const MOMENTOS = [
  { valor: "dia", etiqueta: "Día", Icono: Sun },
  { valor: "noche", etiqueta: "Noche", Icono: Moon },
] as const satisfies readonly { valor: Momento; etiqueta: string; Icono: typeof Sun }[];

/** Para ver el predio de día o de noche; no depende del modo claro u oscuro. */
function SelectorMomento({ momento, onCambio }: { momento: Momento; onCambio: (momento: Momento) => void }) {
  return (
    <div
      role="group"
      aria-label="Momento del día"
      className="inline-flex items-center rounded-md border border-border bg-background p-0.5 text-sm shadow-sm"
    >
      {MOMENTOS.map(({ valor, etiqueta, Icono }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={momento === valor}
          onClick={() => onCambio(valor)}
          className={`flex h-8 items-center gap-2 rounded-sm px-3 font-medium ${
            momento === valor ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Icono className="size-4" aria-hidden />
          {etiqueta}
        </button>
      ))}
    </div>
  );
}

/**
 * El visor en su marco, a todo el ancho, con la leyenda abajo. Tocar un
 * número (en el 3D o en la leyenda) abre su ficha sobre el predio.
 */
export function MarcoVisorPredio({
  predio,
  sedeNombre,
}: {
  predio: PredioEnVisor;
  sedeNombre: string;
}) {
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [momento, setMomento] = useState<Momento>("dia");
  const elegida = predio.leyenda.find((e) => e.id === seleccion);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[380px] overflow-hidden rounded-md border border-border sm:h-[480px]">
        <VisorPredio
          predio={predio}
          etiqueta={`Predio 3D de la sede ${sedeNombre}`}
          seleccion={elegida?.id ?? null}
          onElegir={setSeleccion}
          momento={momento}
          className="size-full"
        />
        <div className="absolute top-3 right-3">
          <SelectorMomento momento={momento} onCambio={setMomento} />
        </div>
        {elegida ? (
          <div className="absolute inset-x-3 bottom-3 sm:left-auto sm:w-96">
            <FichaLeyenda entrada={elegida} onCerrar={() => setSeleccion(null)} />
          </div>
        ) : null}
      </div>
      {predio.leyenda.length > 0 ? (
        <ListaLeyenda leyenda={predio.leyenda} seleccion={elegida?.id ?? null} onElegir={setSeleccion} />
      ) : null}
    </div>
  );
}

export function BloquePredio({
  predio,
  sedeNombre,
  hrefSede,
  className = "",
}: {
  predio: PredioEnVisor;
  sedeNombre: string;
  /** Si se pasa, el subtítulo lleva a la pantalla de la sede (en la Inicio). */
  hrefSede?: string;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-4 ${className}`}>
      <div>
        <h2 className="text-lg font-medium tracking-tight">Predio</h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {hrefSede ? (
            <>
              <Link href={hrefSede} className="font-medium text-foreground underline-offset-4 hover:underline">
                Sede {sedeNombre}
              </Link>
              {" · "}
            </>
          ) : null}
          {ayudaVisor(predio)}
        </p>
      </div>
      <MarcoVisorPredio predio={predio} sedeNombre={sedeNombre} />
    </section>
  );
}
