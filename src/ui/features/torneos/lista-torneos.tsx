"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { TorneoEnLista } from "@/dominio/torneo";
import { Button } from "@/ui/nativos/button";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";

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
  const accion = useMemo(
    () =>
      puedeGestionar ? (
        <Button asChild>
          <Link href={hrefNuevo}>Nuevo torneo</Link>
        </Button>
      ) : null,
    [puedeGestionar, hrefNuevo],
  );
  const enTopBar = useAccionDeLista(accion);

  return (
    <div className="flex w-full flex-col gap-4">
      {enTopBar ? null : accion}
      {torneos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay torneos.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {torneos.map((torneo) => (
            <li key={torneo.id} className="rounded-md border border-border bg-card px-4 py-3">
              <Link href={`${hrefTorneo}/${torneo.id}`} className="font-medium hover:underline">
                {torneo.nombre}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {torneo.deporteNombre} · {torneo.anio}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
