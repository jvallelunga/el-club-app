"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import type { PrototypePersonasProps } from "./host";
import {
  clasificar,
  etiquetaEstado,
  etiquetaTipoEvento,
  eventosUnificados,
  fechaCorta,
  resumenListado,
  type PestanaListado,
  type PersonaDemo,
  type TipoEventoHistorial,
} from "./tipos";

const NOMBRE = "Master–detail continuo";

export function VariantB({
  personas,
  onBaja,
  onReAlta,
  onAltaSocio,
  onAnotarJugador,
  onAnotarStaff,
  onNueva,
}: PrototypePersonasProps) {
  const [filtro, setFiltro] = useState<PestanaListado | "todas">("todas");
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(personas[0]?.id ?? null);
  const [alta, setAlta] = useState(false);

  const lista = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return personas.filter((p) => {
      if (filtro !== "todas" && clasificar(p) !== filtro) return false;
      if (!needle) return true;
      return (
        p.apellido.toLowerCase().includes(needle) ||
        p.nombre.toLowerCase().includes(needle) ||
        p.documento.includes(needle)
      );
    });
  }, [personas, filtro, q]);

  const sel: PersonaDemo | null =
    (selId && personas.find((p) => p.id === selId)) || lista[0] || null;

  const eventos = useMemo(() => (sel ? eventosUnificados(sel) : []), [sel]);

  return (
    <div className="flex flex-col gap-3 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
            Prototipo B · {NOMBRE}
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Una sola línea temporal (membresía, jugador y staff). Todas las
            acciones de la persona están en el menú arriba a la derecha.
          </p>
        </div>
        <Button type="button" onClick={() => setAlta((v) => !v)}>
          {alta ? "Cerrar alta" : "+ Nueva persona"}
        </Button>
      </header>

      {alta ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-3">
          <MiniAlta
            onGuardar={(datos) => {
              onNueva(datos);
              setAlta(false);
            }}
          />
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <aside className="flex max-h-[70vh] flex-col gap-2 rounded-xl border border-border bg-card p-3">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar…"
          />
          <div className="flex flex-wrap gap-1">
            {(
              [
                ["todas", "Todas"],
                ["activos", "Activos"],
                ["ex", "Ex"],
                ["externos", "Externos"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFiltro(id)}
                className={
                  filtro === id
                    ? "rounded-full bg-foreground px-2.5 py-0.5 text-xs text-background"
                    : "rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {lista.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelId(p.id)}
                  className={
                    sel?.id === p.id
                      ? "w-full rounded-lg bg-muted px-2 py-2 text-left"
                      : "w-full rounded-lg px-2 py-2 text-left hover:bg-muted/50"
                  }
                >
                  <span className="block text-sm font-medium">
                    {p.apellido}, {p.nombre}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {resumenListado(p)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="rounded-xl border border-border bg-card p-4">
          {!sel ? (
            <p className="text-sm text-muted-foreground">Elegí una persona.</p>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {etiquetaEstado(sel)}
                  </p>
                  <h2 className="text-xl font-semibold tracking-tight">
                    {sel.apellido}, {sel.nombre}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    DNI {sel.documento} · nac. {fechaCorta(sel.nacimiento)}
                    {sel.email ? ` · ${sel.email}` : ""}
                  </p>
                </div>
                <MenuAcciones
                  key={sel.id}
                  persona={sel}
                  onBaja={(motivo) => onBaja(sel.id, motivo)}
                  onReAlta={() => onReAlta(sel.id)}
                  onAltaSocio={() => onAltaSocio(sel.id)}
                  onAnotarJugador={() => onAnotarJugador(sel.id)}
                  onAnotarStaff={() => onAnotarStaff(sel.id)}
                />
              </div>

              <div>
                <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Historial
                </h3>
                {eventos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Todavía no hay eventos. Usá el menú Acciones para anotar algo.
                  </p>
                ) : (
                  <ol className="relative ml-2 border-l border-border pl-4">
                    {eventos.map((ev) => (
                      <li key={ev.id} className="relative mb-4 last:mb-0">
                        <span
                          className={`absolute -left-[1.35rem] top-1 size-2.5 rounded-full ${puntoTipo(ev.tipo)}`}
                        />
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {fechaCorta(ev.fecha)}
                          </span>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {etiquetaTipoEvento(ev.tipo)}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{ev.titulo}</p>
                        {ev.detalle ? (
                          <p className="text-xs text-muted-foreground">{ev.detalle}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Roles del club: reservado para 3/5 (también entrarán a esta línea).
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

VariantB.displayName = NOMBRE;

function puntoTipo(tipo: TipoEventoHistorial): string {
  if (tipo === "membresia") return "bg-foreground";
  if (tipo === "jugador") return "bg-sky-600";
  return "bg-emerald-700";
}

function MenuAcciones({
  persona,
  onBaja,
  onReAlta,
  onAltaSocio,
  onAnotarJugador,
  onAnotarStaff,
}: {
  persona: PersonaDemo;
  onBaja: (motivo: string) => void;
  onReAlta: () => void;
  onAltaSocio: () => void;
  onAnotarJugador: () => void;
  onAnotarStaff: () => void;
}) {
  const estado = clasificar(persona);
  const [abierto, setAbierto] = useState(false);
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [motivo, setMotivo] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function fuera(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    if (abierto) document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={abierto}
        aria-haspopup="menu"
        onClick={() => {
          setAbierto((v) => !v);
          setConfirmandoBaja(false);
          setMotivo("");
        }}
      >
        Acciones ▾
      </Button>

      {abierto ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-64 rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          {confirmandoBaja ? (
            <div className="flex flex-col gap-2 p-2">
              <p className="text-sm font-medium">¿Registrar la baja?</p>
              <p className="text-xs text-muted-foreground">
                Cierra el período de socio hoy. El historial se conserva.
              </p>
              <Input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Motivo (opcional)"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setConfirmandoBaja(false);
                    setMotivo("");
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    onBaja(motivo);
                    setConfirmandoBaja(false);
                    setMotivo("");
                    setAbierto(false);
                  }}
                >
                  Confirmar baja
                </Button>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col text-sm">
              <ItemMenu
                onClick={() => {
                  onAnotarJugador();
                  setAbierto(false);
                }}
              >
                Anotar como jugador de una división-año
              </ItemMenu>
              <ItemMenu
                onClick={() => {
                  onAnotarStaff();
                  setAbierto(false);
                }}
              >
                Anotar como parte del staff
              </ItemMenu>
              <li className="my-1 border-t border-border" />
              {estado === "activos" ? (
                <ItemMenu peligro onClick={() => setConfirmandoBaja(true)}>
                  Registrar baja de socio
                </ItemMenu>
              ) : null}
              {estado === "ex" ? (
                <ItemMenu
                  onClick={() => {
                    onReAlta();
                    setAbierto(false);
                  }}
                >
                  Dar de alta nuevamente (re-alta)
                </ItemMenu>
              ) : null}
              {estado === "externos" ? (
                <ItemMenu
                  onClick={() => {
                    onAltaSocio();
                    setAbierto(false);
                  }}
                >
                  Dar de alta como socio
                </ItemMenu>
              ) : null}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ItemMenu({
  children,
  onClick,
  peligro = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  peligro?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className={
          peligro
            ? "w-full rounded-lg px-3 py-2 text-left text-destructive hover:bg-destructive/10"
            : "w-full rounded-lg px-3 py-2 text-left hover:bg-muted"
        }
      >
        {children}
      </button>
    </li>
  );
}

function MiniAlta({
  onGuardar,
}: {
  onGuardar: (alta: {
    nombre: string;
    apellido: string;
    documento: string;
    nacimiento: string;
    comoSocio: boolean;
  }) => void;
}) {
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [documento, setDocumento] = useState("");
  const [comoSocio, setComoSocio] = useState(true);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar({
          nombre,
          apellido,
          documento,
          nacimiento: "2000-01-01",
          comoSocio,
        });
      }}
    >
      <Input
        className="w-28"
        placeholder="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        required
      />
      <Input
        className="w-28"
        placeholder="Apellido"
        value={apellido}
        onChange={(e) => setApellido(e.target.value)}
        required
      />
      <Input
        className="w-28"
        placeholder="DNI"
        value={documento}
        onChange={(e) => setDocumento(e.target.value)}
        required
      />
      <label className="flex items-center gap-1 text-xs">
        <input
          type="checkbox"
          checked={comoSocio}
          onChange={(e) => setComoSocio(e.target.checked)}
        />
        Socio
      </label>
      <Button type="submit" size="sm">
        Guardar
      </Button>
    </form>
  );
}
