"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import {
  CONDICION_VACIA,
  describirCondicion,
  validarCondicion,
  type Condicion,
} from "@/dominio/condicion";
import { listasParaElAnioEnCurso, textoAlRetirarDivision } from "@/dominio/archivado";
import type { ClaveIconoDeporte } from "@/dominio/deportes";
import { LARGO_MAXIMO_NOMBRE_DIVISION, type Division } from "@/dominio/divisiones";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { IntegranteStaff, PersonaReferencia } from "@/dominio/staff";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { EditorCondicion } from "@/ui/compartidos/editor-condicion";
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
import { IconoDeporte } from "./icono-deporte";
import { StaffDeLaDivision } from "./staff-de-la-division";

type Edicion = { id: string | null; nombre: string; condicion: Condicion };

/**
 * Divisiones de un deporte del club: crear, editar nombre/condición, reordenar
 * y borrar (#111). El plantel no se arma por condición: cada división abre su
 * año, vacío, con candidatos (#120).
 */
export function DivisionesDelDeporte({
  nombreDeporte,
  icono,
  divisiones,
  baseRuta,
  crear,
  editar,
  borrar,
  reordenar,
  idsConPlantel = [],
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
  divisiones: Division[];
  baseRuta: string;
  crear: (input: { nombre: string; condicion: Condicion }) => Promise<ResultadoConId>;
  editar: (
    divisionId: string,
    input: { nombre: string; condicion: Condicion },
  ) => Promise<ResultadoSimple>;
  borrar: (divisionId: string) => Promise<ResultadoSimple>;
  reordenar: (divisionId: string, delta: -1 | 1) => Promise<ResultadoSimple>;
  /** Divisiones que ya tuvieron jugadores, staff o historial. */
  idsConPlantel?: readonly string[];
  /** El deporte del club está archivado: ninguna división se arma. */
  deporteArchivado?: boolean;
  /** Año pasado al que abre una división archivada. */
  anioPasado?: number;
  /** Staff por división (#113). Opcional para no pelear el merge con #112. */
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
  const [editando, setEditando] = useState<Edicion | null>(null);
  const [aBorrar, setABorrar] = useState<Division | null>(null);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [borrando, startBorrar] = useTransition();
  const [reordenando, setReordenando] = useState<string | null>(null);
  const [, startReordenar] = useTransition();
  const listas = listasParaElAnioEnCurso(
    divisiones.map((division) => ({ ...division, archivado: division.archivada === true })),
    deporteArchivado,
  );
  const tuvoPlantel = aBorrar ? idsConPlantel.includes(aBorrar.id) : false;

  function confirmarBorrado() {
    if (!aBorrar) return;
    const id = aBorrar.id;
    startBorrar(async () => {
      const resultado = await borrar(id);
      if (!resultado.ok) {
        setErrorBorrar(resultado.error);
        return;
      }
      setABorrar(null);
      router.refresh();
    });
  }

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

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
            <IconoDeporte clave={icono} className="size-5" />
          </span>
          <div>
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
              {nombreDeporte}
            </p>
            <h1 className="mt-2 font-display text-4xl uppercase tracking-tight">
              Divisiones
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Agrupaciones de {nombreDeporte} con nombre propio. La condición sugiere
              candidatos para cada año; el plantel se confirma en la división-año.
            </p>
          </div>
        </div>
        {deporteArchivado ? null : (
          <Button
            type="button"
            className="h-10"
            onClick={() =>
              setEditando({ id: null, nombre: "", condicion: CONDICION_VACIA })
            }
          >
            <Plus className="size-4" />
            Nueva división
          </Button>
        )}
      </div>

      {errorLista ? (
        <p className="text-sm text-destructive" role="alert">
          {errorLista}
        </p>
      ) : null}

      {listas.paraArmar.length === 0 && listas.archivados.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Todavía no hay divisiones. Creá la primera, por ejemplo «Los Charitos» o «M18».
        </p>
      ) : listas.paraArmar.length === 0 ? null : (
        <ul className="flex flex-col gap-4">
          {listas.paraArmar.map((division, indice) => {
            return (
              <li
                key={division.id}
                className="rounded-xl border border-border bg-card"
              >
                <div className="flex items-center gap-2 border-b border-border px-3 py-3 sm:gap-3 sm:px-4">
                  <div className="flex shrink-0 flex-col">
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
                        indice === listas.paraArmar.length - 1 || reordenando === division.id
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
                      setEditando({
                        id: division.id,
                        nombre: division.nombre,
                        condicion: division.condicion,
                      })
                    }
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0"
                    aria-label={`Borrar ${division.nombre}`}
                    onClick={() => {
                      setErrorBorrar(null);
                      setABorrar(division);
                    }}
                  >
                    <Trash2 className="size-4" />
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
            );
          })}
        </ul>
      )}

      {listas.archivados.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-medium">Archivadas</h2>
            <p className="text-sm text-muted-foreground">
              No se usan para armar el año en curso. Los años pasados se consultan en solo
              lectura.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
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
                <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                  Archivada
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Sheet open={editando !== null} onOpenChange={(abierto) => !abierto && setEditando(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {editando ? (
            <FormularioDivision
              key={editando.id ?? "nueva"}
              inicial={editando}
              nombreDeporte={nombreDeporte}
              guardar={(input) =>
                editando.id ? editar(editando.id, input) : crear(input)
              }
              onListo={() => {
                setEditando(null);
                router.refresh();
              }}
              onCancelar={() => setEditando(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aBorrar !== null}
        onCerrar={() => setABorrar(null)}
        titulo={
          tuvoPlantel
            ? `¿Archivar «${aBorrar?.nombre ?? ""}»?`
            : `¿Borrar «${aBorrar?.nombre ?? ""}»?`
        }
        accion={tuvoPlantel ? "Archivar" : "Borrar división"}
        accionPendiente={tuvoPlantel ? "Archivando…" : "Borrando…"}
        pendiente={borrando}
        error={errorBorrar}
        onConfirmar={confirmarBorrado}
      >
        <p>{textoAlRetirarDivision(tuvoPlantel)}</p>
      </DialogoConfirmar>
    </div>
  );
}

function FormularioDivision({
  inicial,
  nombreDeporte,
  guardar,
  onListo,
  onCancelar,
}: {
  inicial: Edicion;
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

      <div className="flex flex-1 flex-col gap-5 px-4 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="division-nombre" className="text-sm">
            Nombre
          </Label>
          <Input
            id="division-nombre"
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
            Sin chequeos, se sugiere a quien cumpla la condición del deporte y la del club.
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
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente || !nombre.trim() || !condicionValida}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      </SheetFooter>
    </form>
  );
}
