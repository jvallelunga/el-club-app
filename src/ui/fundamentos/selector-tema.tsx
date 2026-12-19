"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const OPCIONES = [
  { valor: "light", etiqueta: "Claro" },
  { valor: "dark", etiqueta: "Oscuro" },
  { valor: "system", etiqueta: "Sistema" },
] as const;

function suscribir() {
  return () => {};
}

export function SelectorTema({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const montado = useSyncExternalStore(suscribir, () => true, () => false);
  const actual = montado ? (theme ?? "system") : "system";

  return (
    <div
      role="radiogroup"
      aria-label="Modo de color"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center rounded-md border border-border bg-background p-0.5 text-xs",
        className,
      )}
    >
      {OPCIONES.map((opcion) => {
        const activo = actual === opcion.valor;
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            className={cn(
              "rounded-sm px-2 py-1 font-medium",
              activo
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setTheme(opcion.valor)}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
