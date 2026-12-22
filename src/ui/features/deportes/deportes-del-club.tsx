"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { textoAlRetirarDeporte } from "@/dominio/archivado";
import { textoCantidadActividades } from "@/dominio/actividades";
import type { DeporteDelClub, JugadoresPorDeporte } from "@/dominio/deportes";
import { textoCantidadDivisiones } from "@/dominio/divisiones";
import {
  impactoAlQuitarDeporte,
  textoConfirmacionQuitarDeporte,
  textoJugadores,
  type VinculoJugador,
} from "@/dominio/jugadores";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { EtiquetaSoloSuperAdmin } from "@/ui/compartidos/etiqueta-solo-super-admin";
import { cn } from "@/lib/utils";
import { IconoDeporte } from "./icono-deporte";

/**
 * Los deportes del club. El Admin ve los que el Super Admin habilitó.
 * El Super Admin habilita y quita deportes, al crear el club o después.
 */
export function DeportesDelClub({
  nombreClub,
  slugClub,
  deportes,
  jugadoresPorDeporte,
  divisionesPorDeporte,
  actividadesPorDeporte,
  vinculosJugador,
  deportesConPlantel = [],
  puedeHabilitar = false,
  sumar,
  quitar,
}: {
  nombreClub: string;
  slugClub: string;
  deportes: DeporteDelClub[];
  jugadoresPorDeporte: JugadoresPorDeporte;
  divisionesPorDeporte: Record<string, number>;
  actividadesPorDeporte: Record<string, number>;
  vinculosJugador: VinculoJugador[];
  deportesConPlantel?: readonly string[];
  puedeHabilitar?: boolean;
  sumar: (deporteId: string) => Promise<ResultadoSimple>;
  quitar: (deporteId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [aQuitar, setAQuitar] = useState<DeporteDelClub | null>(null);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const [quitando, startQuitar] = useTransition();
  const [sumando, setSumando] = useState<string | null>(null);
  const [errorSumar, setErrorSumar] = useState<string | null>(null);
  const [, startSumar] = useTransition();

  function rutaJugadores(deporteId: string) {
    return `/c/${slugClub}/deportes/${deporteId}/jugadores`;
  }

  function rutaDivisiones(deporteId: string) {
    return `/c/${slugClub}/deportes/${deporteId}/divisiones`;
  }

  function cantidadJugadores(deporteId: string) {
    return jugadoresPorDeporte[deporteId] ?? 0;
  }

  function cantidadDivisiones(deporteId: string) {
    return divisionesPorDeporte[deporteId] ?? 0;
  }

  function cantidadActividades(deporteId: string) {
    return actividadesPorDeporte[deporteId] ?? 0;
  }

  function sumarDeporte(deporte: DeporteDelClub) {
    if (sumando) return;
    setErrorSumar(null);
    setSumando(deporte.id);
    startSumar(async () => {
      const resultado = await sumar(deporte.id);
      if (!resultado.ok) setErrorSumar(resultado.error);
      router.refresh();
      setSumando(null);
    });
  }

  function confirmarQuitar() {
    if (!aQuitar) return;
    const id = aQuitar.id;
    startQuitar(async () => {
      const resultado = await quitar(id);
      if (!resultado.ok) {
        setErrorQuitar(resultado.error);
        return;
      }
      setAQuitar(null);
      router.refresh();
    });
  }

  const avisoQuitar = aQuitar
    ? textoConfirmacionQuitarDeporte(impactoAlQuitarDeporte(vinculosJugador, aQuitar.id))
    : null;
  const tuvoPlantel = aQuitar ? deportesConPlantel.includes(aQuitar.id) : false;
  const visibles = puedeHabilitar
    ? deportes.filter((deporte) => !deporte.archivado)
    : deportes.filter((deporte) => deporte.enClub && !deporte.archivado);
  const archivados = deportes.filter((deporte) => deporte.archivado);

  return (
    <div className="@container flex w-full flex-col gap-6">
      <div>
        <EncabezadoPanel>
          {puedeHabilitar
            ? `Habilitá los deportes de ${nombreClub}. El Admin arma las actividades y las divisiones.`
            : `Los deportes habilitados en ${nombreClub}. En cada uno se arman las actividades y las divisiones.`}
        </EncabezadoPanel>
        {puedeHabilitar ? (
          <div className="mt-2">
            <EtiquetaSoloSuperAdmin />
          </div>
        ) : null}
      </div>

      {errorSumar ? (
        <p className="text-sm text-destructive" role="alert">
          {errorSumar}
        </p>
      ) : null}

      {visibles.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          {puedeHabilitar
            ? "Todavía no hay deportes en el catálogo. Los crea el Super Admin."
            : "Todavía no hay deportes habilitados. Los habilita el Super Admin."}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {visibles.map((deporte) => {
            const borrado = deporte.borradoEn !== null;
            const texto = (
              <>
                <span className={cn("block font-medium", borrado && "line-through")}>
                  {deporte.nombre}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {borrado
                    ? "Borrado del catálogo: ya no se puede volver a habilitar."
                    : deporte.tipoCancha ?? "Sin tipo de cancha"}
                </span>
              </>
            );
            return (
              <li
                key={deporte.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 @lg:flex-nowrap",
                  borrado && "text-muted-foreground",
                )}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
                  <IconoDeporte clave={deporte.icono} className="size-5" />
                </span>
                {deporte.enClub ? (
                  <Link
                    href={rutaDivisiones(deporte.id)}
                    className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {texto}
                  </Link>
                ) : (
                  <div className="min-w-0 flex-1">{texto}</div>
                )}
                {deporte.enClub ? (
                  <div className="order-last flex w-full flex-wrap items-center gap-1 pl-11 @lg:order-none @lg:w-auto @lg:shrink-0 @lg:flex-nowrap @lg:pl-0">
                    <Link
                      href={rutaDivisiones(deporte.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {textoCantidadActividades(cantidadActividades(deporte.id))}
                    </Link>
                    <Link
                      href={rutaDivisiones(deporte.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {textoCantidadDivisiones(cantidadDivisiones(deporte.id))}
                    </Link>
                    <Link
                      href={rutaJugadores(deporte.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {textoJugadores(cantidadJugadores(deporte.id))}
                    </Link>
                  </div>
                ) : null}
                {borrado ? (
                  <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-xs">
                    Borrado
                  </span>
                ) : puedeHabilitar ? (
                  <Interruptor
                    encendido={deporte.enClub}
                    pendiente={sumando === deporte.id}
                    etiqueta={`${deporte.nombre} en el club`}
                    onClick={() => {
                      if (deporte.enClub) {
                        setErrorQuitar(null);
                        setAQuitar(deporte);
                      } else {
                        sumarDeporte(deporte);
                      }
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {archivados.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-medium">Archivados</h2>
            <p className="text-sm text-muted-foreground">
              No se usan para armar el año en curso. Los años pasados se consultan en solo
              lectura.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-md border border-border bg-card">
            {archivados.map((deporte) => (
              <li key={deporte.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
                  <IconoDeporte clave={deporte.icono} className="size-5" />
                </span>
                <Link
                  href={rutaDivisiones(deporte.id)}
                  className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="block font-medium">{deporte.nombre}</span>
                  <span className="block text-xs text-muted-foreground">
                    {textoCantidadDivisiones(cantidadDivisiones(deporte.id))}
                  </span>
                </Link>
                <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
                  Archivado
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <DialogoConfirmar
        abierto={aQuitar !== null}
        onCerrar={() => setAQuitar(null)}
        titulo={
          tuvoPlantel
            ? `¿Archivar «${aQuitar?.nombre ?? ""}»?`
            : `¿Quitar «${aQuitar?.nombre ?? ""}» del club?`
        }
        accion={tuvoPlantel ? "Archivar" : "Quitar deporte"}
        accionPendiente={tuvoPlantel ? "Archivando…" : "Quitando…"}
        pendiente={quitando}
        error={errorQuitar}
        onConfirmar={confirmarQuitar}
      >
        <p>{textoAlRetirarDeporte(tuvoPlantel)}</p>
        {tuvoPlantel ? null : avisoQuitar ? <p>{avisoQuitar}</p> : null}
        {!tuvoPlantel && aQuitar && cantidadDivisiones(aQuitar.id) > 0 ? (
          <p>
            También se borran {textoCantidadDivisiones(cantidadDivisiones(aQuitar.id))} de este
            deporte, que nunca tuvieron plantel.
          </p>
        ) : null}
      </DialogoConfirmar>
    </div>
  );
}

function Interruptor({
  encendido,
  pendiente,
  etiqueta,
  onClick,
}: {
  encendido: boolean;
  pendiente: boolean;
  etiqueta: string;
  onClick: () => void;
}) {
  const seVeEncendido = encendido || pendiente;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-label={etiqueta}
      disabled={pendiente}
      onClick={onClick}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-70",
        seVeEncendido ? "bg-primary" : "bg-muted-foreground/30",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-background shadow transition-all",
          seVeEncendido ? "left-[22px]" : "left-0.5",
        )}
      />
    </button>
  );
}
