"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  LARGO_MAXIMO_NOMBRE_POSICION,
  type PosicionDeJuego,
} from "@/dominio/posiciones-de-juego";
import type { ResultadoSimple } from "@/dominio/resultado";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import { VacioDeLista } from "@/ui/compartidos/lista";
import { ListaOrdenable } from "@/ui/compartidos/lista-ordenable";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/nativos/dialog";
import { DropdownMenuItem } from "@/ui/nativos/dropdown-menu";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

type Abierto =
  | { tipo: "alta" }
  | { tipo: "renombrar" | "eliminar"; posicion: PosicionDeJuego };

export function ListaPosicionesDeJuego({
  deporteId,
  nombreDeporte,
  posiciones,
  crear,
  renombrar,
  reordenar,
  borrar,
}: {
  deporteId: string;
  nombreDeporte: string;
  /** Solo las del catálogo de hoy, sin las eliminadas. */
  posiciones: PosicionDeJuego[];
  crear: (deporteId: string, nombre: string) => Promise<ResultadoSimple>;
  renombrar: (posicionId: string, nombre: string) => Promise<ResultadoSimple>;
  reordenar: (posicionId: string, hacia: number) => Promise<ResultadoSimple>;
  borrar: (posicionId: string) => Promise<ResultadoSimple>;
}) {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const accionNueva = useMemo(
    () => (
      <Button type="button" onClick={() => setAbierto({ tipo: "alta" })}>
        <Plus className="size-4" />
        Nueva posición
      </Button>
    ),
    [],
  );
  const accionEnBarra = useAccionDeLista(accionNueva);
  const cerrar = () => setAbierto(null);

  return (
    <SeccionDePanel
      descripcion={`Las posiciones de juego de ${nombreDeporte} para todos los clubes, en el orden en que se muestran.`}
      accion={accionEnBarra ? null : accionNueva}
    >
      {posiciones.length === 0 ? (
        <VacioDeLista>{nombreDeporte} todavía no tiene posiciones de juego.</VacioDeLista>
      ) : (
        <ListaOrdenable
          etiqueta={`Posiciones de juego de ${nombreDeporte}`}
          items={posiciones}
          mover={reordenar}
          opciones={(posicion) => (
            <>
              <DropdownMenuItem onSelect={() => setAbierto({ tipo: "renombrar", posicion })}>
                <Pencil />
                Renombrar
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setAbierto({ tipo: "eliminar", posicion })}
              >
                <Trash2 />
                Eliminar
              </DropdownMenuItem>
            </>
          )}
        />
      )}
      {abierto?.tipo === "alta" ? (
        <DialogoAlta
          nombreDeporte={nombreDeporte}
          crear={(nombre) => crear(deporteId, nombre)}
          onCerrar={cerrar}
        />
      ) : null}
      {abierto?.tipo === "renombrar" ? (
        <DialogoRenombrar
          posicion={abierto.posicion}
          renombrar={(nombre) => renombrar(abierto.posicion.id, nombre)}
          onCerrar={cerrar}
        />
      ) : null}
      {abierto?.tipo === "eliminar" ? (
        <DialogoEliminar
          posicion={abierto.posicion}
          nombreDeporte={nombreDeporte}
          borrar={() => borrar(abierto.posicion.id)}
          onCerrar={cerrar}
        />
      ) : null}
    </SeccionDePanel>
  );
}

/** Corre la acción, muestra el error sin cerrar y refresca la lista si salió bien. */
function useGuardado(alGuardar: () => void) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  function correr(accion: () => Promise<ResultadoSimple>) {
    setError(null);
    iniciar(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      alGuardar();
      router.refresh();
    });
  }
  return { error, pendiente, correr };
}

function DialogoAlta({
  nombreDeporte,
  crear,
  onCerrar,
}: {
  nombreDeporte: string;
  crear: (nombre: string) => Promise<ResultadoSimple>;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const { error, pendiente, correr } = useGuardado(onCerrar);
  return (
    <DialogoConNombre
      titulo="Nueva posición"
      descripcion={`Se suma al final de la lista de ${nombreDeporte}.`}
      nombre={nombre}
      onNombre={setNombre}
      accion="Crear posición"
      puedeGuardar={nombre.trim() !== ""}
      pendiente={pendiente}
      error={error}
      onGuardar={() => correr(() => crear(nombre))}
      onCerrar={onCerrar}
    />
  );
}

function DialogoRenombrar({
  posicion,
  renombrar,
  onCerrar,
}: {
  posicion: PosicionDeJuego;
  renombrar: (nombre: string) => Promise<ResultadoSimple>;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState(posicion.nombre);
  const { hayCambios } = useCambios(nombre.trim());
  const confirmarSalida = useConfirmarSalida();
  const { error, pendiente, correr } = useGuardado(onCerrar);
  return (
    <DialogoConNombre
      titulo="Renombrar posición"
      descripcion="El nombre cambia en todos los clubes y en las personas que la tienen."
      nombre={nombre}
      onNombre={setNombre}
      accion="Guardar cambios"
      puedeGuardar={hayCambios && nombre.trim() !== ""}
      pendiente={pendiente}
      error={error}
      onGuardar={() => correr(() => renombrar(nombre))}
      onCerrar={() => confirmarSalida(onCerrar)}
    />
  );
}

function DialogoConNombre({
  titulo,
  descripcion,
  nombre,
  onNombre,
  accion,
  puedeGuardar,
  pendiente,
  error,
  onGuardar,
  onCerrar,
}: {
  titulo: string;
  descripcion: string;
  nombre: string;
  onNombre: (nombre: string) => void;
  accion: string;
  puedeGuardar: boolean;
  pendiente: boolean;
  error: string | null;
  onGuardar: () => void;
  onCerrar: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto && !pendiente) onCerrar();
      }}
    >
      <DialogContent showCloseButton={!pendiente}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descripcion}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (puedeGuardar && !pendiente) onGuardar();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nombre-posicion">Nombre</Label>
            <Input
              id="nombre-posicion"
              className={CLASE_CAMPO}
              value={nombre}
              onChange={(evento) => onNombre(evento.target.value)}
              placeholder="Por ejemplo, Wing"
              maxLength={LARGO_MAXIMO_NOMBRE_POSICION}
              autoComplete="off"
              aria-invalid={error !== null}
              aria-describedby={error ? "error-posicion" : undefined}
            />
            {error ? (
              <p id="error-posicion" className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!puedeGuardar || pendiente}>
              {pendiente ? "Guardando…" : accion}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogoEliminar({
  posicion,
  nombreDeporte,
  borrar,
  onCerrar,
}: {
  posicion: PosicionDeJuego;
  nombreDeporte: string;
  borrar: () => Promise<ResultadoSimple>;
  onCerrar: () => void;
}) {
  const { error, pendiente, correr } = useGuardado(onCerrar);
  return (
    <DialogoConfirmar
      abierto
      onCerrar={onCerrar}
      titulo={`¿Eliminar «${posicion.nombre}»?`}
      accion="Eliminar"
      accionPendiente="Eliminando…"
      pendiente={pendiente}
      error={error}
      onConfirmar={() => correr(borrar)}
    >
      <p>
        Se quita de las posiciones de {nombreDeporte}. Quien ya la tiene asignada la conserva, con
        su historial.
      </p>
    </DialogoConfirmar>
  );
}
