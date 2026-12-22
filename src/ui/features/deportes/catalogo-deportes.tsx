"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  separarBorrados,
  textoUso,
  textoUsoColumna,
  type ClubesPorDeporte,
  type Deporte,
  type JugadoresPorDeporte,
} from "@/dominio/deportes";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Button } from "@/ui/nativos/button";
import { IconoDeporte } from "./icono-deporte";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { DESCRIPCION_DEPORTES_CATALOGO } from "@/ui/compartidos/descripciones-panel";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";

const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function CatalogoDeportes({
  deportes,
  clubesPorDeporte,
  jugadoresPorDeporte,
  borrar,
  rutaDeportes,
}: {
  deportes: Deporte[];
  clubesPorDeporte: ClubesPorDeporte;
  jugadoresPorDeporte: JugadoresPorDeporte;
  borrar: (deporteId: string) => Promise<ResultadoSimple>;
  /** El alta está en `${rutaDeportes}/nuevo` y cada deporte en `${rutaDeportes}/${id}`. */
  rutaDeportes: string;
}) {
  const router = useRouter();
  const { activos, borrados } = separarBorrados(deportes);
  const [aBorrar, setABorrar] = useState<Deporte | null>(null);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [borrando, startBorrar] = useTransition();
  const [verBorrados, setVerBorrados] = useState(false);
  const accionNuevo = useMemo(
    () => (
      <Button asChild>
        <Link href={`${rutaDeportes}/nuevo`}>
          <Plus className="size-4" />
          Nuevo deporte
        </Link>
      </Button>
    ),
    [rutaDeportes],
  );
  const accionEnTopBar = useAccionDeLista(accionNuevo);
  const clubesDe = (deporte: Deporte) => clubesPorDeporte[deporte.id] ?? 0;
  const jugadoresDe = (deporte: Deporte) => jugadoresPorDeporte[deporte.id] ?? 0;

  function confirmarBorrado() {
    if (!aBorrar) return;
    const id = aBorrar.id;
    startBorrar(async () => {
      const resultado = await borrar(id);
      if (!resultado.ok) {
        setErrorBorrar(resultado.error);
        return;
      }
      setABorrar(null);
      router.refresh();
    });
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <EncabezadoPanel>{DESCRIPCION_DEPORTES_CATALOGO}</EncabezadoPanel>
        {accionEnTopBar ? null : accionNuevo}
      </div>

      {activos.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Todavía no hay deportes. Creá el primero para que los clubes puedan elegirlo.
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
          <li
            className="hidden items-center gap-3 bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground sm:flex"
            aria-hidden
          >
            <span className="w-10 shrink-0" />
            <span className="grid flex-1 grid-cols-2 gap-4">
              <span>Deporte</span>
              <span>Tipo de cancha</span>
            </span>
            <span className="w-40">Uso</span>
            <span className="w-9" />
          </li>
          {activos.map((deporte) => (
            <li key={deporte.id} className="flex items-center gap-3 pr-4 hover:bg-muted/40">
              <Link
                href={`${rutaDeportes}/${deporte.id}`}
                className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <IconoDeporte clave={deporte.icono} className="size-5" />
                </span>
                <span className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
                  <span className="min-w-0">
                    <span className="block font-medium">{deporte.nombre}</span>
                    {deporte.descripcion ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {deporte.descripcion}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground sm:text-sm sm:text-foreground">
                    {deporte.tipoCancha ?? "Sin tipo de cancha"}
                  </span>
                </span>
                <span className="hidden w-40 shrink-0 text-xs text-muted-foreground sm:block">
                  {textoUsoColumna(clubesDe(deporte), jugadoresDe(deporte))}
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 shrink-0"
                aria-label={`Borrar ${deporte.nombre}`}
                onClick={() => {
                  setErrorBorrar(null);
                  setABorrar(deporte);
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {borrados.length > 0 ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={verBorrados}
            className="self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setVerBorrados((valor) => !valor)}
          >
            {verBorrados ? "Ocultar" : "Ver"} borrados ({borrados.length})
          </button>
          {verBorrados ? (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-dashed border-border">
              {borrados.map((deporte) => (
                <li
                  key={deporte.id}
                  className="flex items-center gap-3 px-4 py-3 text-muted-foreground"
                >
                  <IconoDeporte clave={deporte.icono} className="size-5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate line-through">{deporte.nombre}</span>
                  {deporte.borradoEn ? (
                    <span className="shrink-0 text-xs">
                      Borrado el {FORMATO_FECHA.format(new Date(deporte.borradoEn))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <DialogoConfirmar
        abierto={aBorrar !== null}
        onCerrar={() => setABorrar(null)}
        titulo={`¿Borrar «${aBorrar?.nombre ?? ""}» del catálogo?`}
        accion="Borrar deporte"
        accionPendiente="Borrando…"
        pendiente={borrando}
        error={errorBorrar}
        onConfirmar={confirmarBorrado}
      >
        {aBorrar ? <p>{textoUso(clubesDe(aBorrar), jugadoresDe(aBorrar))}</p> : null}
        <p>
          Los clubes ya no lo van a poder elegir, y los que lo tienen lo ven marcado como
          borrado. Los vínculos con clubes y jugadores no se cortan. Queda en «Ver borrados»
          y ya no se puede editar.
        </p>
      </DialogoConfirmar>
    </div>
  );
}
