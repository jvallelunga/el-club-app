"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { inicialesDesdeNombre } from "@/dominio/slug";
import { SelectorTemaSiCorresponde } from "@/ui/fundamentos/selector-tema-club";
import { EnlaceSalir } from "./boton-salir";
import { useCuenta } from "./cuenta-sesion";

export function AvatarCuenta({
  nombre,
  fotoUrl,
  className,
}: {
  nombre: string;
  fotoUrl: string | null;
  className?: string;
}) {
  const [fotoRota, setFotoRota] = useState(false);

  if (fotoUrl && !fotoRota) {
    return (
      // La foto viene del ingreso (Google) y no pasa por el optimizador de Next.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fotoUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={cn("size-9 shrink-0 rounded-full object-cover", className)}
        onError={() => setFotoRota(true)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground",
        className,
      )}
    >
      {inicialesDesdeNombre(nombre)}
    </span>
  );
}

/** Menú compacto junto al avatar de la cuenta. */
export function MenuCuenta({
  hacia = "arriba",
  alinear,
  conNombre = false,
  className,
}: {
  hacia?: "arriba" | "abajo";
  alinear?: "izquierda" | "derecha";
  conNombre?: boolean;
  className?: string;
}) {
  const cuenta = useCuenta();
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const lado = alinear ?? (hacia === "arriba" ? "izquierda" : "derecha");

  useEffect(() => {
    if (!abierto) return;
    function cerrar(evento: MouseEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAbierto(false);
    }
    function tecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAbierto(false);
    }
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (!cuenta) return null;

  return (
    <div ref={raiz} className={cn("relative", className)}>
      <button
        type="button"
        className={cn(
          "flex items-center gap-2 rounded-lg text-left hover:bg-muted/60",
          conNombre ? "w-full px-2 py-2" : "p-1",
        )}
        aria-label="Configuración de la cuenta"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={menuId}
        onClick={() => setAbierto((valor) => !valor)}
      >
        <AvatarCuenta nombre={cuenta.nombre} fotoUrl={cuenta.fotoUrl} />
        {conNombre ? (
          <span className="min-w-0">
            <span className="block truncate text-sm text-foreground">{cuenta.nombre}</span>
            <span className="block text-xs text-muted-foreground">
              Configuración de la cuenta
            </span>
          </span>
        ) : null}
      </button>
      {abierto ? (
        <div
          id={menuId}
          role="dialog"
          aria-label="Configuración de la cuenta"
          className={cn(
            "absolute z-40 w-64 rounded-md border border-border bg-background p-3 shadow-md",
            hacia === "arriba" ? "bottom-full mb-2" : "top-full mt-2",
            lado === "izquierda" ? "left-0" : "right-0",
          )}
        >
          <p className="truncate text-sm font-medium">{cuenta.nombre}</p>
          <p className="truncate text-xs text-muted-foreground">{cuenta.email}</p>
          <div className="mt-3">
            <SelectorTemaSiCorresponde className="flex w-full [&>button]:flex-1" />
          </div>
          <EnlaceSalir className="mt-3 flex w-full items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground hover:text-foreground">
            <LogOut className="size-4" />
            Salir
          </EnlaceSalir>
        </div>
      ) : null}
    </div>
  );
}
