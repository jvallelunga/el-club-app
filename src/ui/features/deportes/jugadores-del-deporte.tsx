"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, UserMinus, UserPlus } from "lucide-react";
import {
  textoAvisoConflicto,
  type JugadorEnLista,
  type OpcionAnotar,
} from "@/dominio/jugadores";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";
import { cn } from "@/lib/utils";
import { IconoDeporte } from "./icono-deporte";
import type { ClaveIconoDeporte } from "@/dominio/deportes";

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

/**
 * Listado de jugadores de un deporte del club: anotar del padrón, sacar con
 * confirmación (#104) y filas en conflicto si ya no cumplen la efectiva (#105).
 */
export function JugadoresDelDeporte({
  nombreDeporte,
  icono,
  textoCondicion,
  anioActual,
  jugadores,
  opcionesAnotar,
  /** Soft-delete del catálogo: se lista y saca, no se anota (#107). */
  borradoDelCatalogo = false,
  anotar,
  sacar,
}: {
  nombreDeporte: string;
  icono: ClaveIconoDeporte;
  textoCondicion: string;
  anioActual: number;
  jugadores: JugadorEnLista[];
  opcionesAnotar: OpcionAnotar[];
  borradoDelCatalogo?: boolean;
  anotar: (socioId: string) => Promise<ResultadoSimple>;
  sacar: (socioId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [anotando, setAnotando] = useState(false);
  const [aSacar, setASacar] = useState<JugadorEnLista | null>(null);
  const [errorSacar, setErrorSacar] = useState<string | null>(null);
  const [errorAnotar, setErrorAnotar] = useState<string | null>(null);
  const [pendienteAnotar, setPendienteAnotar] = useState<string | null>(null);
  const [sacando, startSacar] = useTransition();
  const [, startAnotar] = useTransition();

  const avisoConflicto = textoAvisoConflicto(
    jugadores.filter((jugador) => jugador.enConflicto).length,
  );

  function confirmarSacar() {
    if (!aSacar) return;
    const id = aSacar.socioId;
    startSacar(async () => {
      const resultado = await sacar(id);
      if (!resultado.ok) {
        setErrorSacar(resultado.error);
        return;
      }
      setASacar(null);
      router.refresh();
    });
  }

  function anotarSocio(socioId: string) {
    if (pendienteAnotar) return;
    setErrorAnotar(null);
    setPendienteAnotar(socioId);
    startAnotar(async () => {
      const resultado = await anotar(socioId);
      if (!resultado.ok) {
        setErrorAnotar(resultado.error);
        setPendienteAnotar(null);
        return;
      }
      setPendienteAnotar(null);
      setAnotando(false);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <IconoDeporte clave={icono} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-medium tracking-tight">{nombreDeporte}</h2>
          <p className="text-sm text-muted-foreground">
            {jugadores.length === 1 ? "1 jugador" : `${jugadores.length} jugadores`} ·{" "}
            {textoCondicion}
          </p>
        </div>
        {borradoDelCatalogo ? null : (
          <Button type="button" onClick={() => { setErrorAnotar(null); setAnotando(true); }}>
            <UserPlus className="size-4" />
            Anotar socio
          </Button>
        )}
      </div>

      {borradoDelCatalogo ? (
        <p className="text-sm text-muted-foreground">
          Borrado del catálogo: no se pueden anotar jugadores nuevos. Sí se puede listar y
          sacar.
        </p>
      ) : null}

      {avisoConflicto ? (
        <p className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-4 shrink-0" />
          {avisoConflicto}
        </p>
      ) : null}

      {jugadores.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          {borradoDelCatalogo
            ? "No hay jugadores en este deporte."
            : "Todavía no hay jugadores en este deporte. Anotá un socio del padrón."}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {jugadores.map((jugador) => (
            <li
              key={jugador.socioId}
              className={cn(
                "flex items-center gap-3 px-4 py-3",
                jugador.enConflicto && "bg-muted/50",
              )}
            >
              <div className={cn("min-w-0 flex-1", jugador.enConflicto && "opacity-60")}>
                <p className="font-medium">{jugador.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {textoSexo(jugador.sexo)} · {jugador.edad} años en {anioActual}
                </p>
              </div>
              {jugador.enConflicto && jugador.motivoConflicto ? (
                <Badge
                  variant="outline"
                  className="max-w-[14rem] shrink border-amber-500/50 text-amber-700 dark:text-amber-400 sm:max-w-xs"
                >
                  {jugador.motivoConflicto}
                </Badge>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setErrorSacar(null);
                  setASacar(jugador);
                }}
              >
                <UserMinus className="size-3.5" />
                Sacar
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={anotando} onOpenChange={(abierto) => !abierto && !pendienteAnotar && setAnotando(false)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Anotar socio</SheetTitle>
            <SheetDescription>
              Elegí del padrón. Los que no cumplen la condición quedan deshabilitados.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-2 px-4 pb-4">
            {errorAnotar ? (
              <p className="text-sm text-destructive" role="alert">
                {errorAnotar}
              </p>
            ) : null}
            {opcionesAnotar.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay más socios para anotar: o ya están en el deporte, o el padrón está vacío.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {opcionesAnotar.map((opcion) => (
                  <li key={opcion.socioId}>
                    <button
                      type="button"
                      disabled={!opcion.puede || pendienteAnotar !== null}
                      onClick={() => anotarSocio(opcion.socioId)}
                      className={cn(
                        "flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left outline-none transition-colors",
                        opcion.puede
                          ? "hover:bg-muted/60 focus-visible:bg-muted/60"
                          : "cursor-not-allowed opacity-60",
                        pendienteAnotar === opcion.socioId && "bg-muted/60",
                      )}
                    >
                      <span className="font-medium">{opcion.nombre}</span>
                      <span className="text-xs text-muted-foreground">
                        {textoSexo(opcion.sexo)} · {opcion.edad} años en {anioActual}
                      </span>
                      {opcion.motivo ? (
                        <span className="text-xs text-muted-foreground">{opcion.motivo}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aSacar !== null}
        onCerrar={() => setASacar(null)}
        titulo={`¿Sacar a ${aSacar?.nombre ?? ""} de ${nombreDeporte}?`}
        accion="Sacar del deporte"
        accionPendiente="Sacando…"
        pendiente={sacando}
        error={errorSacar}
        onConfirmar={confirmarSacar}
      >
        <p>Sigue siendo socio. Deja de ser jugador solo si no le queda otro deporte.</p>
      </DialogoConfirmar>
    </div>
  );
}
