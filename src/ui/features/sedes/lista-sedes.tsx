"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { coincideBusqueda } from "@/dominio/busqueda";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

export function ListaSedes({
  sedes,
  hrefSede,
}: {
  sedes: readonly {
    id: string;
    nombre: string;
    direccion: string | null;
    cantidadInstalaciones: number;
  }[];
  /** Prefijo de la ficha. El link es `${hrefSede}/${id}`. */
  hrefSede: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const visibles = sedes.filter((sede) =>
    coincideBusqueda(busqueda, [sede.nombre, sede.direccion]),
  );

  return (
    <SeccionDePanel>
      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre o dirección" />
      {visibles.length === 0 ? (
        <VacioDeLista>
          {sedes.length === 0
            ? "Todavía no hay sedes. Agregá la primera sede del club: un campo de deportes, una sede social o el lugar que usen."
            : "Ninguna sede coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((sede) => (
            <TarjetaDeLista
              key={sede.id}
              href={`${hrefSede}/${sede.id}`}
              media={
                <IconoDeLista>
                  <MapPin aria-hidden />
                </IconoDeLista>
              }
              titulo={sede.nombre}
            >
              {sede.direccion ? (
                <p className="truncate text-xs text-muted-foreground">{sede.direccion}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {sede.cantidadInstalaciones === 1
                  ? "1 instalación"
                  : `${sede.cantidadInstalaciones} instalaciones`}
              </p>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </SeccionDePanel>
  );
}
