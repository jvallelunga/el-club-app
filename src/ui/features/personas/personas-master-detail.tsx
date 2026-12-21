"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  ActividadParaRol,
  AmbitoAsignacion,
  DeporteClubParaRol,
  DivisionAnioParaRol,
  JerarquiaAsignacion,
} from "@/dominio/asignacion-roles";
import {
  conteosFiltroLista,
  etiquetasDeFila,
  filtrarListaPersonas,
  opcionesFiltroLista,
  type FiltroListaPersonas,
} from "@/dominio/lista-personas";
import { textoConfirmacionBorrarPersona } from "@/dominio/jugadores";
import {
  SECCIONES_FICHA,
  eventosTimelineUnificados,
  fechaCorta,
  rolesParaTimeline,
  staffDeAsignacionesParaFicha,
  type EventoTimeline,
  type Persona,
  type PersonaEnFicha,
  type SeccionFicha,
} from "@/dominio/personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { Rol } from "@/dominio/roles";
import { SeccionRoles } from "./seccion-roles";
import { PosicionesEnFicha } from "./posiciones-en-ficha";
import type { DeporteConPosiciones } from "@/dominio/posiciones-de-juego-de-la-persona";
import {
  LesionesDeLaPersona,
  type FichaCargada,
} from "@/ui/features/lesiones/lesiones-de-la-persona";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

export type { PersonaEnFicha, VinculoHistorial } from "@/dominio/personas";

const SELECT =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

