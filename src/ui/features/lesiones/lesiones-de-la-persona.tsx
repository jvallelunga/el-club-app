"use client";

import { useCallback, useEffect, useState } from "react";
import type { FichaDeLesiones } from "@/dominio/lesiones";
import type { Resultado } from "@/dominio/resultado";
import { SeccionLesiones, type AccionesLesiones } from "./seccion-lesiones";

export type FichaCargada = Resultado<FichaDeLesiones>;

/**
 * Carga y refresca la ficha de lesiones de una Persona. Sin `lesiones.ver` sobre
 * ella el backend no devuelve nada y se muestra «Acceso restringido».
 */
export function LesionesDeLaPersona({
  personaId,
  nombrePersona,
  cargarFicha,
  acciones,
}: {
  personaId: string;
  nombrePersona?: string;
  cargarFicha: (personaId: string) => Promise<FichaCargada>;
  acciones: AccionesLesiones;
}) {
  const [ficha, setFicha] = useState<FichaCargada | null>(null);

  const recargar = useCallback(async () => {
    setFicha(await cargarFicha(personaId));
  }, [cargarFicha, personaId]);

  useEffect(() => {
    let vigente = true;
    void cargarFicha(personaId).then((f) => {
      if (vigente) setFicha(f);
    });
    return () => {
      vigente = false;
    };
  }, [cargarFicha, personaId]);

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
