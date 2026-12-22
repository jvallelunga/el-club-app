"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { coincideBusqueda } from "@/dominio/busqueda";
import {
  separarBorrados,
  textoUsoColumna,
  type ClubesPorDeporte,
  type Deporte,
  type JugadoresPorDeporte,
} from "@/dominio/deportes";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { Button } from "@/ui/nativos/button";
import { IconoDeporte } from "./icono-deporte";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { DESCRIPCION_DEPORTES_CATALOGO } from "@/ui/compartidos/descripciones-panel";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function CatalogoDeportes({
  deportes,
  clubesPorDeporte,
  jugadoresPorDeporte,
  rutaDeportes,
}: {
  deportes: Deporte[];
  clubesPorDeporte: ClubesPorDeporte;
  jugadoresPorDeporte: JugadoresPorDeporte;
  /** El alta está en `${rutaDeportes}/nuevo` y cada deporte en `${rutaDeportes}/${id}`. */
  rutaDeportes: string;
}) {
  const { activos, borrados } = separarBorrados(deportes);
  const [verBorrados, setVerBorrados] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const coincide = (deporte: Deporte) =>
    coincideBusqueda(busqueda, [deporte.nombre, deporte.descripcion, deporte.tipoCancha]);
  const visibles = activos.filter(coincide);
  const borradosVisibles = borrados.filter(coincide);
  const accionNuevo = useMemo(
    () => (
      <Button asChild>
        <Link href={`${rutaDeportes}/nuevo`}>
          <Plus className="size-4" />
          Nuevo deporte
        </Link>
      </Button>
    ),
    [rutaDeportes],
  );
  const accionEnTopBar = useAccionDeLista(accionNuevo);
  const clubesDe = (deporte: Deporte) => clubesPorDeporte[deporte.id] ?? 0;
  const jugadoresDe = (deporte: Deporte) => jugadoresPorDeporte[deporte.id] ?? 0;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <EncabezadoPanel>{DESCRIPCION_DEPORTES_CATALOGO}</EncabezadoPanel>
        {accionEnTopBar ? null : accionNuevo}
      </div>

      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Nombre o tipo de cancha"
      />

      {visibles.length === 0 ? (
        <VacioDeLista>
          {activos.length === 0
            ? "Todavía no hay deportes. Creá el primero para que los clubes puedan elegirlo."
            : "Ningún deporte coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((deporte) => (
            <TarjetaDeLista
              key={deporte.id}
              href={`${rutaDeportes}/${deporte.id}`}
              media={
                <IconoDeLista>
                  <IconoDeporte clave={deporte.icono} />
                </IconoDeLista>
              }
              titulo={deporte.nombre}
            >
              <p className="truncate text-xs text-muted-foreground">
                {deporte.tipoCancha ?? "Sin tipo de cancha"}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {textoUsoColumna(clubesDe(deporte), jugadoresDe(deporte))}
              </p>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}

      {borradosVisibles.length > 0 ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={verBorrados}
            className="self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setVerBorrados((valor) => !valor)}
          >
            {verBorrados ? "Ocultar" : "Ver"} borrados ({borradosVisibles.length})
          </button>
          {verBorrados ? (
            <GrillaDeLista>
              {borradosVisibles.map((deporte) => (
                <TarjetaDeLista
                  key={deporte.id}
                  className="border-dashed text-muted-foreground"
                  media={
                    <IconoDeLista>
                      <IconoDeporte clave={deporte.icono} />
                    </IconoDeLista>
                  }
                  titulo={<span className="line-through">{deporte.nombre}</span>}
                >
                  {deporte.borradoEn ? (
                    <p className="text-xs">
                      Borrado el {FORMATO_FECHA.format(new Date(deporte.borradoEn))}
                    </p>
                  ) : null}
                </TarjetaDeLista>
              ))}
            </GrillaDeLista>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
