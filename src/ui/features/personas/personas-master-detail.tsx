"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DivisionAnioParaRol } from "@/dominio/asignacion-roles";
import {
  eventosTimelineUnificados,
  fechaCorta,
  resumenListadoPersona,
  type EventoTimeline,
  type Persona,
  type PersonaEnFicha,
} from "@/dominio/personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { Rol } from "@/dominio/roles";
import { SeccionRoles } from "./seccion-roles";
import {
  LesionesDeLaPersona,
  type FichaCargada,
} from "@/ui/features/lesiones/lesiones-de-la-persona";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

export type { PersonaEnFicha, VinculoHistorial } from "@/dominio/personas";

function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

type Props = {
  personas: PersonaEnFicha[];
  clubSlug: string;
  roles: Rol[];
  divisionesAnio: DivisionAnioParaRol[];
  anioEnCurso: number;
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
  editar: (personaId: string, formData: FormData) => Promise<ResultadoSimple>;
  asignarRol: (personaId: string, formData: FormData) => Promise<ResultadoConId>;
  revocarAsignacion: (
    personaId: string,
    asignacionId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
  habilitarAcceso: (personaId: string, formData: FormData) => Promise<ResultadoSimple>;
  revocarAcceso: (personaId: string) => Promise<ResultadoSimple>;
  /** Sección Lesiones: solo se pasa con `lesiones.ver` (en algún alcance); sin ella no aparece. */
  lesiones?: {
    cargarFicha: (personaId: string) => Promise<FichaCargada>;
    cargar: (personaId: string, formData: FormData) => Promise<ResultadoConId>;
    evolucionar: (
      personaId: string,
      lesionId: string,
      formData: FormData,
    ) => Promise<ResultadoSimple>;
  };
};

export function PersonasMasterDetail({
  personas,
  clubSlug,
  roles,
  divisionesAnio,
  anioEnCurso,
  cargar,
  editar,
  asignarRol,
  revocarAsignacion,
  habilitarAcceso,
  revocarAcceso,
  lesiones,
}: Props) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(personas[0]?.id ?? null);
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState(false);

  const lista = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return personas.filter((p) => {
      if (!needle) return true;
      return (
        p.apellido.toLowerCase().includes(needle) ||
        p.nombre.toLowerCase().includes(needle) ||
        p.documento.includes(needle)
      );
    });
  }, [personas, q]);

  const sel: PersonaEnFicha | null =
    (selId && personas.find((p) => p.id === selId)) || lista[0] || null;

  const eventos = useMemo(
    () =>
      sel
        ? eventosTimelineUnificados({
            comoJugador: sel.comoJugador,
            comoStaff: sel.comoStaff,
          })
        : [],
    [sel],
  );

  return (
    <div className="flex flex-col gap-3 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Personas</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Socios activos, ex-socios y externos. Una sola línea temporal de
            historial; las acciones están en el menú de la ficha.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setAlta((v) => !v);
            setEditando(false);
          }}
        >
          {alta ? "Cerrar alta" : "+ Nueva persona"}
        </Button>
      </header>

      {alta ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4">
          <FormularioAlta
            onCancelar={() => setAlta(false)}
            onGuardar={async (formData) => {
              const r = await cargar(formData);
              if (r.ok) {
                setAlta(false);
                router.refresh();
              }
              return r;
            }}
          />
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <aside className="flex max-h-[70vh] flex-col gap-2 rounded-xl border border-border bg-card p-3">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, apellido o documento…"
          />
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {lista.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelId(p.id);
                    setEditando(false);
                  }}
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
                    {resumenListadoPersona(p)}
                  </span>
                </button>
              </li>
            ))}
            {lista.length === 0 ? (
              <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                No hay personas para mostrar.
              </li>
            ) : null}
          </ul>
        </aside>

        <section className="rounded-xl border border-border bg-card p-4">
          {!sel ? (
            <p className="text-sm text-muted-foreground">Elegí una persona.</p>
          ) : editando ? (
            <FormularioEditar
              persona={sel}
              onCancelar={() => setEditando(false)}
              onGuardar={async (formData) => {
                const r = await editar(sel.id, formData);
                if (r.ok) {
                  setEditando(false);
                  router.refresh();
                }
                return r;
              }}
            />
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold tracking-tight">
                    {sel.apellido}, {sel.nombre}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    DNI {sel.documento} · nac. {fechaCorta(sel.nacimiento)}
                    {sel.email ? ` · ${sel.email}` : ""}
                    {sel.telefono ? ` · ${sel.telefono}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditando(true)}
                  >
                    Editar
                  </Button>
                  <MenuAcciones key={sel.id} clubSlug={clubSlug} />
                </div>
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
                            {etiquetaTipo(ev.tipo)}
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

              {lesiones ? (
                <div>
                  <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Lesiones
                  </h3>
                  <LesionesDeLaPersona
                    key={sel.id}
                    personaId={sel.id}
                    nombrePersona={`${sel.apellido}, ${sel.nombre}`}
                    cargarFicha={lesiones.cargarFicha}
                    acciones={{
                      cargar: (fd) => lesiones.cargar(sel.id, fd),
                      evolucionar: (lesionId, fd) => lesiones.evolucionar(sel.id, lesionId, fd),
                    }}
                  />
                </div>
              ) : null}

              <SeccionRoles
                emailPersona={sel.email}
                usuarioId={sel.usuarioId ?? null}
                asignaciones={sel.asignaciones}
                roles={roles}
                divisionesAnio={divisionesAnio}
                anioEnCurso={anioEnCurso}
                asignar={(fd) => asignarRol(sel.id, fd)}
                revocar={(id, fd) => revocarAsignacion(sel.id, id, fd)}
                habilitar={(fd) => habilitarAcceso(sel.id, fd)}
                revocarAcceso={() => revocarAcceso(sel.id)}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function puntoTipo(tipo: EventoTimeline["tipo"]): string {
  if (tipo === "jugador") return "bg-sky-600";
  return "bg-emerald-700";
}

function etiquetaTipo(tipo: EventoTimeline["tipo"]): string {
  if (tipo === "jugador") return "Jugador";
  return "Staff";
}

function MenuAcciones({ clubSlug }: { clubSlug: string }) {
  const [abierto, setAbierto] = useState(false);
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
        onClick={() => setAbierto((v) => !v)}
      >
        Acciones ▾
      </Button>

      {abierto ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-72 rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          <ul className="flex flex-col text-sm">
            <ItemMenu
              onClick={() => {
                window.location.href = `/c/${clubSlug}/deportes`;
              }}
            >
              Anotar como jugador de una división-año
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                window.location.href = `/c/${clubSlug}/deportes`;
              }}
            >
              Anotar como parte del staff
            </ItemMenu>
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function ItemMenu({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className="w-full rounded-lg px-3 py-2 text-left hover:bg-muted"
      >
        {children}
      </button>
    </li>
  );
}

function FormularioAlta({
  onGuardar,
  onCancelar,
}: {
  onGuardar: (formData: FormData) => Promise<ResultadoSimple>;
  onCancelar: () => void;
}) {
  const [comoSocio, setComoSocio] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("comoSocio", comoSocio ? "1" : "0");
        if (comoSocio && !fd.get("fechaAlta")) fd.set("fechaAlta", hoyIso());
        startTransition(async () => {
          setError(null);
          const r = await onGuardar(fd);
          if (!r.ok) setError(r.error);
        });
      }}
    >
      <Campo name="nombre" label="Nombre" required />
      <Campo name="apellido" label="Apellido" required />
      <Campo name="documento" label="Documento" required />
      <Campo name="nacimiento" label="Nacimiento" type="date" required />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="sexo">Sexo</Label>
        <select
          id="sexo"
          name="sexo"
          required
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          defaultValue=""
        >
          <option value="" disabled>
            Elegí…
          </option>
          <option value="M">Masculino</option>
          <option value="F">Femenino</option>
        </select>
      </div>
      <Campo name="email" label="Email (opcional)" type="email" />
      <Campo name="telefono" label="Teléfono (opcional)" />
      <div className="flex flex-col gap-2 sm:col-span-2">
        <p className="text-sm font-medium">Tipo</p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            checked={comoSocio}
            onChange={() => setComoSocio(true)}
          />
          Socio
        </label>
        {comoSocio ? (
          <Campo name="fechaAlta" label="Fecha de alta" type="date" defaultValue={hoyIso()} />
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            checked={!comoSocio}
            onChange={() => setComoSocio(false)}
          />
          Externo (no es socio)
        </label>
      </div>
      {error ? <p className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

function FormularioEditar({
  persona,
  onGuardar,
  onCancelar,
}: {
  persona: Persona;
  onGuardar: (formData: FormData) => Promise<ResultadoSimple>;
  onCancelar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          setError(null);
          const r = await onGuardar(fd);
          if (!r.ok) setError(r.error);
        });
      }}
    >
      <Campo name="nombre" label="Nombre" required defaultValue={persona.nombre} />
      <Campo name="apellido" label="Apellido" required defaultValue={persona.apellido} />
      <Campo name="documento" label="Documento" required defaultValue={persona.documento} />
      <Campo
        name="nacimiento"
        label="Nacimiento"
        type="date"
        required
        defaultValue={persona.nacimiento.slice(0, 10)}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="sexo-editar">Sexo</Label>
        <select
          id="sexo-editar"
          name="sexo"
          required
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          defaultValue={persona.sexo}
        >
          <option value="M">Masculino</option>
          <option value="F">Femenino</option>
        </select>
      </div>
      <Campo name="email" label="Email (opcional)" type="email" defaultValue={persona.email ?? ""} />
      <Campo
        name="telefono"
        label="Teléfono (opcional)"
        defaultValue={persona.telefono ?? ""}
      />
      {error ? <p className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

function Campo({
  name,
  label,
  type = "text",
  required,
  defaultValue,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
      />
    </div>
  );
}
