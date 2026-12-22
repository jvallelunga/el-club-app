"use client";

import { useState, useTransition } from "react";
import {
  ESTADOS_INICIALES_LESION,
  ETIQUETAS_ESTADO_LESION,
  ETIQUETAS_ZONA_CUERPO,
  LATERALIDADES,
  ORIGENES_LESION,
  SEVERIDADES,
  ZONAS_CUERPO,
  type EstadoLesion,
} from "@/dominio/lesiones";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

const ETIQUETAS_LATERALIDAD: Record<(typeof LATERALIDADES)[number], string> = {
  izquierda: "Izquierda",
  derecha: "Derecha",
  bilateral: "Bilateral",
  no_aplica: "No aplica",
};
const ETIQUETAS_ORIGEN: Record<(typeof ORIGENES_LESION)[number], string> = {
  entrenamiento: "Entrenamiento",
  partido: "Partido",
  fuera_del_club: "Fuera del club",
};
const ETIQUETAS_SEVERIDAD: Record<(typeof SEVERIDADES)[number], string> = {
  leve: "Leve",
  moderada: "Moderada",
  grave: "Grave",
};

const SELECT =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

export function FormularioNuevaLesion({
  nombrePersona,
  onGuardar,
  onCancelar,
}: {
  nombrePersona?: string;
  onGuardar: (formData: FormData) => Promise<ResultadoConId>;
  onCancelar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  return (
    <form
      className="grid gap-4 rounded-xl border border-dashed border-border bg-muted/30 p-4 sm:grid-cols-2"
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
      <p className="text-sm font-medium sm:col-span-2">
        Nueva lesión{nombrePersona ? ` · ${nombrePersona}` : ""}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-fechaInicio">Fecha de inicio</Label>
        <Input id="les-fechaInicio" name="fechaInicio" type="date" required defaultValue={hoyIso()} />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Estado</legend>
        <div className="flex gap-4 pt-1.5">
          {ESTADOS_INICIALES_LESION.map((estado, i) => (
            <label key={estado} className="flex items-center gap-2 text-sm">
              <input type="radio" name="estado" value={estado} required defaultChecked={i === 0} />
              {ETIQUETAS_ESTADO_LESION[estado]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-zonaCuerpo">Zona del cuerpo</Label>
        <select id="les-zonaCuerpo" name="zonaCuerpo" required defaultValue="" className={SELECT}>
          <option value="" disabled>
            Elegí…
          </option>
          {ZONAS_CUERPO.map((z) => (
            <option key={z} value={z}>
              {ETIQUETAS_ZONA_CUERPO[z]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-descripcion">Descripción</Label>
        <Input id="les-descripcion" name="descripcion" required maxLength={200} placeholder="Ej.: Esguince" />
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground sm:col-span-2">
        Opcionales
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-lateralidad">Lateralidad</Label>
        <select id="les-lateralidad" name="lateralidad" defaultValue="" className={SELECT}>
          <option value="">—</option>
          {LATERALIDADES.map((v) => (
            <option key={v} value={v}>
              {ETIQUETAS_LATERALIDAD[v]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-origen">Origen</Label>
        <select id="les-origen" name="origen" defaultValue="" className={SELECT}>
          <option value="">—</option>
          {ORIGENES_LESION.map((v) => (
            <option key={v} value={v}>
              {ETIQUETAS_ORIGEN[v]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-severidad">Severidad</Label>
        <select id="les-severidad" name="severidad" defaultValue="" className={SELECT}>
          <option value="">—</option>
          {SEVERIDADES.map((v) => (
            <option key={v} value={v}>
              {ETIQUETAS_SEVERIDAD[v]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="les-fechaEstimadaAlta">Vuelta estimada</Label>
        <Input id="les-fechaEstimadaAlta" name="fechaEstimadaAlta" type="date" />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="les-notas">Notas</Label>
        <textarea
          id="les-notas"
          name="notas"
          maxLength={1000}
          rows={3}
          className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
        />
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

export type ModoEvolucion = "nota" | "estado" | "alta";

export const ETIQUETA_MODO_EVOLUCION: Record<ModoEvolucion, string> = {
  nota: "+ Evolución/nota",
  estado: "Cambiar estado",
  alta: "Dar el alta",
};

/** Evolución o nota, cambio de estado, o alta con fecha real (por defecto hoy) y confirmación. */
export function FormularioEvolucion({
  modo,
  estadoActual,
  onGuardar,
  onCancelar,
}: {
  modo: ModoEvolucion;
  estadoActual: EstadoLesion;
  onGuardar: (formData: FormData) => Promise<ResultadoSimple>;
  onCancelar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const otros = ESTADOS_INICIALES_LESION.filter((e) => e !== estadoActual);

  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (modo === "alta" && !confirmando) {
          setConfirmando(true);
          return;
        }
        const fd = new FormData(e.currentTarget);
        if (modo === "alta") fd.set("estadoNuevo", "alta");
        startTransition(async () => {
          setError(null);
          const r = await onGuardar(fd);
          if (!r.ok) {
            setConfirmando(false);
            setError(r.error);
          }
        });
      }}
    >
      <p className="text-sm font-medium">{ETIQUETA_MODO_EVOLUCION[modo].replace("+ ", "")}</p>
      {modo === "estado" ? (
        <select name="estadoNuevo" required defaultValue={otros[0]} className={SELECT} aria-label="Nuevo estado">
          {otros.map((e) => (
            <option key={e} value={e}>
              {ETIQUETAS_ESTADO_LESION[e]}
            </option>
          ))}
        </select>
      ) : null}
      {modo === "alta" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ev-fechaAltaReal">Fecha real de alta</Label>
          <Input id="ev-fechaAltaReal" name="fechaAltaReal" type="date" required defaultValue={hoyIso()} />
        </div>
      ) : null}
      <textarea
        name="nota"
        rows={2}
        maxLength={1000}
        required={modo === "nota"}
        placeholder={modo === "nota" ? "Nota de evolución" : "Nota (opcional)"}
        aria-label="Nota"
        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
      />
      {confirmando ? (
        <p className="text-xs text-muted-foreground">
          ¿Confirmás el alta? La lesión pasa al historial de cerradas y no se puede reabrir.
        </p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={pendiente}>
          {pendiente ? "Guardando…" : modo === "alta" ? (confirmando ? "Confirmar alta" : "Dar el alta") : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
