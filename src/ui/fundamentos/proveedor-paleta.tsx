"use client";

import type { PaletaDerivada } from "@/dominio/paleta";
import { cn } from "@/lib/utils";
import { variablesCssAcento } from "./tema";

/** Aplica el acento (producto o de un club) a un árbol de UI. */
export function ProveedorPaleta({
  paleta,
  className,
  children,
}: {
  paleta: PaletaDerivada;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-paleta=""
      style={variablesCssAcento(paleta)}
      className={cn("min-h-svh bg-background text-foreground", className)}
    >
      {children}
    </div>
  );
}
