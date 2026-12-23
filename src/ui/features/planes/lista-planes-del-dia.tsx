"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { coincideBusqueda } from "@/dominio/busqueda";
import type { PlanDelDiaEnLista } from "@/dominio/plan-del-dia";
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

export function ListaPlanesDelDia({
  slug,
  planes,
  puedeGestionar,
}: {
  slug: string;
  planes: readonly PlanDelDiaEnLista[];
  puedeGestionar: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const accion = useMemo(
    () =>
      puedeGestionar ? (
        <Button asChild>
          <Link href={`/c/${slug}/entrenamiento/planes/nuevo`}>
            <Plus className="size-4" />
            Armar plan
          </Link>
        </Button>
      ) : null,
    [puedeGestionar, slug],
  );
  const enTopBar = useAccionDeLista(accion);
  const visibles = planes.filter((plan) =>
    coincideBusqueda(busqueda, [
      plan.fecha,
      ...plan.divisiones.map((division) => division.nombre),
      ...plan.objetivos,
    ]),
  );

  return (
    <SeccionDePanel accion={enTopBar ? null : accion}>
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Fecha, división u objetivo"
      />
      {visibles.length === 0 ? (
        <VacioDeLista>
          {planes.length === 0
            ? "Todavía no hay planes del día."
            : "Ningún plan coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((plan) => (
            <TarjetaDeLista
              key={plan.id}
              href={`/c/${slug}/entrenamiento/planes/${plan.id}`}
              media={
                <IconoDeLista>
                  <CalendarDays aria-hidden />
                </IconoDeLista>
              }
              titulo={`${plan.fecha} · ${plan.divisiones.map((d) => d.nombre).join(" · ")}`}
            >
              <p className="truncate text-xs text-muted-foreground">
                {plan.objetivos.join(" · ")}
              </p>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </SeccionDePanel>
  );
}
