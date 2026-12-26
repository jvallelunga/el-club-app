"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import {
  textoPeriodoDeActividades,
  validarPeriodoDeActividades,
  type PeriodoDeActividades,
} from "@/dominio/division-anio";
import type { ResultadoSimple } from "@/dominio/resultado";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";

/**
 * Inicio y fin de actividades de la división-año (#136). Sin fechas propias
 * vale el año completo. Un año pasado o archivado se ve y no se edita.
 */
export function PeriodoDeLaDivisionAnio({
  anio,
  periodo,
  soloLectura,
  guardar,
}: {
  anio: number;
  periodo: PeriodoDeActividades;
  soloLectura: boolean;
  guardar: (inicio: string, fin: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const { hayCambios, marcarGuardado } = useCambios({ inicio, fin }, { activo: abierto });
  const confirmarSalida = useConfirmarSalida();

  function abrir() {
    const guardado = periodo.propio
      ? { inicio: periodo.inicio, fin: periodo.fin }
      : { inicio: "", fin: "" };
    setInicio(guardado.inicio);
    setFin(guardado.fin);
    marcarGuardado(guardado);
    setError(null);
    setAbierto(true);
  }

  function cerrar() {
    if (guardando) return;
    confirmarSalida(() => {
      setAbierto(false);
      setError(null);
    });
  }

  function enviar(nuevoInicio: string, nuevoFin: string) {
    if (guardando) return;
    const decision = validarPeriodoDeActividades({ anio, inicio: nuevoInicio, fin: nuevoFin });
    if (!decision.ok) {
      setError(decision.error);
      return;
    }
    startGuardar(async () => {
      const resultado = await guardar(nuevoInicio, nuevoFin);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setAbierto(false);
      setError(null);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">Inicio y fin de actividades</span>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm">
          {textoPeriodoDeActividades(periodo.inicio, periodo.fin)}
          {periodo.propio ? null : (
            <span className="text-muted-foreground"> · año completo</span>
          )}
        </p>
        {soloLectura ? null : (
          <Button type="button" variant="outline" size="sm" onClick={abrir}>
            <Pencil className="size-3.5" />
            Editar período
          </Button>
        )}
      </div>

      <Sheet
        open={abierto}
        onOpenChange={(siguiente) => {
          if (!siguiente) cerrar();
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Inicio y fin de actividades · {anio}</SheetTitle>
            <SheetDescription>
              Vale para todos los esquemas de esta división en {anio}. Si lo dejás vacío, las
              actividades van del 1/1 al 31/12. Al guardar se rehacen las sesiones futuras que
              siguen iguales al esquema; las pasadas, las reprogramadas, las suspendidas y las
              que ya tienen asistencia quedan como están.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="periodo-inicio">Inicio de actividades</Label>
                <Input
                  id="periodo-inicio"
                  type="date"
                  min={`${anio}-01-01`}
                  max={`${anio}-12-31`}
                  value={inicio}
                  onChange={(evento) => {
                    setInicio(evento.target.value);
                    setError(null);
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="periodo-fin">Fin de actividades</Label>
                <Input
                  id="periodo-fin"
                  type="date"
                  min={`${anio}-01-01`}
                  max={`${anio}-12-31`}
                  value={fin}
                  onChange={(evento) => {
                    setFin(evento.target.value);
                    setError(null);
                  }}
                />
              </div>
            </div>
            {periodo.propio ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={guardando}
                onClick={() => enviar("", "")}
              >
                Usar el año completo
              </Button>
            ) : null}
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <SheetFooter>
            <Button type="button" variant="outline" disabled={guardando} onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={guardando || !hayCambios}
              onClick={() => enviar(inicio, fin)}
            >
              {guardando ? "Guardando…" : "Guardar cambios"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
