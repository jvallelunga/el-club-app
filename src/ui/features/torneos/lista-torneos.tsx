"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trophy } from "lucide-react";
import { coincideBusqueda } from "@/dominio/busqueda";
import type { TorneoEnLista } from "@/dominio/torneo";
import { Button } from "@/ui/nativos/button";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

export function ListaTorneos({
  torneos,
  hrefNuevo,
  hrefTorneo,
  puedeGestionar,
}: {
  torneos: readonly TorneoEnLista[];
  hrefNuevo: string;
  /** Prefijo de la ficha. El link es `${hrefTorneo}/${id}`. */
  hrefTorneo: string;
  puedeGestionar: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const accion = useMemo(
    () =>
      puedeGestionar ? (
        <Button asChild>
          <Link href={hrefNuevo}>
            <Plus className="size-4" />
            Nuevo torneo
          </Link>
        </Button>
      ) : null,
    [puedeGestionar, hrefNuevo],
  );
  const enTopBar = useAccionDeLista(accion);
  const visibles = torneos.filter((torneo) =>
    coincideBusqueda(busqueda, [torneo.nombre, torneo.deporteNombre, torneo.anio]),
  );

  return (
    <SeccionDePanel accion={enTopBar ? null : accion}>
      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre, deporte o año" />
      {visibles.length === 0 ? (
        <VacioDeLista>
          {torneos.length === 0 ? "Todavía no hay torneos." : "Ningún torneo coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((torneo) => (
            <TarjetaDeLista
              key={torneo.id}
              href={`${hrefTorneo}/${torneo.id}`}
              media={
                <IconoDeLista>
                  {torneo.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={torneo.logoUrl} alt="" className="size-full object-contain" />
                  ) : (
                    <Trophy aria-hidden />
                  )}
                </IconoDeLista>
              }
              titulo={torneo.nombre}
            >
              <p className="text-xs text-muted-foreground">
                {torneo.deporteNombre} · {torneo.anio}
              </p>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </SeccionDePanel>
  );
}
