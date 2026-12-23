"use client";

import type { InsigniaLesion } from "@/dominio/insignias-lesion";
import { InsigniaDeLesion } from "@/ui/features/lesiones/insignia-lesion";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserMinus, UserPlus, UserX } from "lucide-react";
import {
  filtrarParaAgregar,
  type JugadorEnPlantel,
  type SocioEnDivisionAnio,
} from "@/dominio/division-anio";
import type { Excluido, SocioParaBuscar } from "@/dominio/exclusion";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import { PosicionesDeLaPersona } from "./posiciones-de-la-persona";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { NumeroAcento } from "@/ui/compartidos/estetica";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { Button } from "@/ui/nativos/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/nativos/dialog";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

/** Null si cumple. Si no, el texto que ve el Admin junto a Quitar y Excluir. */
export function textoConflictoEnPlantel(jugador: JugadorEnPlantel): string | null {
  if (!jugador.enConflicto || !jugador.motivo) return null;
  return `En conflicto: ${jugador.motivo}. Podés dejarlo en el plantel, quitarlo o excluirlo.`;
}

/** Agregar es el alta común. Reincorporar levanta una exclusión o su arrastre. */
export function accionParaSumar(socio: {
  motivoExclusion: string | null;
  arrastra: boolean;
}): "Agregar" | "Reincorporar" {
  if (socio.motivoExclusion || socio.arrastra) return "Reincorporar";
  return "Agregar";
}

/** Null si no está excluido ni arrastra. Si no, la nota del buscador y de quienes cumplen. */
export function notaDeExclusion(socio: {
  motivoExclusion: string | null;
  arrastra: boolean;
}): string | null {
  if (socio.motivoExclusion) return `Excluido: ${socio.motivoExclusion}.`;
  if (socio.arrastra) return "Excluido el año anterior.";
  return null;
}

function detalle(socio: SocioEnDivisionAnio, anio: number): string {
  return `${textoSexo(socio.sexo)} · ${socio.edad} años en ${anio}`;
}

/**
 * Una división en un año: plantel (alta, quita, traer el año anterior,
 * conflicto y exclusión), excluidos, candidatos y quienes cumplen. Traer no
 * copia excluidos. El buscador reincorpora a quien está excluido o arrastra.
 * Un año pasado no se edita.
 */
