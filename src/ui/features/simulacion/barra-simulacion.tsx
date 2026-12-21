"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Shield, X } from "lucide-react";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  filtrarPersonasPorBusqueda,
  resumenSimulacion,
  textoRolActivoParaLista,
  type DatosBarraSimulacion,
} from "@/dominio/simulacion";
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
import { cn } from "@/lib/utils";

type ModoSelector = "persona" | "roles";

export type AccionesBarraSimulacion = {
  simularPersona: (input: {
    clubId: string;
    slug: string;
    personaId: string;
  }) => Promise<ResultadoSimple>;
  simularRoles: (input: {
    clubId: string;
    slug: string;
    selecciones: { rolId: string; divisionAnioIds: string[] }[];
  }) => Promise<ResultadoSimple>;
  salir: (input: { slug: string }) => Promise<ResultadoSimple>;
};

export function BarraSimulacion({
  datos,
  acciones,
}: {
  datos: DatosBarraSimulacion;
  acciones: AccionesBarraSimulacion;
}) {
  const [abierto, setAbierto] = useState(false);
  const [expandida, setExpandida] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const activa = datos.estado !== null;
  const resumen = datos.estado ? resumenSimulacion(datos.estado) : null;
  const fijada = abierto || Boolean(error);
  const visible = expandida || fijada;

  useEffect(() => {
    if (!expandida || fijada) return;
    function alPuntero(evento: PointerEvent) {
      if (raiz.current?.contains(evento.target as Node)) return;
      setExpandida(false);
    }
    document.addEventListener("pointerdown", alPuntero);
    return () => document.removeEventListener("pointerdown", alPuntero);
  }, [expandida, fijada]);

  function salir() {
    setError(null);
    startTransition(async () => {
      const r = await acciones.salir({ slug: datos.slug });
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <div
      ref={raiz}
      className={cn(
        "pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-foreground",
        visible && "border-b shadow-sm",
        visible &&
          (activa
            ? "border-primary bg-muted"
            : "border-border bg-muted/95 backdrop-blur"),
      )}
      role="status"
      aria-live="polite"
      onPointerEnter={(evento) => {
        if (evento.pointerType === "mouse") setExpandida(true);
      }}
      onPointerLeave={(evento) => {
        if (evento.pointerType !== "mouse" || fijada) return;
        if (raiz.current?.contains(document.activeElement)) return;
        setExpandida(false);
      }}
      onFocusCapture={() => setExpandida(true)}
      onBlurCapture={(evento) => {
        if (fijada) return;
        if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) {
          setExpandida(false);
        }
      }}
    >
      {visible ? (
        <>
          <div className="flex items-center gap-2 px-3 py-2 lg:px-4">
            <Shield
              className={cn(
                "size-4 shrink-0",
                activa ? "text-primary" : "text-muted-foreground",
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              {activa ? (
                <>
                  <p className="truncate text-xs font-semibold tracking-wide uppercase">
                    Simulando
                  </p>
                  <p className="truncate text-sm font-medium">{resumen}</p>
                </>
              ) : (
                <p className="truncate text-sm">
                  <span className="font-medium">Super Admin</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {datos.nombreClub}
                  </span>
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {activa ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="hidden sm:inline-flex"
                    onClick={() => setAbierto(true)}
                    disabled={pending}
                  >
                    Cambiar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={salir}
                    disabled={pending}
                  >
                    <span className="sm:hidden">Salir</span>
                    <span className="hidden sm:inline">Salir de simulación</span>
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAbierto(true)}
                  disabled={pending}
                >
                  Ver como…
                </Button>
              )}
            </div>
          </div>
          {error ? (
            <p className="px-3 pb-2 text-xs text-destructive lg:px-4">{error}</p>
          ) : null}
        </>
      ) : (
        <button
          type="button"
          className={cn(
            "block h-1.5 w-full",
            activa ? "bg-primary" : "bg-muted-foreground/50",
          )}
          aria-expanded={false}
          aria-label={
            activa
              ? `Simulando ${resumen}. Mostrar la barra`
              : `Super Admin · ${datos.nombreClub}. Mostrar la barra`
          }
          onClick={() => setExpandida(true)}
        />
      )}

      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent
          side="right"
          className="flex w-full flex-col sm:max-w-md"
        >
          <SelectorVerComo
            datos={datos}
            acciones={acciones}
            onCerrar={() => setAbierto(false)}
            onError={setError}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SelectorVerComo({
  datos,
  acciones,
  onCerrar,
  onError,
}: {
  datos: DatosBarraSimulacion;
  acciones: AccionesBarraSimulacion;
  onCerrar: () => void;
  onError: (msg: string | null) => void;
}) {
  const [modo, setModo] = useState<ModoSelector>("persona");
  const [busqueda, setBusqueda] = useState("");
  const [personaId, setPersonaId] = useState<string | null>(null);
  const [rolesElegidos, setRolesElegidos] = useState<Set<string>>(new Set());
  const [dasPorRol, setDasPorRol] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const [localError, setLocalError] = useState<string | null>(null);

  const personas = useMemo(
    () => filtrarPersonasPorBusqueda(datos.personas, busqueda),
    [datos.personas, busqueda],
  );

  const rolesDivision = datos.roles.filter((r) => r.alcance === "division_anio");
  const necesitaDa = [...rolesElegidos].some((id) =>
    rolesDivision.some((r) => r.id === id),
  );

  function toggleRol(rolId: string) {
    setRolesElegidos((prev) => {
      const next = new Set(prev);
      if (next.has(rolId)) {
        next.delete(rolId);
        setDasPorRol((d) => {
          const copy = { ...d };
          delete copy[rolId];
          return copy;
        });
      } else {
        next.add(rolId);
      }
      return next;
    });
  }

  function simular() {
    setLocalError(null);
    onError(null);
    startTransition(async () => {
      if (modo === "persona") {
        if (!personaId) {
          setLocalError("Elegí una persona.");
          return;
        }
        const r = await acciones.simularPersona({
          clubId: datos.clubId,
          slug: datos.slug,
          personaId,
        });
        if (!r.ok) {
          setLocalError(r.error);
          return;
        }
        onCerrar();
        return;
      }

      const selecciones = [...rolesElegidos].map((rolId) => ({
        rolId,
        divisionAnioIds: dasPorRol[rolId] ?? [],
      }));
      const r = await acciones.simularRoles({
        clubId: datos.clubId,
        slug: datos.slug,
        selecciones,
      });
      if (!r.ok) {
        setLocalError(r.error);
        return;
      }
      onCerrar();
    });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>Ver como…</SheetTitle>
        <SheetDescription>
          Probá el panel del club con otro perfil, sin cambiar cuentas.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Modo de simulación</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="modo-simulacion"
              checked={modo === "persona"}
              onChange={() => setModo("persona")}
            />
            Una persona del club
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="modo-simulacion"
              checked={modo === "roles"}
              onChange={() => setModo("roles")}
            />
            Una combinación de roles
          </label>
        </fieldset>

        {modo === "persona" ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="buscar-persona-sim">Buscar</Label>
              <Input
                id="buscar-persona-sim"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Apellido o nombre"
                autoComplete="off"
              />
            </div>
            <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
              {personas.length === 0 ? (
                <li className="text-sm text-muted-foreground">
                  No hay personas con roles activos
                  {busqueda.trim() ? " que coincidan" : ""}.
                </li>
              ) : (
                personas.map((p) => {
                  const detalle = p.rolesActivos
                    .map((r) => textoRolActivoParaLista(r))
                    .join(" · ");
                  return (
                    <li key={p.id}>
                      <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 hover:bg-muted/60">
                        <input
                          type="radio"
                          name="persona-sim"
                          className="mt-1"
                          checked={personaId === p.id}
                          onChange={() => setPersonaId(p.id)}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">
                            {p.etiqueta}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {detalle}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Roles</p>
              {datos.roles.map((rol) => (
                <label
                  key={rol.id}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={rolesElegidos.has(rol.id)}
                    onChange={() => toggleRol(rol.id)}
                  />
                  <span>
                    {rol.nombre}
                    <span className="text-muted-foreground">
                      {" "}
                      · {rol.alcance === "club" ? "club" : "división-año"}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {necesitaDa ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium">División-año</p>
                {[...rolesElegidos]
                  .map((id) => datos.roles.find((r) => r.id === id))
                  .filter(
                    (r): r is NonNullable<typeof r> =>
                      Boolean(r) && r!.alcance === "division_anio",
                  )
                  .map((rol) => (
                    <div key={rol.id} className="flex flex-col gap-1.5">
                      <Label htmlFor={`da-${rol.id}`}>{rol.nombre}</Label>
                      <select
                        id={`da-${rol.id}`}
                        className="h-9 rounded-lg border border-border bg-background px-2 text-sm"
                        value={(dasPorRol[rol.id] ?? [])[0] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDasPorRol((prev) => ({
                            ...prev,
                            [rol.id]: v ? [v] : [],
                          }));
                        }}
                      >
                        <option value="">Elegí…</option>
                        {datos.divisionesAnio.map((da) => (
                          <option key={da.id} value={da.id}>
                            {da.etiqueta}
                          </option>
                        ))}
                      </select>
                      {(dasPorRol[rol.id] ?? []).length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {(dasPorRol[rol.id] ?? []).map((daId) => {
                            const et =
                              datos.divisionesAnio.find((d) => d.id === daId)
                                ?.etiqueta ?? daId;
                            return (
                              <span
                                key={daId}
                                className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs"
                              >
                                {et}
                                <button
                                  type="button"
                                  aria-label={`Quitar ${et}`}
                                  className="text-muted-foreground hover:text-foreground"
                                  onClick={() =>
                                    setDasPorRol((prev) => ({
                                      ...prev,
                                      [rol.id]: (prev[rol.id] ?? []).filter(
                                        (id) => id !== daId,
                                      ),
                                    }))
                                  }
                                >
                                  <X className="size-3" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      ) : null}
                      {(dasPorRol[rol.id] ?? []).length > 0 ? (
                        <select
                          className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
                          value=""
                          onChange={(e) => {
                            const v = e.target.value;
                            if (!v) return;
                            setDasPorRol((prev) => {
                              const actual = prev[rol.id] ?? [];
                              if (actual.includes(v)) return prev;
                              return { ...prev, [rol.id]: [...actual, v] };
                            });
                          }}
                          aria-label={`Sumar otra división-año a ${rol.nombre}`}
                        >
                          <option value="">+ Sumar otra…</option>
                          {datos.divisionesAnio
                            .filter(
                              (da) => !(dasPorRol[rol.id] ?? []).includes(da.id),
                            )
                            .map((da) => (
                              <option key={da.id} value={da.id}>
                                {da.etiqueta}
                              </option>
                            ))}
                        </select>
                      ) : null}
                    </div>
                  ))}
              </div>
            ) : null}
          </div>
        )}

        {localError ? (
          <p className="text-sm text-destructive">{localError}</p>
        ) : null}
      </div>

      <SheetFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCerrar}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button type="button" onClick={simular} disabled={pending}>
          Simular
        </Button>
      </SheetFooter>
    </>
  );
}
