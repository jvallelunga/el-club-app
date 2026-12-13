"use client";

import { useCallback, useEffect, useState } from "react";
import type { LesionConEvolucion } from "@/datos/lesiones";
import { SeccionLesiones, type AccionesLesiones } from "./seccion-lesiones";

export type FichaCargada =
  | { ok: true; lesiones: LesionConEvolucion[]; puedeGestionar: boolean }
  | { ok: false; error: string };

/**
 * Carga y refresca la ficha de lesiones de una Persona. Sin `lesiones.ver` sobre
 * ella el backend no devuelve nada y se muestra «Acceso restringido».
 */
export function LesionesDeLaPersona({
  personaId,
  nombrePersona,
  cargarFicha,
  acciones,
  inicial = null,
}: {
  personaId: string;
  nombrePersona?: string;
  cargarFicha: (personaId: string) => Promise<FichaCargada>;
  acciones: AccionesLesiones;
  inicial?: FichaCargada | null;
}) {
  const [ficha, setFicha] = useState<FichaCargada | null>(inicial);

  const recargar = useCallback(async () => {
    setFicha(await cargarFicha(personaId));
  }, [cargarFicha, personaId]);

  useEffect(() => {
    if (inicial) return;
    let vigente = true;
    void cargarFicha(personaId).then((f) => {
      if (vigente) setFicha(f);
    });
    return () => {
      vigente = false;
    };
  }, [cargarFicha, personaId, inicial]);

  if (!ficha) return <p className="text-sm text-muted-foreground">Cargando lesiones…</p>;
  if (!ficha.ok) {
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        Acceso restringido: {ficha.error}
      </p>
    );
  }
  return (
    <SeccionLesiones
      lesiones={ficha.lesiones}
      puedeGestionar={ficha.puedeGestionar}
      nombrePersona={nombrePersona}
      acciones={acciones}
      onCambio={() => void recargar()}
    />
  );
}
