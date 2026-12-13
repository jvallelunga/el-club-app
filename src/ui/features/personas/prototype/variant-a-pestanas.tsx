"use client";

import { useMemo, useState } from "react";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";
import type { PrototypePersonasProps } from "./host";
import {
  clasificar,
  etiquetaEstado,
  fechaCorta,
  resumenListado,
  type PestanaListado,
  type PersonaDemo,
} from "./tipos";

const NOMBRE = "Pestañas + lista (frame)";

export function VariantA({
  personas,
  onBaja,
  onReAlta,
  onAltaSocio,
  onNueva,
}: PrototypePersonasProps) {
  // onAnotarJugador / onAnotarStaff solo se usan en la variante B.
  const [pestana, setPestana] = useState<PestanaListado>("activos");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<PersonaDemo | null>(null);
  const [fichaTab, setFichaTab] = useState<
    "datos" | "membresia" | "divisiones" | "staff" | "roles"
  >("membresia");
  const [altaAbierta, setAltaAbierta] = useState(false);

  const conteos = useMemo(() => {
    const c = { activos: 0, ex: 0, externos: 0 };
    for (const p of personas) c[clasificar(p)] += 1;
    return c;
  }, [personas]);

  const filtradas = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return personas.filter((p) => {
      if (clasificar(p) !== pestana) return false;
      if (!needle) return true;
      return (
        p.apellido.toLowerCase().includes(needle) ||
        p.nombre.toLowerCase().includes(needle) ||
        p.documento.replace(/\D/g, "").includes(needle.replace(/\D/g, ""))
      );
    });
  }, [personas, pestana, q]);

  const viva = sel ? personas.find((p) => p.id === sel.id) ?? sel : null;

  return (
    <div className="flex flex-col gap-4 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
            Prototipo A · {NOMBRE}
          </p>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Misma idea del frame del issue: pestañas por estado, lista densa y ficha
            en panel lateral.
          </p>
        </div>
        <Button type="button" onClick={() => setAltaAbierta(true)}>
          + Nueva persona
        </Button>
      </header>

      <div className="flex flex-wrap gap-1 border-b border-border pb-px">
        {(
          [
            ["activos", `Socios activos (${conteos.activos})`],
            ["ex", `Ex-socios (${conteos.ex})`],
            ["externos", `Externos (${conteos.externos})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPestana(id)}
            className={
              pestana === id
                ? "-mb-px border-b-2 border-foreground px-3 py-2 text-sm font-medium"
                : "px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar por nombre, apellido o documento"
        className="max-w-md"
      />

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Persona</th>
              <th className="px-3 py-2 font-medium">Documento</th>
              <th className="px-3 py-2 font-medium">Resumen</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-muted-foreground">
                  No hay personas en esta pestaña.
                </td>
              </tr>
            ) : (
              filtradas.map((p) => (
                <tr
                  key={p.id}
                  className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/40"
                  onClick={() => {
                    setSel(p);
                    setFichaTab("membresia");
                  }}
                >
                  <td className="px-3 py-2 font-medium">
                    {p.apellido}, {p.nombre}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{p.documento}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {resumenListado(p)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Sheet open={viva !== null} onOpenChange={(o) => !o && setSel(null)}>
        <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-lg">
          {viva ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  {viva.apellido}, {viva.nombre}
                </SheetTitle>
                <p className="text-sm text-muted-foreground">
                  {etiquetaEstado(viva)} · DNI {viva.documento}
                </p>
              </SheetHeader>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["datos", "Datos"],
                    ["membresia", "Membresía"],
                    ["divisiones", "Divisiones"],
                    ["staff", "Staff"],
                    ["roles", "Roles"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFichaTab(id)}
                    className={
                      fichaTab === id
                        ? "rounded-md bg-foreground px-2.5 py-1 text-xs text-background"
                        : "rounded-md px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted"
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              {fichaTab === "datos" ? (
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted-foreground">Nacimiento</dt>
                  <dd>{fechaCorta(viva.nacimiento)}</dd>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd>{viva.email ?? "—"}</dd>
                  <dt className="text-muted-foreground">Teléfono</dt>
                  <dd>{viva.telefono ?? "—"}</dd>
                </dl>
              ) : null}
              {fichaTab === "membresia" ? (
                <Membresia
                  persona={viva}
                  onBaja={(m) => onBaja(viva.id, m)}
                  onReAlta={() => onReAlta(viva.id)}
                  onAltaSocio={() => onAltaSocio(viva.id)}
                />
              ) : null}
              {fichaTab === "divisiones" ? (
                <ListaSimple
                  vacio="Todavía no jugó en una división."
                  items={viva.comoJugador.map((x) => x.etiqueta)}
                />
              ) : null}
              {fichaTab === "staff" ? (
                <ListaSimple
                  vacio="Sin puestos de staff."
                  items={viva.comoStaff.map((x) => x.etiqueta)}
                />
              ) : null}
              {fichaTab === "roles" ? (
                <p className="text-sm text-muted-foreground">
                  Disponible en 3/5 — sección reservada.
                </p>
              ) : null}
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={altaAbierta} onOpenChange={setAltaAbierta}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Nueva persona</SheetTitle>
          </SheetHeader>
          <FormAlta
            onCancelar={() => setAltaAbierta(false)}
            onGuardar={(alta) => {
              onNueva(alta);
              setAltaAbierta(false);
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

VariantA.displayName = NOMBRE;

function Membresia({
  persona,
  onBaja,
  onReAlta,
  onAltaSocio,
}: {
  persona: PersonaDemo;
  onBaja: (motivo: string) => void;
  onReAlta: () => void;
  onAltaSocio: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const estado = clasificar(persona);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Membresía de Socio</h3>
        {estado === "activos" ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onBaja(motivo)}>
            Registrar baja
          </Button>
        ) : null}
        {estado === "ex" ? (
          <Button type="button" size="sm" onClick={onReAlta}>
            Registrar re-alta
          </Button>
        ) : null}
        {estado === "externos" ? (
          <Button type="button" size="sm" onClick={onAltaSocio}>
            Dar de alta como socio
          </Button>
        ) : null}
      </div>
      {estado === "activos" ? (
        <Input
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Motivo de baja (opcional)"
        />
      ) : null}
      {persona.periodos.length === 0 ? (
        <p className="text-sm text-muted-foreground">No es socio.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {persona.periodos.map((per) => (
            <li key={per.id} className="rounded-lg border border-border px-3 py-2">
              {fechaCorta(per.alta)} → {per.baja ? fechaCorta(per.baja) : "hoy"}
              {per.motivoBaja ? (
                <span className="text-muted-foreground"> ({per.motivoBaja})</span>
              ) : null}
              {!per.baja ? (
                <span className="ml-2 text-xs text-emerald-700">activo</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ListaSimple({ items, vacio }: { items: string[]; vacio: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{vacio}</p>;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {items.map((t) => (
        <li key={t}>• {t}</li>
      ))}
    </ul>
  );
}

function FormAlta({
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
      className="mt-4 flex flex-col gap-3"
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
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1 font-medium">Tipo</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={comoSocio}
            onChange={() => setComoSocio(true)}
          />
          Socio (fecha de alta = hoy)
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={!comoSocio}
            onChange={() => setComoSocio(false)}
          />
          Externo (no es socio)
        </label>
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
