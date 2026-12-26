"use client";

import { useCallback, useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import {
  CONDICION_VACIA,
  describirCondicion,
  validarCondicion,
  type Condicion,
} from "@/dominio/condicion";
import { listasParaElAnioEnCurso, textoAlRetirarActividad, textoAlRetirarDivision } from "@/dominio/archivado";
import {
  LARGO_MAXIMO_NOMBRE_ACTIVIDAD,
  type Actividad,
} from "@/dominio/actividades";
import type { ClaveIconoDeporte, FormatoDeporte } from "@/dominio/deportes";
import { LARGO_MAXIMO_NOMBRE_DIVISION, type Division } from "@/dominio/divisiones";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { IntegranteStaff, PersonaReferencia } from "@/dominio/staff";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import { BarraDeLista, VacioDeLista } from "@/ui/compartidos/lista";
import { coincideBusqueda } from "@/dominio/busqueda";
import { cn } from "@/lib/utils";
import { EditorCondicion } from "@/ui/compartidos/editor-condicion";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";
import { IconoDeporte } from "./icono-deporte";
import { StaffDeLaDivision } from "./staff-de-la-division";

type EdicionDivision = {
  id: string | null;
  actividadId: string;
  nombre: string;
  condicion: Condicion;
};

type EdicionActividad = {
  id: string | null;
  nombre: string;
  condicion: Condicion;
  formatoId: string | null;
};

/**
 * Actividades y divisiones de un deporte del club. Toda división pertenece a
 * una actividad. La condición de la actividad y la de la división sugieren
 * candidatos; el plantel se confirma en la división-año.
 */
export function DivisionesDelDeporte({
  nombreDeporte,
  icono,
  actividades,
  divisiones,
  formatos,
  baseRuta,
  crearActividad,
  editarActividad,
  borrarActividad,
  crear,
  editar,
  borrar,
  reordenar,
  idsConPlantel = [],
  idsActividadesConPlantel = [],
  deporteArchivado = false,
  anioPasado,
  staffPorDivision = {},
  personasParaStaff = [],
  documentosPersonas = [],
  asignarStaff,
  quitarStaff,
  editarFichaStaff,
}: {
  nombreDeporte: string;
  icono: ClaveIconoDeporte;
  actividades: Actividad[];
  divisiones: Division[];
  formatos: FormatoDeporte[];
  baseRuta: string;
  crearActividad: (input: {
    nombre: string;
    condicion: Condicion;
    formatoId: string | null;
  }) => Promise<ResultadoConId>;
  editarActividad: (
    actividadId: string,
    input: { nombre: string; condicion: Condicion; formatoId: string | null },
  ) => Promise<ResultadoSimple>;
  borrarActividad: (actividadId: string) => Promise<ResultadoSimple>;
  crear: (
    actividadId: string,
    input: { nombre: string; condicion: Condicion },
  ) => Promise<ResultadoConId>;
  editar: (
    divisionId: string,
    input: { nombre: string; condicion: Condicion },
  ) => Promise<ResultadoSimple>;
  borrar: (divisionId: string) => Promise<ResultadoSimple>;
  reordenar: (divisionId: string, delta: -1 | 1) => Promise<ResultadoSimple>;
  idsConPlantel?: readonly string[];
  idsActividadesConPlantel?: readonly string[];
  deporteArchivado?: boolean;
  anioPasado?: number;
  staffPorDivision?: Record<string, IntegranteStaff[]>;
  personasParaStaff?: PersonaReferencia[];
  documentosPersonas?: readonly string[];
  asignarStaff?: (
    divisionId: string,
    formData: FormData,
  ) => Promise<ResultadoConId>;
  quitarStaff?: (
    divisionId: string,
    asignacionId: string,
  ) => Promise<ResultadoSimple>;
  editarFichaStaff?: (
    staffPersonaId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const confirmarSalida = useConfirmarSalida();
  const [editandoDivision, setEditandoDivision] = useState<EdicionDivision | null>(null);
  const [editandoActividad, setEditandoActividad] = useState<EdicionActividad | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [reordenando, setReordenando] = useState<string | null>(null);
  const [, startReordenar] = useTransition();

  const actividadesListas = listasParaElAnioEnCurso(
    actividades.map((actividad) => ({
      ...actividad,
      archivado: actividad.archivada === true,
    })),
    deporteArchivado,
  );

  function mover(division: Division, delta: -1 | 1) {
    if (reordenando) return;
    setErrorLista(null);
    setReordenando(division.id);
    startReordenar(async () => {
      const resultado = await reordenar(division.id, delta);
      if (!resultado.ok) setErrorLista(resultado.error);
      router.refresh();
      setReordenando(null);
    });
  }

  const abrirNuevaActividad = useCallback(() => {
    setEditandoActividad({
      id: null,
      nombre: "",
      condicion: CONDICION_VACIA,
      formatoId: null,
    });
  }, [setEditandoActividad]);
  const accionNueva = useMemo(
    () =>
      deporteArchivado ? null : (
        <Button type="button" onClick={abrirNuevaActividad}>
          <Plus className="size-4" />
          Nueva actividad
        </Button>
      ),
    [deporteArchivado, abrirNuevaActividad],
  );
  const accionEnTopBar = useAccionDeLista(accionNueva);

  const buscando = busqueda.trim() !== "";

  /** Si coincide la actividad se ven todas sus divisiones; si no, las que coinciden. */
  function divisionesVisibles(actividad: Actividad) {
    const deLaActividad = divisiones.filter((division) => division.actividadId === actividad.id);
    if (coincideBusqueda(busqueda, [actividad.nombre])) return deLaActividad;
    return deLaActividad.filter((division) =>
      coincideBusqueda(busqueda, [actividad.nombre, division.nombre]),
    );
  }

  function coincide(actividad: Actividad) {
    return (
      coincideBusqueda(busqueda, [actividad.nombre]) || divisionesVisibles(actividad).length > 0
    );
  }

  const hayResultados =
    actividadesListas.paraArmar.some(coincide) || actividadesListas.archivados.some(coincide);

  function formatoDe(actividad: Actividad) {
    return formatos.find((formato) => formato.id === actividad.formatoId)?.nombre ?? null;
  }

  return (
    <SeccionDePanel
      media={
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
          <IconoDeporte clave={icono} className="size-5" />
        </span>
      }
      descripcion={`Cada actividad agrupa las divisiones de ${nombreDeporte}. Para estar en una división hay que cumplir la condición de la actividad y la de la división.`}
      accion={accionEnTopBar ? null : accionNueva}
    >
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Actividad o división"
      />

      {errorLista ? (
        <p className="text-sm text-destructive" role="alert">
          {errorLista}
        </p>
      ) : null}

      {actividadesListas.paraArmar.length === 0 && actividadesListas.archivados.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Todavía no hay actividades. Creá la primera, por ejemplo «{nombreDeporte}» o
          «{nombreDeporte} infantil». Si no querés agrupar, alcanza con una sola actividad
          para este deporte.
        </p>
      ) : !hayResultados ? (
        <VacioDeLista>Ninguna actividad ni división coincide con la búsqueda.</VacioDeLista>
      ) : (
        <div className="flex flex-col gap-6">
          {actividadesListas.paraArmar.filter(coincide).map((actividad) => {
            const deLaActividad = divisionesVisibles(actividad);
            const listas = listasParaElAnioEnCurso(
              deLaActividad.map((division) => ({
                ...division,
                archivado: division.archivada === true,
              })),
              false,
            );
            return (
              <section
                key={actividad.id}
                className="flex flex-col gap-4 rounded-md border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-medium">{actividad.nombre}</h2>
                    <p className="text-xs text-muted-foreground">
                      {describirCondicion(actividad.condicion)}
                      {formatoDe(actividad) ? ` · ${formatoDe(actividad)}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9"
                      aria-label={`Editar ${actividad.nombre}`}
                      onClick={() =>
                        setEditandoActividad({
                          id: actividad.id,
                          nombre: actividad.nombre,
                          condicion: actividad.condicion,
                          formatoId: actividad.formatoId,
                        })
                      }
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setEditandoDivision({
                          id: null,
                          actividadId: actividad.id,
                          nombre: "",
                          condicion: CONDICION_VACIA,
                        })
                      }
                    >
                      <Plus className="size-4" />
                      División
                    </Button>
                  </div>
                </div>

                {listas.paraArmar.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Todavía no hay divisiones en esta actividad.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {listas.paraArmar.map((division, indice) => (
                      <li
                        key={division.id}
                        className="rounded-md border border-border"
                      >
                        <div className="flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
                          <div className={cn("flex shrink-0 flex-col", buscando && "hidden")}>
                            <button
                              type="button"
                              disabled={indice === 0 || reordenando === division.id}
                              onClick={() => mover(division, -1)}
                              className="text-muted-foreground disabled:opacity-30"
                              aria-label={`Subir ${division.nombre}`}
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                indice === listas.paraArmar.length - 1 ||
                                reordenando === division.id
                              }
                              onClick={() => mover(division, 1)}
                              className="text-muted-foreground disabled:opacity-30"
                              aria-label={`Bajar ${division.nombre}`}
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                          </div>
                          <Link
                            href={`${baseRuta}/${division.id}`}
                            className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <span className="block font-medium">{division.nombre}</span>
                            <span className="block text-xs text-muted-foreground">
                              {describirCondicion(division.condicion)}
                            </span>
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-9 shrink-0"
                            aria-label={`Editar ${division.nombre}`}
                            onClick={() =>
                              setEditandoDivision({
                                id: division.id,
                                actividadId: division.actividadId,
                                nombre: division.nombre,
                                condicion: division.condicion,
                              })
                            }
                          >
                            <Pencil className="size-4" />
                          </Button>
                        </div>
                        {asignarStaff && quitarStaff && editarFichaStaff ? (
                          <div className="px-3 pb-3 sm:px-4">
                            <StaffDeLaDivision
                              nombreDivision={division.nombre}
                              integrantes={staffPorDivision[division.id] ?? []}
                              personas={personasParaStaff}
                              documentosPersonas={documentosPersonas}
                              asignar={(formData) => asignarStaff(division.id, formData)}
                              quitar={(asignacionId) => quitarStaff(division.id, asignacionId)}
                              editarFicha={editarFichaStaff}
                            />
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                {listas.archivados.length > 0 ? (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {listas.archivados.map((division) => (
                      <li key={division.id} className="flex items-center gap-3 px-4 py-3">
                        <Link
                          href={`${baseRuta}/${division.id}?anio=${anioPasado ?? ""}`}
                          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <span className="block font-medium">{division.nombre}</span>
                          <span className="block text-xs text-muted-foreground">
                            {describirCondicion(division.condicion)}
                          </span>
                        </Link>
                        <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
                          Archivada
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      {actividadesListas.archivados.filter(coincide).length > 0 ? (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-medium">Actividades archivadas</h2>
            <p className="text-sm text-muted-foreground">
              No se usan para armar el año en curso. Los años pasados se consultan en solo
              lectura.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-md border border-border bg-card">
            {actividadesListas.archivados.filter(coincide).map((actividad) => (
              <li key={actividad.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 font-medium">{actividad.nombre}</span>
                  <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
                    Archivada
                  </span>
                </div>
                <ul className="flex flex-col gap-1">
                  {divisionesVisibles(actividad).map((division) => (
                      <li key={division.id}>
                        <Link
                          href={`${baseRuta}/${division.id}?anio=${anioPasado ?? ""}`}
                          className="text-sm text-primary hover:underline"
                        >
                          {division.nombre}
                        </Link>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Sheet
        open={editandoActividad !== null}
        onOpenChange={(abierto) => !abierto && confirmarSalida(() => setEditandoActividad(null))}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {editandoActividad ? (
            <FormularioActividad
              key={editandoActividad.id ?? "nueva"}
              inicial={editandoActividad}
              nombreDeporte={nombreDeporte}
              formatos={formatos}
              eliminar={
                editandoActividad.id ? (
                  <BotonEliminar
                    etiqueta={
                      idsActividadesConPlantel.includes(editandoActividad.id)
                        ? "Archivar actividad"
                        : "Eliminar actividad"
                    }
                    titulo={`¿${
                      idsActividadesConPlantel.includes(editandoActividad.id)
                        ? "Archivar"
                        : "Eliminar"
                    } «${editandoActividad.nombre}»?`}
                    accionPendiente={
                      idsActividadesConPlantel.includes(editandoActividad.id)
                        ? "Archivando…"
                        : "Eliminando…"
                    }
                    eliminar={() => borrarActividad(editandoActividad.id!)}
                    alEliminar={() => {
                      setEditandoActividad(null);
                      router.refresh();
                    }}
                  >
                    <p>
                      {textoAlRetirarActividad(
                        idsActividadesConPlantel.includes(editandoActividad.id),
                      )}
                    </p>
                  </BotonEliminar>
                ) : null
              }
              guardar={(input) =>
                editandoActividad.id
                  ? editarActividad(editandoActividad.id, input)
                  : crearActividad(input)
              }
              onListo={() => {
                setEditandoActividad(null);
                router.refresh();
              }}
              onCancelar={() => confirmarSalida(() => setEditandoActividad(null))}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet
        open={editandoDivision !== null}
        onOpenChange={(abierto) => !abierto && confirmarSalida(() => setEditandoDivision(null))}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {editandoDivision ? (
            <FormularioDivision
              key={editandoDivision.id ?? "nueva"}
              inicial={editandoDivision}
              nombreDeporte={nombreDeporte}
              eliminar={
                editandoDivision.id ? (
                  <BotonEliminar
                    etiqueta={
                      idsConPlantel.includes(editandoDivision.id)
                        ? "Archivar división"
                        : "Eliminar división"
                    }
                    titulo={`¿${
                      idsConPlantel.includes(editandoDivision.id) ? "Archivar" : "Eliminar"
                    } «${editandoDivision.nombre}»?`}
                    accionPendiente={
                      idsConPlantel.includes(editandoDivision.id) ? "Archivando…" : "Eliminando…"
                    }
                    eliminar={() => borrar(editandoDivision.id!)}
                    alEliminar={() => {
                      setEditandoDivision(null);
                      router.refresh();
                    }}
                  >
                    <p>{textoAlRetirarDivision(idsConPlantel.includes(editandoDivision.id))}</p>
                  </BotonEliminar>
                ) : null
              }
              guardar={(input) =>
                editandoDivision.id
                  ? editar(editandoDivision.id, input)
                  : crear(editandoDivision.actividadId, input)
              }
              onListo={() => {
                setEditandoDivision(null);
                router.refresh();
              }}
              onCancelar={() => confirmarSalida(() => setEditandoDivision(null))}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </SeccionDePanel>
  );
}

function FormularioActividad({
  inicial,
  nombreDeporte,
  formatos,
  eliminar,
  guardar,
  onListo,
  onCancelar,
}: {
  eliminar: ReactNode;
  inicial: EdicionActividad;
  nombreDeporte: string;
  formatos: FormatoDeporte[];
  guardar: (input: {
    nombre: string;
    condicion: Condicion;
    formatoId: string | null;
  }) => Promise<ResultadoSimple | ResultadoConId>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [nombre, setNombre] = useState(inicial.nombre);
  const [condicion, setCondicion] = useState(inicial.condicion);
  const [formatoId, setFormatoId] = useState(inicial.formatoId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const esNueva = inicial.id === null;
  const { hayCambios } = useCambios({ nombre, condicion, formatoId }, { activo: !esNueva && !pendiente });
  const condicionValida = validarCondicion(condicion).ok;

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setError(null);
    startTransition(async () => {
      const resultado = await guardar({
        nombre,
        condicion,
        formatoId: formatoId || null,
      });
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{esNueva ? "Nueva actividad" : `Editar ${inicial.nombre}`}</SheetTitle>
        <SheetDescription>
          De {nombreDeporte}. El formato es opcional.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="actividad-nombre" className="text-sm">
            Nombre
          </Label>
          <Input
            id="actividad-nombre"
            className={CLASE_CAMPO}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Rugby infantil"
            maxLength={LARGO_MAXIMO_NOMBRE_ACTIVIDAD}
            required
            autoFocus
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="actividad-formato" className="text-sm">
            Formato{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Select
            id="actividad-formato"
            className={CLASE_CAMPO}
            value={formatoId}
            onChange={(e) => setFormatoId(e.target.value)}
          >
            <option value="">Sin formato</option>
            {formatos.map((formato) => (
              <option key={formato.id} value={formato.id}>
                {formato.nombre}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Condición</span>
          <p className="text-xs text-muted-foreground">
            Sin chequeos, la cumple cualquier persona. Hay que cumplirla también para
            estar en una división de esta actividad.
          </p>
          <EditorCondicion
            condicion={condicion}
            onChange={setCondicion}
            etiqueta="Condición de la actividad"
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <div className="mr-auto">{eliminar}</div>
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={
            pendiente || !nombre.trim() || !condicionValida || (!esNueva && !hayCambios)
          }
        >
          {pendiente ? "Guardando…" : esNueva ? "Guardar" : "Guardar cambios"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function FormularioDivision({
  inicial,
  nombreDeporte,
  eliminar,
  guardar,
  onListo,
  onCancelar,
}: {
  eliminar: ReactNode;
  inicial: EdicionDivision;
  nombreDeporte: string;
  guardar: (input: {
    nombre: string;
    condicion: Condicion;
  }) => Promise<ResultadoSimple | ResultadoConId>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [nombre, setNombre] = useState(inicial.nombre);
  const [condicion, setCondicion] = useState(inicial.condicion);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const esNueva = inicial.id === null;
  const { hayCambios } = useCambios({ nombre, condicion }, { activo: !esNueva && !pendiente });
  const condicionValida = validarCondicion(condicion).ok;

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setError(null);
    startTransition(async () => {
      const resultado = await guardar({ nombre, condicion });
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{esNueva ? "Nueva división" : `Editar ${inicial.nombre}`}</SheetTitle>
        <SheetDescription>
          De {nombreDeporte}. El nombre es solo descriptivo: la condición sugiere
          candidatos, no arma el plantel.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="division-nombre" className="text-sm">
            Nombre
          </Label>
          <Input
            id="division-nombre"
            className={CLASE_CAMPO}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Los Charitos"
            maxLength={LARGO_MAXIMO_NOMBRE_DIVISION}
            required
            autoFocus
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Condición</span>
          <p className="text-xs text-muted-foreground">
            Sin chequeos, se sugiere a quien cumpla la condición de la actividad.
          </p>
          <EditorCondicion
            condicion={condicion}
            onChange={setCondicion}
            etiqueta="Condición de la división"
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <div className="mr-auto">{eliminar}</div>
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={
            pendiente || !nombre.trim() || !condicionValida || (!esNueva && !hayCambios)
          }
        >
          {pendiente ? "Guardando…" : esNueva ? "Guardar" : "Guardar cambios"}
        </Button>
      </SheetFooter>
    </form>
  );
}
