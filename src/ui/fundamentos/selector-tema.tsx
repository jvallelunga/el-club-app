"use client";

import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const OPCIONES = [
  { valor: "light", etiqueta: "Claro", Icono: Sun },
  { valor: "dark", etiqueta: "Oscuro", Icono: Moon },
  { valor: "system", etiqueta: "Sistema", Icono: Monitor },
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
            aria-label={opcion.etiqueta}
            title={opcion.etiqueta}
            className={cn(
              "flex h-8 min-w-10 items-center justify-center rounded-sm px-2",
              activo
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setTheme(opcion.valor)}
          >
            <opcion.Icono className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
