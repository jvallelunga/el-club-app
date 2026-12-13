"use client";

import { useMemo, useState } from "react";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import type { PrototypePersonasProps } from "./host";
import {
  clasificar,
  etiquetaEstado,
  fechaCorta,
  resumenListado,
  type PestanaListado,
  type PersonaDemo,
} from "./tipos";

const NOMBRE = "Directorio → ficha a pantalla";

export function VariantC({
  personas,
  onBaja,
  onReAlta,
  onAltaSocio,
  onNueva,
}: PrototypePersonasProps) {
  // onAnotarJugador / onAnotarStaff solo se usan en la variante B.
  const [vista, setVista] = useState<"lista" | "ficha" | "alta">("lista");
  const [filtro, setFiltro] = useState<PestanaListado>("activos");
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");

  const conteos = useMemo(() => {
    const c = { activos: 0, ex: 0, externos: 0 };
    for (const p of personas) c[clasificar(p)] += 1;
    return c;
  }, [personas]);

  const lista = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return personas.filter((p) => {
      if (clasificar(p) !== filtro) return false;
      if (!needle) return true;
      return (
        p.apellido.toLowerCase().includes(needle) ||
        p.nombre.toLowerCase().includes(needle) ||
        p.documento.includes(needle)
      );
    });
  }, [personas, filtro, q]);

  const sel: PersonaDemo | null =
    selId === null ? null : (personas.find((p) => p.id === selId) ?? null);

  if (vista === "alta") {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 pb-20">
        <button
          type="button"
          className="self-start text-sm text-muted-foreground hover:text-foreground"
          onClick={() => setVista("lista")}
        >
          ← Volver al directorio
        </button>
        <h2 className="text-lg font-semibold">Nueva persona</h2>
        <FormAltaPantalla
          onCancelar={() => setVista("lista")}
          onGuardar={(datos) => {
            onNueva(datos);
            setVista("lista");
          }}
        />
      </div>
    );
  }

  if (vista === "ficha" && sel) {
    const estado = clasificar(sel);
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-20">
        <button
          type="button"
          className="self-start text-sm text-muted-foreground hover:text-foreground"
          onClick={() => {
            setVista("lista");
            setSelId(null);
          }}
        >
          ← Personas
        </button>
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {etiquetaEstado(sel)}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">
              {sel.apellido}, {sel.nombre}
            </h2>
            <p className="text-sm text-muted-foreground">
              DNI {sel.documento} · nac. {fechaCorta(sel.nacimiento)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {estado === "activos" ? (
              <>
                <Input
                  className="w-48"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Motivo de baja"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onBaja(sel.id, motivo);
                    setMotivo("");
                  }}
                >
                  Registrar baja
                </Button>
              </>
            ) : null}
            {estado === "ex" ? (
              <Button type="button" onClick={() => onReAlta(sel.id)}>
                Registrar re-alta
              </Button>
            ) : null}
            {estado === "externos" ? (
              <Button type="button" onClick={() => onAltaSocio(sel.id)}>
                Dar de alta como socio
              </Button>
            ) : null}
          </div>
        </header>

        <section>
          <h3 className="mb-3 text-sm font-medium">Períodos de membresía</h3>
          {sel.periodos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No es socio.</p>
          ) : (
            <div className="grid gap-2">
              {sel.periodos.map((per) => (
                <article
                  key={per.id}
                  className="rounded-xl border border-border px-4 py-3"
                >
                  <p className="text-sm font-medium">
                    {fechaCorta(per.alta)} — {per.baja ? fechaCorta(per.baja) : "hoy"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {per.baja
                      ? `Baja${per.motivoBaja ? `: ${per.motivoBaja}` : ""}`
                      : "Activo"}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-medium">Divisiones como jugador</h3>
            {sel.comoJugador.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguna</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {sel.comoJugador.map((x) => (
                  <li key={x.id}>{x.etiqueta}</li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Staff</h3>
            {sel.comoStaff.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguno</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {sel.comoStaff.map((x) => (
                  <li key={x.id}>{x.etiqueta}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          Roles del club — disponible en 3/5
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
            Prototipo C · {NOMBRE}
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Directorio tipográfico (sin tabla). Al tocar una persona, la ficha
            reemplaza toda la pantalla — como una página, no un panel.
          </p>
        </div>
        <Button type="button" onClick={() => setVista("alta")}>
          + Nueva persona
        </Button>
      </header>

      <div className="flex gap-2">
        {(
          [
            ["activos", `Activos · ${conteos.activos}`],
            ["ex", `Ex · ${conteos.ex}`],
            ["externos", `Externos · ${conteos.externos}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFiltro(id)}
            className={
              filtro === id
                ? "rounded-lg bg-foreground px-3 py-2 text-sm text-background"
                : "rounded-lg border border-border px-3 py-2 text-sm"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar en el directorio…"
        className="max-w-lg"
      />

      <ul className="divide-y divide-border border-y border-border">
        {lista.length === 0 ? (
          <li className="py-8 text-sm text-muted-foreground">Nadie en este filtro.</li>
        ) : (
          lista.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-baseline justify-between gap-4 py-3 text-left hover:bg-muted/30"
                onClick={() => {
                  setSelId(p.id);
                  setVista("ficha");
                }}
              >
                <span>
                  <span className="block text-base font-medium">
                    {p.apellido}, {p.nombre}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {resumenListado(p)}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {p.documento}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

VariantC.displayName = NOMBRE;

function FormAltaPantalla({
  onCancelar,
  onGuardar,
}: {
  onCancelar: () => void;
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
  const [nacimiento, setNacimiento] = useState("2000-01-01");
  const [comoSocio, setComoSocio] = useState(true);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar({ nombre, apellido, documento, nacimiento, comoSocio });
      }}
    >
      <div className="grid gap-1.5">
        <Label>Nombre</Label>
        <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
      </div>
      <div className="grid gap-1.5">
        <Label>Apellido</Label>
        <Input value={apellido} onChange={(e) => setApellido(e.target.value)} required />
      </div>
      <div className="grid gap-1.5">
        <Label>Documento</Label>
        <Input value={documento} onChange={(e) => setDocumento(e.target.value)} required />
      </div>
      <div className="grid gap-1.5">
        <Label>Nacimiento</Label>
        <Input
          type="date"
          value={nacimiento}
          onChange={(e) => setNacimiento(e.target.value)}
          required
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={comoSocio}
          onChange={(e) => setComoSocio(e.target.checked)}
        />
        Dar de alta como socio (si no, queda externo)
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
