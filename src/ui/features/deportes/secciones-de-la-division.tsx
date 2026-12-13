"use client";

import { useState } from "react";
import { SelectorAnioDivision } from "@/ui/features/deportes/selector-anio-division";

const SECCIONES = [
  { id: "plantel", titulo: "Plantel" },
  { id: "staff", titulo: "Staff" },
  { id: "entrenamientos", titulo: "Entrenamientos" },
  { id: "asistencia", titulo: "Asistencia" },
] as const;

export type SeccionDivision = (typeof SECCIONES)[number]["id"];

export function seccionInicialDeLaDivision(valor: string | undefined): SeccionDivision {
  if (
    valor === "staff" ||
    valor === "entrenamientos" ||
    valor === "plantel" ||
    valor === "asistencia"
  ) {
    return valor;
  }
  return "plantel";
}

/**
 * Año compartido y pestañas de la división-año. El plantel, el staff, los
 * entrenamientos y el resumen de asistencia leen el mismo `?anio=`.
 */
export function SeccionesDeLaDivision({
  anio,
  anios,
  baseRuta,
  soloLectura,
  avisoSoloLectura,
  seccionInicial = "plantel",
  plantel,
  staff,
  entrenamientos,
  asistencia,
}: {
  anio: number;
  anios: number[];
  baseRuta: string;
  soloLectura: boolean;
  avisoSoloLectura: string;
  seccionInicial?: SeccionDivision;
  plantel: React.ReactNode;
  staff: React.ReactNode;
  entrenamientos: React.ReactNode;
  asistencia: React.ReactNode;
}) {
  const [seccion, setSeccion] = useState<SeccionDivision>(seccionInicial);
  const paneles: Record<SeccionDivision, React.ReactNode> = {
    plantel,
    staff,
    entrenamientos,
    asistencia,
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SelectorAnioDivision anio={anio} anios={anios} baseRuta={baseRuta} />
        {soloLectura ? (
          <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm" role="status">
            {avisoSoloLectura}
          </p>
        ) : null}
      </div>
      <div role="tablist" aria-label="Secciones de la división" className="flex flex-wrap gap-2">
        {SECCIONES.map((item) => {
          const activa = seccion === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={activa}
              aria-controls={`panel-${item.id}`}
              onClick={() => setSeccion(item.id)}
              className={
                activa
                  ? "rounded-full bg-foreground px-3 py-1.5 text-sm font-medium text-background"
                  : "rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground"
              }
            >
              {item.titulo}
            </button>
          );
        })}
      </div>
      {SECCIONES.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`panel-${item.id}`}
          aria-labelledby={`tab-${item.id}`}
          hidden={seccion !== item.id}
        >
          {paneles[item.id]}
        </div>
      ))}
    </div>
  );
}
