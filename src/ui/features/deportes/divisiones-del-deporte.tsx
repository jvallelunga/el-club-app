"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  CONDICION_VACIA,
  describirCondicion,
  validarCondicion,
  type Condicion,
} from "@/dominio/condicion";
import { textoCantidadJugadores, type ClaveIconoDeporte } from "@/dominio/deportes";
import {
  LARGO_MAXIMO_NOMBRE_DIVISION,
  textoAvisoSinDivision,
  type Division,
  type DivisionConJugadores,
} from "@/dominio/divisiones";
import type { JugadorDelDeporte } from "@/dominio/jugadores";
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

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

/**
 * Divisiones de un deporte del club: crear, editar nombre/condición, reordenar
 * y borrar (#111). Los jugadores por división se derivan de la condición (#112):
 * sin metida a mano.
 */
export function DivisionesDelDeporte({
  nombreDeporte,
  icono,
  anioActual,
  porDivision,
  sinDivision,
  crear,
  editar,
  borrar,
  reordenar,
  staffPorDivision = {},
  sociosParaStaff = [],
  documentosStaff = [],
  asignarStaff,
  quitarStaff,
  editarFichaStaff,
}: {
  nombreDeporte: string;
  icono: ClaveIconoDeporte;
  anioActual: number;
  porDivision: DivisionConJugadores[];
  sinDivision: JugadorDelDeporte[];
  crear: (input: { nombre: string; condicion: Condicion }) => Promise<ResultadoConId>;
  editar: (
    divisionId: string,
    input: { nombre: string; condicion: Condicion },
  ) => Promise<ResultadoSimple>;
  borrar: (divisionId: string) => Promise<ResultadoSimple>;
  reordenar: (divisionId: string, delta: -1 | 1) => Promise<ResultadoSimple>;
  /** Staff por división (#113). Opcional para no pelear el merge con #112. */
  staffPorDivision?: Record<string, IntegranteStaff[]>;
  sociosParaStaff?: PersonaReferencia[];
  documentosStaff?: readonly string[];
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
  const divisiones = porDivision.map((fila) => fila.division);
  const avisoSinDivision = textoAvisoSinDivision(
    sinDivision.length,
    divisiones.length,
  );
  const router = useRouter();
  const [editando, setEditando] = useState<Edicion | null>(null);
  const [aBorrar, setABorrar] = useState<Division | null>(null);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [borrando, startBorrar] = useTransition();
  const [reordenando, setReordenando] = useState<string | null>(null);
  const [, startReordenar] = useTransition();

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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <IconoDeporte clave={icono} className="size-5" />
          </span>
          <p className="max-w-xl text-sm text-muted-foreground">
            Agrupaciones de {nombreDeporte} con nombre propio. Quién entra lo define la
            condición; sin chequeos, entran todos los jugadores del deporte.
          </p>
        </div>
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
      </div>

      {errorLista ? (
        <p className="text-sm text-destructive" role="alert">
          {errorLista}
        </p>
      ) : null}

      {avisoSinDivision ? (
        <div
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="status"
        >
          <p className="font-medium">{avisoSinDivision}</p>
          {sinDivision.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs">
              {sinDivision.map((jugador) => (
                <li key={jugador.socioId}>
                  {jugador.nombre} · {textoSexo(jugador.sexo)} · {jugador.edad} años en{" "}
                  {anioActual}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {divisiones.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Todavía no hay divisiones. Creá la primera, por ejemplo «Los Charitos» o «M18».
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {porDivision.map((fila, indice) => {
            const { division, jugadores } = fila;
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
                        indice === divisiones.length - 1 || reordenando === division.id
                      }
                      onClick={() => mover(division, 1)}
                      className="text-muted-foreground disabled:opacity-30"
                      aria-label={`Bajar ${division.nombre}`}
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditando({
                        id: division.id,
                        nombre: division.nombre,
                        condicion: division.condicion,
                      })
                    }
                    aria-label={`Editar ${division.nombre}`}
                    className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="block font-medium">{division.nombre}</span>
                    <span className="block text-xs text-muted-foreground">
                      {describirCondicion(division.condicion)} ·{" "}
                      {textoCantidadJugadores(jugadores.length)}
                    </span>
                  </button>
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
                {jugadores.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">
                    Ningún jugador del deporte cumple esta condición.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {jugadores.map((jugador) => (
                      <li key={jugador.socioId} className="px-4 py-2.5">
                        <p className="text-sm font-medium">{jugador.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {textoSexo(jugador.sexo)} · {jugador.edad} años en {anioActual}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                {asignarStaff && quitarStaff && editarFichaStaff ? (
                  <div className="px-3 pb-3 sm:px-4">
                    <StaffDeLaDivision
                      nombreDivision={division.nombre}
                      integrantes={staffPorDivision[division.id] ?? []}
                      socios={sociosParaStaff}
                      documentosStaff={documentosStaff}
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
        titulo={`¿Borrar «${aBorrar?.nombre ?? ""}»?`}
        accion="Borrar división"
        accionPendiente="Borrando…"
        pendiente={borrando}
        error={errorBorrar}
        onConfirmar={confirmarBorrado}
      >
        <p>
          Se saca de {nombreDeporte}. También se van sus asignaciones de staff. Esta
          acción no se puede deshacer.
        </p>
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
          De {nombreDeporte}. El nombre es solo descriptivo: quién entra lo define la
          condición.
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
            Sin chequeos, entran todos los jugadores de este deporte.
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
