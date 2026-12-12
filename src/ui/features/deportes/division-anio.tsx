"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserMinus, UserPlus } from "lucide-react";
import {
  filtrarParaAgregar,
  type JugadorEnPlantel,
  type SocioEnDivisionAnio,
  type SocioParaAgregar,
} from "@/dominio/division-anio";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

/** Null si cumple. Si no, el texto que ve el Admin junto a Quitar. */
export function textoConflictoEnPlantel(jugador: JugadorEnPlantel): string | null {
  if (!jugador.enConflicto || !jugador.motivo) return null;
  return `En conflicto: ${jugador.motivo}. Podés dejarlo en el plantel o quitarlo.`;
}

function detalle(socio: SocioEnDivisionAnio, anio: number): string {
  return `${textoSexo(socio.sexo)} · ${socio.edad} años en ${anio}`;
}

/**
 * Una división en un año: selector, plantel (alta, quita, traer el año
 * anterior y conflicto) y candidatos. Traer no copia excluidos; si no
 * cumplen la condición de este año, entran en conflicto. El buscador agrega
 * a quien no está sugerido. Un año pasado no se edita.
 */
export function DivisionAnio({
  anio,
  anios,
  soloLectura,
  plantel,
  candidatos,
  paraAgregar,
  rutaConAnio,
  agregar,
  quitar,
  traer,
}: {
  anio: number;
  anios: number[];
  soloLectura: boolean;
  plantel: JugadorEnPlantel[];
  candidatos: SocioEnDivisionAnio[];
  paraAgregar: SocioParaAgregar[];
  rutaConAnio: (anio: number) => string;
  agregar: (socioId: string) => Promise<ResultadoSimple>;
  quitar: (socioId: string) => Promise<ResultadoSimple>;
  traer?: () => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [errorAgregar, setErrorAgregar] = useState<string | null>(null);
  const [pendienteAgregar, setPendienteAgregar] = useState<string | null>(null);
  const [aQuitar, setAQuitar] = useState<JugadorEnPlantel | null>(null);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const [errorTraer, setErrorTraer] = useState<string | null>(null);
  const [quitando, startQuitar] = useTransition();
  const [trayendo, startTraer] = useTransition();
  const [, startAgregar] = useTransition();
  const coincidencias = filtrarParaAgregar(paraAgregar, busqueda);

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

  function agregarSocio(socioId: string) {
    if (soloLectura || pendienteAgregar) return;
    setErrorAgregar(null);
    setPendienteAgregar(socioId);
    startAgregar(async () => {
      const resultado = await agregar(socioId);
      if (!resultado.ok) {
        setErrorAgregar(resultado.error);
        setPendienteAgregar(null);
        return;
      }
      setPendienteAgregar(null);
      setBusqueda("");
      router.refresh();
    });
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
              if (elegido !== anio) router.push(rutaConAnio(elegido));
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
          <p
            className="rounded-xl border border-border bg-muted px-4 py-3 text-sm"
            role="status"
          >
            Año pasado: solo lectura.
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
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {errorAgregar ? (
        <p className="text-sm text-destructive" role="alert">
          {errorAgregar}
        </p>
      ) : null}

      {soloLectura ? null : (
        <section className="rounded-xl border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 text-sm font-medium">
            Buscar socio
          </h2>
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
              Si no cumple la condición efectiva, entra igual, marcado en conflicto.
            </p>
            {busqueda.trim() ? (
              coincidencias.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nadie coincide con esa búsqueda, o ya está en el plantel.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {coincidencias.map((socio) => (
                    <li key={socio.socioId} className="flex items-center gap-3 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{socio.nombre}</p>
                        <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                        {socio.motivo ? (
                          <p className="mt-1 text-xs text-destructive">
                            Entraría en conflicto: {socio.motivo}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pendienteAgregar !== null}
                        onClick={() => agregarSocio(socio.socioId)}
                      >
                        <UserPlus className="size-3.5" />
                        {pendienteAgregar === socio.socioId ? "Agregando…" : "Agregar"}
                      </Button>
                    </li>
                  ))}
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
            Ningún socio cumple la condición efectiva de este año.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {candidatos.map((socio) => (
              <li key={socio.socioId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{socio.nombre}</p>
                  <p className="text-xs text-muted-foreground">{detalle(socio, anio)}</p>
                </div>
                {soloLectura ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pendienteAgregar !== null}
                    onClick={() => agregarSocio(socio.socioId)}
                  >
                    <UserPlus className="size-3.5" />
                    {pendienteAgregar === socio.socioId ? "Agregando…" : "Agregar"}
                  </Button>
                )}
              </li>
            ))}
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
          Se borra de esta división-año como si nunca hubiera estado. No queda en el
          historial.
        </p>
      </DialogoConfirmar>
    </div>
  );
}
