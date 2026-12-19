"use client";

import { INTENSIDADES_PLAN, type FilaPlanInput } from "@/dominio/plan-del-dia";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

const SELECT = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";
const AREA =
  "min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm";

export type ContenidoParaPlan = { id: string; titulo: string };

export function filaVacia(): FilaPlanInput {
  return {
    bloque: "",
    minutos: 10,
    intensidad: "MEDIA",
    objetivo: "",
    actividad: "",
    puntos: "",
    contenidoId: null,
  };
}

/** Cuerpo reutilizable del plan: objetivos del día y filas. #185 lo reusa. */
export function CuerpoPlanCampos({
  objetivos,
  filas,
  contenidos,
  onObjetivos,
  onFilas,
  etiquetaObjetivos = "Objetivos del día",
}: {
  objetivos: string[];
  filas: FilaPlanInput[];
  contenidos: readonly ContenidoParaPlan[];
  onObjetivos: (objetivos: string[]) => void;
  onFilas: (filas: FilaPlanInput[]) => void;
  etiquetaObjetivos?: string;
}) {
  function cambiarFila(indice: number, parcial: Partial<FilaPlanInput>) {
    onFilas(filas.map((fila, i) => (i === indice ? { ...fila, ...parcial } : fila)));
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{etiquetaObjetivos}</legend>
        {objetivos.map((objetivo, i) => (
          <div key={i} className="flex gap-2">
            <Input
              name="objetivoDia"
              value={objetivo}
              aria-label={`Objetivo ${i + 1}`}
              onChange={(e) =>
                onObjetivos(objetivos.map((actual, j) => (j === i ? e.target.value : actual)))
              }
            />
            {objetivos.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onObjetivos(objetivos.filter((_, j) => j !== i))}
              >
                Quitar
              </Button>
            ) : null}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => onObjetivos([...objetivos, ""])}>
          Sumar objetivo
        </Button>
      </fieldset>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Actividades</p>
        {filas.map((fila, i) => (
          <div key={i} className="grid gap-3 rounded-md border border-border p-3 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`fila-bloque-${i}`}>Bloque</Label>
              <Input
                id={`fila-bloque-${i}`}
                name="filaBloque"
                value={fila.bloque}
                onChange={(e) => cambiarFila(i, { bloque: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`fila-minutos-${i}`}>Minutos</Label>
                <Input
                  id={`fila-minutos-${i}`}
                  name="filaMinutos"
                  type="number"
                  min={1}
                  value={fila.minutos}
                  onChange={(e) => cambiarFila(i, { minutos: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`fila-intensidad-${i}`}>Intensidad</Label>
                <select
                  id={`fila-intensidad-${i}`}
                  name="filaIntensidad"
                  className={SELECT}
                  value={fila.intensidad}
                  onChange={(e) => cambiarFila(i, { intensidad: e.target.value })}
                >
                  {INTENSIDADES_PLAN.map((valor) => (
                    <option key={valor} value={valor}>
                      {valor}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor={`fila-objetivo-${i}`}>Objetivo</Label>
              <Input
                id={`fila-objetivo-${i}`}
                name="filaObjetivo"
                value={fila.objetivo}
                onChange={(e) => cambiarFila(i, { objetivo: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor={`fila-actividad-${i}`}>Actividad</Label>
              <textarea
                id={`fila-actividad-${i}`}
                name="filaActividad"
                className={AREA}
                value={fila.actividad}
                onChange={(e) => cambiarFila(i, { actividad: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor={`fila-puntos-${i}`}>Puntos a tener en cuenta</Label>
              <textarea
                id={`fila-puntos-${i}`}
                name="filaPuntos"
                className={AREA}
                value={fila.puntos}
                onChange={(e) => cambiarFila(i, { puntos: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor={`fila-contenido-${i}`}>Contenido de la base</Label>
              <select
                id={`fila-contenido-${i}`}
                name="filaContenido"
                className={SELECT}
                value={fila.contenidoId ?? ""}
                onChange={(e) =>
                  cambiarFila(i, { contenidoId: e.target.value ? e.target.value : null })
                }
              >
                <option value="">Sin contenido</option>
                {contenidos.map((contenido) => (
                  <option key={contenido.id} value={contenido.id}>
                    {contenido.titulo}
                  </option>
                ))}
              </select>
            </div>
            {filas.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onFilas(filas.filter((_, j) => j !== i))}
              >
                Quitar actividad
              </Button>
            ) : null}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => onFilas([...filas, filaVacia()])}>
          Sumar actividad
        </Button>
      </div>
    </div>
  );
}
