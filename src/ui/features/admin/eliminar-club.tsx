"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Button } from "@/ui/nativos/button";

/** El botón de eliminar de la ficha del club, con su confirmación. */
export function EliminarClub({
  nombre,
  eliminar,
}: {
  nombre: string;
  /** Si sale bien, redirige: no devuelve nada. */
  eliminar: () => Promise<ResultadoSimple | void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eliminando, iniciarEliminar] = useTransition();

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        aria-label="Eliminar club"
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
      >
        <Trash2 />
        <span className="max-sm:hidden">Eliminar club</span>
      </Button>
      <DialogoConfirmar
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo={`¿Eliminar ${nombre}?`}
        accion="Eliminar club"
        accionPendiente="Eliminando…"
        pendiente={eliminando}
        error={error}
        onConfirmar={() =>
          iniciarEliminar(async () => {
            const resultado = await eliminar();
            if (resultado && !resultado.ok) setError(resultado.error);
          })
        }
      >
        <p>
          Sus Admins dejan de verlo y de administrarlo, y su sitio deja de estar a la vista. Sus
          datos quedan guardados.
        </p>
        <p>Lo podés restaurar desde «Ver eliminados», en Clubes.</p>
      </DialogoConfirmar>
    </>
  );
}
