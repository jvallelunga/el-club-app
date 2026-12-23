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
import { coincideBusqueda } from "@/dominio/busqueda";
import { rutaPersonas } from "@/dominio/vista-personas";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { Badge } from "@/ui/nativos/badge";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { EtiquetaSoloSuperAdmin } from "@/ui/compartidos/etiqueta-solo-super-admin";
import { Interruptor } from "@/ui/compartidos/interruptor";
import { cn } from "@/lib/utils";
import { IconoDeporte } from "./icono-deporte";

const CLASE_ENLACE =
  "rounded-md text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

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
  veTodasLasPersonas = false,
  enPanelSuperAdmin = false,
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
  /** Sin la lista completa de Personas, el conteo de jugadores no es un link. */
  veTodasLasPersonas?: boolean;
  /** Ahí todo es del Super Admin: la etiqueta que lo aclara sobra. */
  enPanelSuperAdmin?: boolean;
  sumar: (deporteId: string) => Promise<ResultadoSimple>;
  quitar: (deporteId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [aQuitar, setAQuitar] = useState<DeporteDelClub | null>(null);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const [quitando, startQuitar] = useTransition();
  const [busqueda, setBusqueda] = useState("");
  const [sumando, setSumando] = useState<string | null>(null);
  const [errorSumar, setErrorSumar] = useState<string | null>(null);
  const [, startSumar] = useTransition();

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
  const delClub = puedeHabilitar
    ? deportes.filter((deporte) => !deporte.archivado)
    : deportes.filter((deporte) => deporte.enClub && !deporte.archivado);
  const coinciden = (deporte: DeporteDelClub) =>
    coincideBusqueda(busqueda, [deporte.nombre, deporte.tipoCancha]);
  const visibles = delClub.filter(coinciden);
  const archivados = deportes.filter((deporte) => deporte.archivado && coinciden(deporte));

  return (
    <SeccionDePanel
      descripcion={
        puedeHabilitar
          ? `Habilitá los deportes de ${nombreClub}. El Admin arma las actividades y las divisiones.`
          : `Los deportes habilitados en ${nombreClub}. En cada uno se arman las actividades y las divisiones.`
      }
      detalle={puedeHabilitar && !enPanelSuperAdmin ? <EtiquetaSoloSuperAdmin /> : null}
    >
      {errorSumar ? (
        <p className="text-sm text-destructive" role="alert">
          {errorSumar}
        </p>
      ) : null}

      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Nombre o tipo de cancha"
      />

      {visibles.length === 0 ? (
        <VacioDeLista>
          {delClub.length > 0
            ? "Ningún deporte coincide con la búsqueda."
            : puedeHabilitar
              ? "Todavía no hay deportes en el catálogo. Los crea el Super Admin."
              : "Todavía no hay deportes habilitados. Los habilita el Super Admin."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((deporte) => {
            const borrado = deporte.borradoEn !== null;
            return (
              <TarjetaDeLista
                key={deporte.id}
                href={deporte.enClub ? rutaDivisiones(deporte.id) : undefined}
                className={cn(borrado && "text-muted-foreground")}
                media={
                  <IconoDeLista>
                    <IconoDeporte clave={deporte.icono} />
                  </IconoDeLista>
                }
                titulo={<span className={cn(borrado && "line-through")}>{deporte.nombre}</span>}
                accion={
                  borrado ? (
                    <Badge variant="outline">Borrado</Badge>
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
                  ) : null
                }
              >
                <p className="truncate text-xs text-muted-foreground">
                  {borrado
                    ? "Borrado del catálogo: ya no se puede volver a habilitar."
                    : (deporte.tipoCancha ?? "Sin tipo de cancha")}
                </p>
                {deporte.enClub ? (
                  <div className="relative z-10 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <Link href={rutaDivisiones(deporte.id)} className={CLASE_ENLACE}>
                      {textoCantidadActividades(cantidadActividades(deporte.id))}
                    </Link>
                    <Link href={rutaDivisiones(deporte.id)} className={CLASE_ENLACE}>
                      {textoCantidadDivisiones(cantidadDivisiones(deporte.id))}
                    </Link>
                    {veTodasLasPersonas ? (
                      <Link
                        href={rutaPersonas(slugClub, { deporteId: deporte.id })}
                        className={CLASE_ENLACE}
                      >
                        {textoJugadores(cantidadJugadores(deporte.id))}
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {textoJugadores(cantidadJugadores(deporte.id))}
                      </span>
                    )}
                  </div>
                ) : null}
              </TarjetaDeLista>
            );
          })}
        </GrillaDeLista>
      )}

      {archivados.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-medium">Archivados</h2>
            <p className="text-sm text-muted-foreground">
              No se usan para armar el año en curso. Los años pasados se consultan en solo
              lectura.
            </p>
          </div>
          <GrillaDeLista>
            {archivados.map((deporte) => (
              <TarjetaDeLista
                key={deporte.id}
                href={rutaDivisiones(deporte.id)}
                media={
                  <IconoDeLista>
                    <IconoDeporte clave={deporte.icono} />
                  </IconoDeLista>
                }
                titulo={deporte.nombre}
                accion={<Badge variant="outline">Archivado</Badge>}
              >
                <p className="text-xs text-muted-foreground">
                  {textoCantidadDivisiones(cantidadDivisiones(deporte.id))}
                </p>
              </TarjetaDeLista>
            ))}
          </GrillaDeLista>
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
    </SeccionDePanel>
  );
}
