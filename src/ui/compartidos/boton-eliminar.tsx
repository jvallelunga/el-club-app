"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { ResultadoSimple } from "@/dominio/resultado";
import { Button } from "@/ui/nativos/button";
import { DialogoConfirmar } from "./dialogo-confirmar";

/**
 * Eliminar desde la pantalla de edición: en rojo, a la izquierda de los botones
 * de guardar, y con confirmación.
 */
export function BotonEliminar({
  etiqueta,
  titulo,
  eliminar,
  volverHref,
  alEliminar,
  accionPendiente = "Eliminando…",
  siempreConTexto = false,
  tamano = "default",
  children,
}: {
  /** El texto del botón, por ejemplo «Eliminar club». */
  etiqueta: string;
  titulo: string;
  /** Si redirige por su cuenta, no devuelve nada. */
  eliminar: () => Promise<ResultadoSimple | void>;
  /** A dónde volver cuando salió bien. */
  volverHref?: string;
  /** Para lo que se edita en un panel: cerrarlo y refrescar la lista. */
  alEliminar?: () => void;
  accionPendiente?: string;
  /** Fuera de la barra inferior hay lugar para el texto también en el celular. */
  siempreConTexto?: boolean;
  /** `sm` para las filas que se editan en el lugar. */
  tamano?: "default" | "sm";
  /** Qué pasa si se confirma. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eliminando, iniciarEliminar] = useTransition();

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size={tamano}
        aria-label={etiqueta}
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
      >
        <Trash2 className="size-4" />
        <span className={siempreConTexto ? undefined : "max-sm:hidden"}>{etiqueta}</span>
      </Button>
      <DialogoConfirmar
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo={titulo}
        accion={etiqueta}
        accionPendiente={accionPendiente}
        pendiente={eliminando}
        error={error}
        onConfirmar={() => {
          iniciarEliminar(async () => {
            const resultado = await eliminar();
            if (resultado && !resultado.ok) {
              setError(resultado.error);
              return;
            }
            setAbierto(false);
            alEliminar?.();
            if (volverHref) {
              router.push(volverHref);
              router.refresh();
            }
          });
        }}
      >
        {children}
      </DialogoConfirmar>
    </>
  );
}
