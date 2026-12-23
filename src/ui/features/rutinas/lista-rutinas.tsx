"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Dumbbell, Plus } from "lucide-react";
import { coincideBusqueda } from "@/dominio/busqueda";
import type { RutinaRatosLibresEnLista } from "@/dominio/rutina-ratos-libres";
import type { RutinaPorPosicionEnLista } from "@/dominio/rutina-por-posicion-de-juego";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { AccionesEnFila, useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

export function ListaRutinas({
  slug,
  rutinasGrupo,
  rutinasPosicion,
  puedeGestionar,
}: {
  slug: string;
  rutinasGrupo: readonly RutinaRatosLibresEnLista[];
  rutinasPosicion: readonly RutinaPorPosicionEnLista[];
  puedeGestionar: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const accion = useMemo(
    () =>
      puedeGestionar ? (
        <AccionesEnFila
          secundaria={
            <Button asChild variant="outline">
              <Link href={`/c/${slug}/entrenamiento/rutinas/nueva-por-posicion`}>
                <Plus className="size-4" />
                Armar rutina por posición de juego
              </Link>
            </Button>
          }
          principal={
            <Button asChild>
              <Link href={`/c/${slug}/entrenamiento/rutinas/nueva`}>
                <Plus className="size-4" />
                Armar rutina de un grupo
              </Link>
            </Button>
          }
        />
      ) : null,
    [puedeGestionar, slug],
  );
  const enTopBar = useAccionDeLista(accion);

  const rutinas = [
    ...rutinasPosicion.map((rutina) => ({
      id: rutina.id,
      tipo: "Por posición",
      titulo: rutina.posiciones.join(" · "),
      detalle: [...rutina.divisiones, ...rutina.objetivos].join(" · "),
    })),
    ...rutinasGrupo.map((rutina) => ({
      id: rutina.id,
      tipo: "De un grupo",
      titulo: rutina.jugadores.map((j) => j.nombre).join(" · "),
      detalle: [
        ...new Set(rutina.jugadores.map((j) => j.divisionNombre)),
        ...rutina.objetivos,
      ].join(" · "),
    })),
  ];
  const visibles = rutinas.filter((rutina) =>
    coincideBusqueda(busqueda, [rutina.titulo, rutina.detalle]),
  );

  return (
    <SeccionDePanel accion={enTopBar ? null : accion}>
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Jugador, posición u objetivo"
      />
      {visibles.length === 0 ? (
        <VacioDeLista>
          {rutinas.length === 0
            ? "Todavía no hay rutinas para ratos libres."
            : "Ninguna rutina coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((rutina) => (
            <TarjetaDeLista
              key={rutina.id}
              href={`/c/${slug}/entrenamiento/rutinas/${rutina.id}`}
              media={
                <IconoDeLista>
                  <Dumbbell aria-hidden />
                </IconoDeLista>
              }
              titulo={rutina.titulo}
            >
              <p className="truncate text-xs text-muted-foreground">{rutina.detalle}</p>
              <div className="mt-1">
                <Badge variant="outline">{rutina.tipo}</Badge>
              </div>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </SeccionDePanel>
  );
}
