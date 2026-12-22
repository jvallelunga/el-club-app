"use client";

import dynamic from "next/dynamic";
import { useMemo, type ReactNode } from "react";
import { predioDeMuestra } from "@/dominio/predio-3d";
import { tipoInstalacion, type ClaveTipoInstalacion } from "@/dominio/tipos-instalacion";

const VisorPredio = dynamic(() => import("./visor-predio").then((m) => m.VisorPredio), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" />,
});

/** Cómo se va a dibujar en el predio una instalación de ese tipo. */
export function VistaPreviaInstalacion({
  tipo,
  textoSinModelo = "Este tipo no tiene vista previa.",
}: {
  tipo: ClaveTipoInstalacion | null;
  textoSinModelo?: string;
}) {
  const predio = useMemo(() => (tipo ? predioDeMuestra(tipo) : null), [tipo]);

  return (
    <aside className="flex flex-col gap-3">
      <p className="text-sm font-medium">Vista previa</p>
      <div className="h-64 overflow-hidden rounded-md border border-border lg:h-72">
        {predio && tipo ? (
          <VisorPredio
            predio={predio}
            etiqueta={`Vista previa 3D: ${tipoInstalacion(tipo).nombre}`}
            className="size-full"
          />
        ) : (
          <p className="flex size-full items-center justify-center bg-card p-6 text-center text-sm text-muted-foreground">
            {textoSinModelo}
          </p>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Así se ve en el predio, con medidas estándar. Orbitá con el dedo o el mouse y acercate con
        zoom.
      </p>
    </aside>
  );
}

/** El formulario a la izquierda y la vista previa al lado, como en la ficha de un club. */
export function ConVistaPrevia({
  tipo,
  textoSinModelo,
  children,
}: {
  tipo: ClaveTipoInstalacion | null;
  textoSinModelo?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-8 md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:items-start lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">{children}</div>
      <div className="md:sticky md:top-20 lg:top-[5.5rem]">
        <VistaPreviaInstalacion tipo={tipo} textoSinModelo={textoSinModelo} />
      </div>
    </div>
  );
}