export function DivisionAnio({
  anio,
  soloLectura,
  plantel,
  excluidos,
  candidatos,
  cumplen,
  paraAgregar,
  agregar,
  quitar,
  excluir,
  reincorporar,
  traer,
  insignias = {},
  clubSlug = "",
  posicionesPorPersona = {},
  catalogoPosiciones = [],
  puedeEditarPosiciones = {},
  sumarPosicion,
  quitarPosicion,
}: {
  insignias?: Record<string, InsigniaLesion>;
  clubSlug?: string;
  anio: number;
  soloLectura: boolean;
  plantel: JugadorEnPlantel[];
  excluidos: Excluido[];
  candidatos: SocioEnDivisionAnio[];
  cumplen: SocioEnDivisionAnio[];
  paraAgregar: SocioParaBuscar[];
  agregar: (personaId: string) => Promise<ResultadoSimple>;
  quitar: (personaId: string) => Promise<ResultadoSimple>;
  excluir: (personaId: string, motivo: string) => Promise<ResultadoSimple>;
  reincorporar: (personaId: string) => Promise<ResultadoSimple>;
  traer?: () => Promise<ResultadoSimple>;
  posicionesPorPersona?: Record<string, PosicionDeJuego[]>;
  catalogoPosiciones?: PosicionDeJuego[];
  puedeEditarPosiciones?: Record<string, boolean>;
  sumarPosicion?: (personaId: string, posicionId: string) => Promise<ResultadoSimple>;
  quitarPosicion?: (personaId: string, posicionId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [errorSumar, setErrorSumar] = useState<string | null>(null);
  const [pendienteSumar, setPendienteSumar] = useState<string | null>(null);
  const [aQuitar, setAQuitar] = useState<JugadorEnPlantel | null>(null);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const [errorTraer, setErrorTraer] = useState<string | null>(null);
  const [quitando, startQuitar] = useTransition();
  const [aExcluir, setAExcluir] = useState<JugadorEnPlantel | null>(null);
  const [motivoExcluir, setMotivoExcluir] = useState("");
  const [errorExcluir, setErrorExcluir] = useState<string | null>(null);
  const [excluyendo, startExcluir] = useTransition();
  const [trayendo, startTraer] = useTransition();
  const [, startSumar] = useTransition();
  const coincidencias = filtrarParaAgregar(paraAgregar, busqueda);

  function datosDe(personaId: string): SocioParaBuscar | undefined {
    return paraAgregar.find((socio) => socio.personaId === personaId);
  }

  function traerJugadores() {
    if (!traer || soloLectura || trayendo) return;
    setErrorTraer(null);
    startTraer(async () => {
      const resultado = await traer();
      if (!resultado.ok) {
        setErrorTraer(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  function reincorporarSocio(personaId: string) {
    if (soloLectura || pendienteSumar) return;
    setErrorSumar(null);
    setPendienteSumar(personaId);
    startSumar(async () => {
      const resultado = await reincorporar(personaId);
      if (!resultado.ok) {
        setErrorSumar(resultado.error);
        setPendienteSumar(null);
        return;
      }
      setPendienteSumar(null);
      setBusqueda("");
      router.refresh();
    });
  }

  function sumarSocio(personaId: string) {
    if (soloLectura || pendienteSumar) return;
    const datos = datosDe(personaId);
    const modo = datos ? accionParaSumar(datos) : "Agregar";
    setErrorSumar(null);
    setPendienteSumar(personaId);
    startSumar(async () => {
      const resultado =
        modo === "Reincorporar" ? await reincorporar(personaId) : await agregar(personaId);
      if (!resultado.ok) {
        setErrorSumar(resultado.error);
        setPendienteSumar(null);
        return;
      }
      setPendienteSumar(null);
      setBusqueda("");
      router.refresh();
    });
  }

  function textoBoton(personaId: string, accion: "Agregar" | "Reincorporar"): string {
    if (pendienteSumar !== personaId) return accion;
    return accion === "Reincorporar" ? "Reincorporando…" : "Agregando…";
  }

  function confirmarQuitar() {
    if (!aQuitar || soloLectura) return;
    const id = aQuitar.personaId;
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

  function confirmarExcluir() {
    if (!aExcluir || soloLectura) return;
    const id = aExcluir.personaId;
    const motivo = motivoExcluir;
    startExcluir(async () => {
      const resultado = await excluir(id, motivo);
      if (!resultado.ok) {
        setErrorExcluir(resultado.error);
        return;
      }
      setAExcluir(null);
      setMotivoExcluir("");
      router.refresh();
    });
  }

  function botonSumar(personaId: string) {
    const datos = datosDe(personaId);
    const accion = datos ? accionParaSumar(datos) : "Agregar";
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pendienteSumar !== null}
        onClick={() => sumarSocio(personaId)}
      >
        <UserPlus className="size-3.5" />
        {textoBoton(personaId, accion)}
      </Button>
    );
  }

  const conflictos = plantel.filter((jugador) => jugador.enConflicto).length;

  return (
    <SeccionDePanel>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NumeroAcento valor={plantel.length} etiqueta="Plantel" />
        <NumeroAcento valor={candidatos.length} etiqueta="Candidatos" />
        <NumeroAcento valor={conflictos} etiqueta="Conflicto" />
      </div>
      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="font-display text-xl uppercase tracking-tight">Plantel</h2>
          {soloLectura || !traer ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={trayendo}
              onClick={traerJugadores}
            >
              {trayendo ? "Trayendo…" : "Traer jugadores del año anterior"}
            </Button>
          )}
        </div>
        {errorTraer ? (
          <p className="px-4 pt-3 text-sm text-destructive" role="alert">
            {errorTraer}
          </p>
        ) : null}
        {plantel.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Todavía no hay nadie en el plantel.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {plantel.map((socio) => {
              const conflicto = textoConflictoEnPlantel(socio);
              return (
                <li key={socio.personaId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{socio.nombre}</p>
                      {insignias[socio.personaId] ? (
                        <InsigniaDeLesion
                          insignia={insignias[socio.personaId]}
                          personaId={socio.personaId}
                          clubSlug={clubSlug}
                          nombre={socio.nombre}
                        />
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                    {conflicto ? (
                      <p className="mt-1 text-xs text-destructive">{conflicto}</p>
                    ) : null}
                    <PosicionesDeLaPersona
                      posiciones={posicionesPorPersona[socio.personaId] ?? []}
                      catalogo={catalogoPosiciones}
                      puedeEditar={puedeEditarPosiciones[socio.personaId] === true}
                      sumar={(posicionId) =>
                        sumarPosicion
                          ? sumarPosicion(socio.personaId, posicionId)
                          : Promise.resolve({ ok: false, error: "No se puede editar." })
                      }
                      quitar={(posicionId) =>
                        quitarPosicion
                          ? quitarPosicion(socio.personaId, posicionId)
                          : Promise.resolve({ ok: false, error: "No se puede editar." })
                      }
                    />
                  </div>
                  {soloLectura ? null : (
                    <div className="flex shrink-0 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setErrorExcluir(null);
                          setMotivoExcluir("");
                          setAExcluir(socio);
                        }}
                      >
                        <UserX className="size-3.5" />
                        Excluir
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setErrorQuitar(null);
                          setAQuitar(socio);
                        }}
                      >
                        <UserMinus className="size-3.5" />
                        Quitar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Excluidos</h2>
        {excluidos.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Nadie está excluido de este año.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {excluidos.map((socio) => (
              <li key={socio.personaId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{socio.nombre}</p>
                  <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                  <p className="mt-1 text-xs text-destructive">Excluido: {socio.motivo}.</p>
                </div>
                {soloLectura ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pendienteSumar !== null}
                    onClick={() => reincorporarSocio(socio.personaId)}
                  >
                    <UserPlus className="size-3.5" />
                    {textoBoton(socio.personaId, "Reincorporar")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {errorSumar ? (
        <p className="text-sm text-destructive" role="alert">
          {errorSumar}
        </p>
      ) : null}

      {soloLectura ? null : (
        <section className="rounded-xl border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Buscar persona</h2>
          <div className="flex flex-col gap-4 px-4 py-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="buscar-plantel">Nombre o apellido</Label>
              <Input
                id="buscar-plantel"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Por ejemplo Álvarez"
                autoComplete="off"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Si no cumple la condición efectiva, entra igual, marcado en conflicto. Quien está
              excluido se reincorpora.
            </p>
            {busqueda.trim() ? (
              coincidencias.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nadie coincide con esa búsqueda, o ya está en el plantel.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {coincidencias.map((socio) => {
                    const nota = notaDeExclusion(socio);
                    return (
                      <li key={socio.personaId} className="flex items-center gap-3 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{socio.nombre}</p>
                          <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                          {nota ? <p className="mt-1 text-xs text-destructive">{nota}</p> : null}
                          {socio.motivo ? (
                            <p className="mt-1 text-xs text-destructive">
                              Entraría en conflicto: {socio.motivo}
                            </p>
                          ) : null}
                        </div>
                        {botonSumar(socio.personaId)}
                      </li>
                    );
                  })}
                </ul>
              )
            ) : null}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Candidatos</h2>
        {candidatos.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            {cumplen.length === 0
              ? "Ninguna persona cumple la condición efectiva de este año."
              : "Nadie para sugerir. Quien está excluido, o arrastra la exclusión del año anterior, no aparece acá."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {candidatos.map((socio) => (
              <li key={socio.personaId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{socio.nombre}</p>
                  <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                </div>
                {soloLectura ? null : botonSumar(socio.personaId)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-medium">
          Cumplen la condición
        </h2>
        <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
          Incluye a quien está excluido o arrastra la exclusión del año anterior. Esos no se
          sugieren como candidatos.
        </p>
        {cumplen.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Ninguna persona cumple la condición efectiva de este año.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {cumplen.map((socio) => {
              const datos = datosDe(socio.personaId);
              const nota = datos ? notaDeExclusion(datos) : null;
              return (
                <li key={socio.personaId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{socio.nombre}</p>
                    <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                    {nota ? <p className="mt-1 text-xs text-destructive">{nota}</p> : null}
                  </div>
                  {soloLectura ? null : botonSumar(socio.personaId)}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DialogoConfirmar
        abierto={aQuitar !== null}
        onCerrar={() => setAQuitar(null)}
        titulo={`¿Quitar a ${aQuitar?.nombre ?? ""} del plantel?`}
        accion="Quitar del plantel"
        accionPendiente="Quitando…"
        pendiente={quitando}
        error={errorQuitar}
        onConfirmar={confirmarQuitar}
      >
        <p>
          Se borra de esta división-año como si nunca hubiera estado. No queda en el historial y
          no es una exclusión.
        </p>
      </DialogoConfirmar>

      <Dialog
        open={aExcluir !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !excluyendo) setAExcluir(null);
        }}
      >
        <DialogContent showCloseButton={!excluyendo}>
          <DialogHeader>
            <DialogTitle>¿Excluir a {aExcluir?.nombre ?? ""}?</DialogTitle>
            <DialogDescription>
              Sale del plantel y no se sugiere como candidato. No es lo mismo que quitar: queda
              el motivo, y el año que viene tampoco se sugiere.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motivo-exclusion">Motivo</Label>
            <Input
              id="motivo-exclusion"
              value={motivoExcluir}
              onChange={(evento) => setMotivoExcluir(evento.target.value)}
              placeholder="Por ejemplo, no quiere jugar este año"
              autoComplete="off"
              disabled={excluyendo}
            />
          </div>
          {errorExcluir ? (
            <p className="text-sm text-destructive" role="alert">
              {errorExcluir}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAExcluir(null)}
              disabled={excluyendo}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmarExcluir}
              disabled={excluyendo}
            >
              <UserX className="size-3.5" />
              {excluyendo ? "Excluyendo…" : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SeccionDePanel>
  );
}
