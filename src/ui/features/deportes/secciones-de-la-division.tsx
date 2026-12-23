"use client";

import { useState } from "react";
import type { PeriodoDeActividades } from "@/dominio/division-anio";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { SeccionDivision } from "@/dominio/seccion-division";
import { PeriodoDeLaDivisionAnio } from "@/ui/features/deportes/periodo-de-actividades";
import { SelectorAnioDivision } from "@/ui/features/deportes/selector-anio-division";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

const SECCIONES: { id: SeccionDivision; titulo: string }[] = [
  { id: "plantel", titulo: "Plantel" },
  { id: "staff", titulo: "Staff" },
  { id: "entrenamientos", titulo: "Entrenamientos" },
  { id: "asistencia", titulo: "Asistencia" },
];

/**
 * Año compartido y pestañas de la división-año. El plantel, el staff, los
 * entrenamientos y el resumen de asistencia leen el mismo `?anio=`. Junto al
 * año va el inicio y fin de actividades, que vale para todos los esquemas.
 */
export function SeccionesDeLaDivision({
  anio,
  anios,
  baseRuta,
  soloLectura,
  avisoSoloLectura,
  periodo,
  guardarPeriodo,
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
  periodo: PeriodoDeActividades;
  guardarPeriodo: (inicio: string, fin: string) => Promise<ResultadoSimple>;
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
    <SeccionDePanel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-4">
          <SelectorAnioDivision anio={anio} anios={anios} baseRuta={baseRuta} />
          <PeriodoDeLaDivisionAnio
            anio={anio}
            periodo={periodo}
            soloLectura={soloLectura}
            guardar={guardarPeriodo}
          />
        </div>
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
                  ? "rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background"
                  : "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground"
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
    </SeccionDePanel>
  );
}
