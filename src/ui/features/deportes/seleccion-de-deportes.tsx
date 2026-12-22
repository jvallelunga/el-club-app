"use client";

import { useState } from "react";
import { coincideBusqueda } from "@/dominio/busqueda";
import type { Deporte } from "@/dominio/deportes";
import { Interruptor } from "@/ui/compartidos/interruptor";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { IconoDeporte } from "./icono-deporte";

export type DeporteElegible = Pick<Deporte, "id" | "nombre" | "icono" | "tipoCancha">;

/**
 * Elegir deportes dentro de un formulario, con las mismas tarjetas que la
 * ficha de un club afiliado.
 */
export function SeleccionDeDeportes({
  titulo,
  ayuda,
  deportes,
  elegidos,
  onCambiar,
  deshabilitado = false,
}: {
  titulo: string;
  ayuda?: string;
  deportes: readonly DeporteElegible[];
  elegidos: readonly string[];
  onCambiar: (ids: string[]) => void;
  deshabilitado?: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const visibles = deportes.filter((deporte) =>
    coincideBusqueda(busqueda, [deporte.nombre, deporte.tipoCancha]),
  );

  return (
    <fieldset
      className="flex min-w-0 flex-col gap-4"
      // Enter en el buscador no tiene que guardar el formulario.
      onKeyDown={(evento) => {
        if (evento.key === "Enter" && evento.target instanceof HTMLInputElement) {
          evento.preventDefault();
        }
      }}
    >
      <legend className="mb-1.5 text-sm font-medium">{titulo}</legend>
      {ayuda ? <p className="text-xs text-muted-foreground">{ayuda}</p> : null}
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Nombre o tipo de cancha"
      />
      {visibles.length === 0 ? (
        <VacioDeLista>Ningún deporte coincide con la búsqueda.</VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((deporte) => {
            const elegido = elegidos.includes(deporte.id);
            return (
              <TarjetaDeLista
                key={deporte.id}
                media={
                  <IconoDeLista>
                    <IconoDeporte clave={deporte.icono} />
                  </IconoDeLista>
                }
                titulo={deporte.nombre}
                accion={
                  <Interruptor
                    encendido={elegido}
                    deshabilitado={deshabilitado}
                    etiqueta={deporte.nombre}
                    onClick={() =>
                      onCambiar(
                        elegido
                          ? elegidos.filter((id) => id !== deporte.id)
                          : [...elegidos, deporte.id],
                      )
                    }
                  />
                }
              >
                <p className="truncate text-xs text-muted-foreground">
                  {deporte.tipoCancha ?? "Sin tipo de cancha"}
                </p>
              </TarjetaDeLista>
            );
          })}
        </GrillaDeLista>
      )}
    </fieldset>
  );
}
