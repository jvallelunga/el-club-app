import type { ReactNode } from "react";

/** Descripción de una sección del panel. El nombre de la pantalla vive en el top bar. */
function EncabezadoPanel({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}

/**
 * El contenedor de toda pantalla de un panel: 24px entre la descripción, el buscador y
 * cada bloque. `EncabezadoPanel` no se exporta para que la descripción vaya siempre acá.
 */
export function SeccionDePanel({
  pestanas,
  descripcion,
  detalle,
  media,
  accion,
  children,
}: {
  /** Pestañas de la sección, arriba de todo. */
  pestanas?: ReactNode;
  descripcion?: ReactNode;
  /** Va debajo de la descripción: un conteo o una etiqueta. */
  detalle?: ReactNode;
  /** Ícono o escudo a la izquierda de la descripción. */
  media?: ReactNode;
  /** Acción de la pantalla cuando no está en el top bar. */
  accion?: ReactNode;
  children?: ReactNode;
}) {
  const hayTexto = Boolean(descripcion || detalle || media);
  return (
    <div className="flex w-full flex-col gap-6">
      {pestanas}
      {hayTexto || accion ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          {hayTexto ? (
            <div className="flex min-w-0 items-center gap-3">
              {media}
              <div className="flex min-w-0 flex-col gap-2">
                {descripcion ? <EncabezadoPanel>{descripcion}</EncabezadoPanel> : null}
                {detalle}
              </div>
            </div>
          ) : null}
          {accion}
        </div>
      ) : null}
      {children}
    </div>
  );
}
