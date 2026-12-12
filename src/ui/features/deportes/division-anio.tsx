"use client";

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
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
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
  anios,
  soloLectura,
  avisoSoloLectura = "Año pasado: solo lectura.",
  plantel,
  excluidos,
  candidatos,
  cumplen,
  paraAgregar,
  baseRuta,
  agregar,
  quitar,
  excluir,
  reincorporar,
  traer,
}: {
  anio: number;
  anios: number[];
  soloLectura: boolean;
  /** Texto del cartel cuando no se puede editar. */
  avisoSoloLectura?: string;
  plantel: JugadorEnPlantel[];
  excluidos: Excluido[];
  candidatos: SocioEnDivisionAnio[];
  cumplen: SocioEnDivisionAnio[];
  paraAgregar: SocioParaBuscar[];
  /** Ruta de la división; el selector agrega `?anio=`. */
  baseRuta: string;
  agregar: (socioId: string) => Promise<ResultadoSimple>;
  quitar: (socioId: string) => Promise<ResultadoSimple>;
  excluir: (socioId: string, motivo: string) => Promise<ResultadoSimple>;
  reincorporar: (socioId: string) => Promise<ResultadoSimple>;
  traer?: () => Promise<ResultadoSimple>;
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

  function datosDe(socioId: string): SocioParaBuscar | undefined {
    return paraAgregar.find((socio) => socio.socioId === socioId);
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

  function reincorporarSocio(socioId: string) {
    if (soloLectura || pendienteSumar) return;
    setErrorSumar(null);
    setPendienteSumar(socioId);
    startSumar(async () => {
      const resultado = await reincorporar(socioId);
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

  function sumarSocio(socioId: string) {
    if (soloLectura || pendienteSumar) return;
    const datos = datosDe(socioId);
    const modo = datos ? accionParaSumar(datos) : "Agregar";
    setErrorSumar(null);
    setPendienteSumar(socioId);
    startSumar(async () => {
      const resultado =
        modo === "Reincorporar" ? await reincorporar(socioId) : await agregar(socioId);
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

  function textoBoton(socioId: string, accion: "Agregar" | "Reincorporar"): string {
    if (pendienteSumar !== socioId) return accion;
    return accion === "Reincorporar" ? "Reincorporando…" : "Agregando…";
  }

  function confirmarQuitar() {
    if (!aQuitar || soloLectura) return;
    const id = aQuitar.socioId;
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
    const id = aExcluir.socioId;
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

  function botonSumar(socioId: string) {
    const datos = datosDe(socioId);
    const accion = datos ? accionParaSumar(datos) : "Agregar";
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pendienteSumar !== null}
        onClick={() => sumarSocio(socioId)}
      >
        <UserPlus className="size-3.5" />
        {textoBoton(socioId, accion)}
      </Button>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="anio-division">Año</Label>
          <select
            id="anio-division"
            value={String(anio)}
            onChange={(evento) => {
              const elegido = Number(evento.target.value);
              if (elegido !== anio) router.push(`${baseRuta}?anio=${elegido}`);
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {anios.map((opcion) => (
              <option key={opcion} value={String(opcion)}>
                {opcion}
              </option>
            ))}
          </select>
        </div>
        {soloLectura ? (
          <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm" role="status">
            {avisoSoloLectura}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground" role="status">
            Este año se puede editar.
          </p>
        )}
      </div>

      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">Plantel</h2>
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
                <li key={socio.socioId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{socio.nombre}</p>
                    <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                    {conflicto ? (
                      <p className="mt-1 text-xs text-destructive">{conflicto}</p>
                    ) : null}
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
              <li key={socio.socioId} className="flex items-center gap-3 px-4 py-2.5">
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
                    onClick={() => reincorporarSocio(socio.socioId)}
                  >
                    <UserPlus className="size-3.5" />
                    {textoBoton(socio.socioId, "Reincorporar")}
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
          <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Buscar socio</h2>
          <div className="flex flex-col gap-3 px-4 py-3">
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
                      <li key={socio.socioId} className="flex items-center gap-3 px-3 py-2.5">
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
                        {botonSumar(socio.socioId)}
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
              ? "Ningún socio cumple la condición efectiva de este año."
              : "Nadie para sugerir. Quien está excluido, o arrastra la exclusión del año anterior, no aparece acá."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {candidatos.map((socio) => (
              <li key={socio.socioId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{socio.nombre}</p>
                  <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                </div>
                {soloLectura ? null : botonSumar(socio.socioId)}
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
            Ningún socio cumple la condición efectiva de este año.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {cumplen.map((socio) => {
              const datos = datosDe(socio.socioId);
              const nota = datos ? notaDeExclusion(datos) : null;
              return (
                <li key={socio.socioId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{socio.nombre}</p>
                    <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                    {nota ? <p className="mt-1 text-xs text-destructive">{nota}</p> : null}
                  </div>
                  {soloLectura ? null : botonSumar(socio.socioId)}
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
    </div>
  );
}
