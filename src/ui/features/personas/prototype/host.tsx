"use client";

import { useMemo, useState, Suspense } from "react";
import type { Socio } from "@/dominio/socios";
import { PrototypeSwitcher } from "@/ui/compartidos/prototype-switcher";
import {
  altaPersona,
  anotarComoJugador,
  anotarComoStaff,
  darAltaComoSocio,
  registrarBaja,
  registrarReAlta,
} from "./acciones";
import { personasDesdeSocios } from "./datos-demo";
import type { PersonaDemo } from "./tipos";
import { VariantA } from "./variant-a-pestanas";
import { VariantB } from "./variant-b-master-detail";
import { VariantC } from "./variant-c-directorio";

/**
 * Tres variantes de Personas (#141), switchable via `?variant=`.
 * Estado solo en memoria: no toca la base.
 */
export type PrototypePersonasProps = {
  personas: PersonaDemo[];
  onBaja: (id: string, motivo: string) => void;
  onReAlta: (id: string) => void;
  onAltaSocio: (id: string) => void;
  onAnotarJugador: (id: string) => void;
  onAnotarStaff: (id: string) => void;
  onNueva: (alta: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    comoSocio: boolean;
  }) => void;
};

const VARIANTES = ["A", "B", "C"] as const;
const NOMBRES = {
  A: "Pestañas + lista",
  B: "Master–detail",
  C: "Directorio → ficha",
};

export function PersonasPrototypeHost({
  socios,
  variant,
}: {
  socios: Socio[];
  variant: string;
}) {
  const iniciales = useMemo(() => personasDesdeSocios(socios), [socios]);
  const [personas, setPersonas] = useState<PersonaDemo[]>(iniciales);
  const clave = variant.toUpperCase();

  const props: PrototypePersonasProps = {
    personas,
    onBaja: (id, motivo) => setPersonas((p) => registrarBaja(p, id, motivo)),
    onReAlta: (id) => setPersonas((p) => registrarReAlta(p, id)),
    onAltaSocio: (id) => setPersonas((p) => darAltaComoSocio(p, id)),
    onAnotarJugador: (id) => setPersonas((p) => anotarComoJugador(p, id)),
    onAnotarStaff: (id) => setPersonas((p) => anotarComoStaff(p, id)),
    onNueva: (alta) => setPersonas((p) => altaPersona(p, alta)),
  };

  return (
    <>
      <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
        PROTOTIPO throwaway de #141 — favorita: B. Historial unificado + menú de
        acciones arriba a la derecha. Otras variantes: barra inferior o ← →.
      </p>
      {clave === "B" ? <VariantB {...props} /> : null}
      {clave === "C" ? <VariantC {...props} /> : null}
      {clave !== "B" && clave !== "C" ? <VariantA {...props} /> : null}
      <Suspense fallback={null}>
        <PrototypeSwitcher variants={VARIANTES} names={NOMBRES} />
      </Suspense>
    </>
  );
}