type Props = {
  personas: PersonaEnFicha[];
  clubSlug: string;
  roles: Rol[];
  divisionesAnio: DivisionAnioParaRol[];
  deportesClub?: DeporteClubParaRol[];
  actividades?: ActividadParaRol[];
  administraElClub?: boolean;
  ambitosConGestion?: AmbitoAsignacion[];
  jerarquia?: JerarquiaAsignacion;
  anioEnCurso: number;
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
  editar: (personaId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrar: (personaId: string) => Promise<ResultadoSimple>;
  asignarRol: (personaId: string, formData: FormData) => Promise<ResultadoConId>;
  revocarAsignacion: (
    personaId: string,
    asignacionId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
  habilitarAcceso: (personaId: string, formData: FormData) => Promise<ResultadoSimple>;
  revocarAcceso: (personaId: string) => Promise<ResultadoSimple>;
  /** Sección Lesiones: solo se pasa con `lesiones.ver` (en algún alcance); sin ella no aparece. */
  posicionesPorPersona?: Record<string, DeporteConPosiciones[]>;
  sumarPosicion?: (
    personaId: string,
    deporteId: string,
    posicionId: string,
  ) => Promise<ResultadoSimple>;
  quitarPosicion?: (
    personaId: string,
    deporteId: string,
    posicionId: string,
  ) => Promise<ResultadoSimple>;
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
  deportesClub,
  actividades,
  administraElClub,
  ambitosConGestion,
  jerarquia,
  anioEnCurso,
  cargar,
  editar,
  borrar,
  asignarRol,
  revocarAsignacion,
  habilitarAcceso,
  revocarAcceso,
  posicionesPorPersona = {},
  sumarPosicion,
  quitarPosicion,
  lesiones,
}: Props) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [deporteId, setDeporteId] = useState("");
  const [divisionId, setDivisionId] = useState("");
  const [rol, setRol] = useState("");
  const [vinculo, setVinculo] = useState<NonNullable<FiltroListaPersonas["vinculo"]>>("todas");
  const [selId, setSelId] = useState<string | null>(personas[0]?.id ?? null);
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [seccion, setSeccion] = useState<SeccionFicha>("Datos");
  const [aBorrar, setABorrar] = useState<PersonaEnFicha | null>(null);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [borrando, startBorrar] = useTransition();

  const filtro = useMemo<FiltroListaPersonas>(
    () => ({
      busqueda: q,
      deporteId: deporteId || null,
      divisionId: divisionId || null,
      rol: rol || null,
      vinculo,
    }),
    [q, deporteId, divisionId, rol, vinculo],
  );

  const lista = useMemo(
    () => filtrarListaPersonas(personas, filtro),
    [personas, filtro],
  );

  const opciones = useMemo(
    () => opcionesFiltroLista(personas, filtro),
    [personas, filtro],
  );

  const conteos = useMemo(
    () => conteosFiltroLista(personas, filtro),
    [personas, filtro],
  );

  const divisionesVisibles = useMemo(
    () =>
      deporteId
        ? opciones.divisiones.filter((d) => d.deporteId === deporteId)
        : opciones.divisiones,
    [opciones.divisiones, deporteId],
  );

  const sel: PersonaEnFicha | null =
    (selId && personas.find((p) => p.id === selId)) || lista[0] || null;

  const eventos = useMemo(
    () =>
      sel
        ? eventosTimelineUnificados({
            comoJugador: sel.comoJugador,
            comoStaff: sel.comoStaff,
            roles: rolesParaTimeline(sel.asignaciones),
            posiciones: (posicionesPorPersona[sel.id] ?? []).flatMap((deporte) => deporte.historial),
          })
        : [],
    [sel, posicionesPorPersona],
  );

  const seccionesVisibles = SECCIONES_FICHA.filter(
    (nombre) => nombre !== "Lesiones" || Boolean(lesiones),
  );

  const accionAlta = useMemo(
    () => (
      <Button
        type="button"
        onClick={() => {
          setAlta((v) => !v);
          setEditando(false);
        }}
      >
        {alta ? "Cerrar alta" : "+ Nueva persona"}
      </Button>
    ),
    [alta, setAlta, setEditando],
  );
  const accionEnTopBar = useAccionDeLista(accionAlta);

  return (
    <div className="flex flex-col gap-3 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <EncabezadoPanel>
            Una sola lista de Personas del club. Cada fila muestra los vínculos
            deportivos del año en curso.
          </EncabezadoPanel>
        </div>
        {accionEnTopBar ? null : accionAlta}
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

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nombre, apellido o documento…"
        />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Deporte
            <select
              className={SELECT}
              value={deporteId}
              onChange={(e) => {
                setDeporteId(e.target.value);
                setDivisionId("");
              }}
            >
              <option value="">Todos</option>
              {opciones.deportes.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre} ({d.cantidad})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            División
            <select
              className={SELECT}
              value={divisionId}
              onChange={(e) => setDivisionId(e.target.value)}
            >
              <option value="">Todas</option>
              {divisionesVisibles.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre} ({d.cantidad})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Rol
            <select
              className={SELECT}
              value={rol}
              onChange={(e) => setRol(e.target.value)}
            >
              <option value="">Todos</option>
              {opciones.roles.map((r) => (
                <option key={r.nombre} value={r.nombre}>
                  {r.nombre} ({r.cantidad})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Vínculo
            <select
              className={SELECT}
              value={vinculo}
              onChange={(e) =>
                setVinculo(e.target.value as NonNullable<FiltroListaPersonas["vinculo"]>)
              }
            >
              <option value="todas">Todas ({conteos.todas})</option>
              <option value="con">Con vínculo ({conteos.conVinculo})</option>
              <option value="sin">Sin vínculo ({conteos.sinVinculo})</option>
            </select>
          </label>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <aside className="flex max-h-[70vh] flex-col gap-2 rounded-xl border border-border bg-card p-3">
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {lista.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelId(p.id);
                    setEditando(false);
                    setSeccion("Datos");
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
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    DNI {p.documento}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {etiquetasDeFila(p.vinculos, anioEnCurso).map((etiqueta) => (
                      <span
                        key={etiqueta}
                        className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                      >
                        {etiqueta}
                      </span>
                    ))}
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
                  <h2 className="font-display text-3xl uppercase tracking-tight">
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    onClick={() => {
                      setErrorBorrar(null);
                      setABorrar(sel);
                    }}
                  >
                    Borrar
                  </Button>
                  <MenuAcciones key={sel.id} clubSlug={clubSlug} />
                </div>
              </div>

              <div className="flex flex-wrap gap-1 border-b border-border pb-2">
                {seccionesVisibles.map((nombre) => (
                  <button
                    key={nombre}
                    type="button"
                    onClick={() => setSeccion(nombre)}
                    className={
                      seccion === nombre
                        ? "rounded-md bg-muted px-2.5 py-1 text-sm font-medium"
                        : "rounded-md px-2.5 py-1 text-sm text-muted-foreground hover:bg-muted/50"
                    }
                  >
                    {nombre}
                  </button>
                ))}
              </div>

              {seccion === "Datos" ? (
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Documento</dt>
                    <dd>{sel.documento}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Nacimiento</dt>
                    <dd>{fechaCorta(sel.nacimiento)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Sexo</dt>
                    <dd>{sel.sexo === "M" ? "Masculino" : "Femenino"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd>{sel.email ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Teléfono</dt>
                    <dd>{sel.telefono ?? "—"}</dd>
                  </div>
                </dl>
              ) : null}

              {seccion === "Divisiones" ? (
                <ListaVinculos
                  vacio="Todavía no jugó en ninguna división-año."
                  items={sel.comoJugador}
                />
              ) : null}

              {seccion === "Posiciones de juego" ? (
                <PosicionesEnFicha
                  deportes={posicionesPorPersona[sel.id] ?? []}
                  sumar={(deporteId, posicionId) =>
                    sumarPosicion
                      ? sumarPosicion(sel.id, deporteId, posicionId)
                      : Promise.resolve({ ok: false, error: "No se puede editar." })
                  }
                  quitar={(deporteId, posicionId) =>
                    quitarPosicion
                      ? quitarPosicion(sel.id, deporteId, posicionId)
                      : Promise.resolve({ ok: false, error: "No se puede editar." })
                  }
                />
              ) : null}

              {seccion === "Staff" ? (
                <ListaVinculos
                  vacio="Todavía no integró el staff de una división-año."
                  items={staffDeAsignacionesParaFicha(sel.asignaciones)}
                />
              ) : null}

              {seccion === "Roles" ? (
                <SeccionRoles
                  emailPersona={sel.email}
                  usuarioId={sel.usuarioId ?? null}
                  asignaciones={sel.asignaciones}
                  roles={roles}
                  divisionesAnio={divisionesAnio}
                  deportesClub={deportesClub}
                  actividades={actividades}
                  administraElClub={administraElClub}
                  ambitosConGestion={ambitosConGestion}
                  jerarquia={jerarquia}
                  anioEnCurso={anioEnCurso}
                  asignar={(fd) => asignarRol(sel.id, fd)}
                  revocar={(id, fd) => revocarAsignacion(sel.id, id, fd)}
                  habilitar={(fd) => habilitarAcceso(sel.id, fd)}
                  revocarAcceso={() => revocarAcceso(sel.id)}
                />
              ) : null}

              {seccion === "Lesiones" && lesiones ? (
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
              ) : null}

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
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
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
            </div>
          )}
        </section>
      </div>

      <DialogoConfirmar
        abierto={Boolean(aBorrar)}
        onCerrar={() => {
          if (!borrando) setABorrar(null);
        }}
        titulo={
          aBorrar
            ? `¿Borrar a ${aBorrar.apellido}, ${aBorrar.nombre}?`
            : "¿Borrar a esta persona?"
        }
        accion="Borrar persona"
        accionPendiente="Borrando…"
        pendiente={borrando}
        error={errorBorrar}
        onConfirmar={() => {
          if (!aBorrar) return;
          startBorrar(async () => {
            setErrorBorrar(null);
            const r = await borrar(aBorrar.id);
            if (!r.ok) {
              setErrorBorrar(r.error);
              return;
            }
            setABorrar(null);
            setSelId(null);
            router.refresh();
          });
        }}
      >
        <p>Esta acción no se puede deshacer.</p>
        {aBorrar && textoConfirmacionBorrarPersona(aBorrar.nombresDeportes) ? (
          <p>{textoConfirmacionBorrarPersona(aBorrar.nombresDeportes)}</p>
        ) : null}
      </DialogoConfirmar>
    </div>
  );
}

function puntoTipo(tipo: EventoTimeline["tipo"]): string {
  if (tipo === "jugador") return "bg-primary";
  if (tipo === "rol") return "bg-secundario";
  if (tipo === "posiciones_de_juego") return "bg-muted-foreground";
  return "bg-foreground";
}

function etiquetaTipo(tipo: EventoTimeline["tipo"]): string {
  if (tipo === "jugador") return "Jugador";
  if (tipo === "rol") return "Rol";
  if (tipo === "posiciones_de_juego") return "Posiciones de juego";
  return "Staff";
}

function ListaVinculos({
  vacio,
  items,
}: {
  vacio: string;
  items: PersonaEnFicha["comoJugador"];
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{vacio}</p>;
  }
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {items.map((item) => (
        <li key={item.id}>{item.etiqueta}</li>
      ))}
    </ul>
  );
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
      <p className="text-sm font-medium sm:col-span-2">Nueva persona</p>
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
          className={SELECT}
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
