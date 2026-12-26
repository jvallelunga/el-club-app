import type { ReactNode } from "react";

/** Tamaño de los campos de todo formulario de alta y edición. */
export const CLASE_CAMPO = "h-12 rounded-xl px-3 text-base";

/** Una fila de radio o casilla dentro de un formulario. */
export const CLASE_OPCION =
  "flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted";

/** Un bloque con título dentro de un formulario o de una ficha. */
export function SeccionDeFormulario({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-md border border-border p-4">
      <h2 className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

const traerALaVista = (mensaje: HTMLElement | null) => mensaje?.scrollIntoView({ block: "center" });

/**
 * Cómo salió el guardado, al pie del formulario. Se guarda desde la barra fija,
 * así que puede quedar fuera de la vista: al aparecer, se trae.
 */
export function ResultadoDeFormulario({
  error,
  guardado = false,
}: {
  error: string | null;
  guardado?: boolean;
}) {
  if (error) {
    return (
      <p ref={traerALaVista} className="text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }
  if (!guardado) return null;
  return (
    <p ref={traerALaVista} className="text-sm text-muted-foreground" role="status">
      Cambios guardados.
    </p>
  );
}
