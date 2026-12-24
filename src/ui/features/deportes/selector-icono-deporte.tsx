"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ICONOS_DEPORTE, type ClaveIconoDeporte } from "@/dominio/deportes";
import { cn } from "@/lib/utils";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/nativos/popover";
import { IconoDeporte } from "./icono-deporte";

/** Un campo con el ícono elegido; al tocarlo se despliega el set completo. */
export function SelectorIconoDeporte({
  id,
  valor,
  onChange,
}: {
  id: string;
  valor: ClaveIconoDeporte;
  onChange: (clave: ClaveIconoDeporte) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const botonElegido = useRef<HTMLButtonElement>(null);
  const nombre = ICONOS_DEPORTE.find((opcion) => opcion.clave === valor)?.nombre;

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`Ícono: ${nombre}`}
          className={cn(
            CLASE_CAMPO,
            "flex w-full items-center gap-3 border border-input bg-transparent text-left outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30",
          )}
        >
          <IconoDeporte clave={valor} className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{nombre}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Elegir ícono"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          botonElegido.current?.focus();
        }}
      >
        <div className="grid grid-cols-4 gap-2">
          {ICONOS_DEPORTE.map((opcion) => {
            const elegido = opcion.clave === valor;
            return (
              <button
                key={opcion.clave}
                ref={elegido ? botonElegido : undefined}
                type="button"
                aria-label={opcion.nombre}
                aria-pressed={elegido}
                title={opcion.nombre}
                onClick={() => {
                  onChange(opcion.clave);
                  setAbierto(false);
                }}
                className={cn(
                  "flex size-11 items-center justify-center rounded-lg border outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  elegido ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                )}
              >
                <IconoDeporte clave={opcion.clave} className="size-5" />
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
