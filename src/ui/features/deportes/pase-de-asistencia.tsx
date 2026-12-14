"use client";

import type { InsigniaLesion } from "@/dominio/insignias-lesion";
import { InsigniaDeLesion } from "@/ui/features/lesiones/insignia-lesion";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MENSAJE_ASISTENCIA_GUARDADA,
  conteosDe,
  desdeEstadoLegacy,
  marcarTodosPresente,
  textoAvisoSesionSuspendida,
  textoConteos,
  type EstadoAsistencia,
  type FilaDePase,
} from "@/dominio/asistencia";
import { textoHorario } from "@/dominio/esquema-semanal";
import type { ResultadoSimple } from "@/dominio/resultado";
import { textoFechaSesion } from "@/dominio/sesion-entrenamiento";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";

const ESTADOS: { estado: EstadoAsistencia; corto: string; etiqueta: string }[] = [
  { estado: "presente", corto: "P", etiqueta: "Presente" },
  { estado: "ausente", corto: "A", etiqueta: "Ausente" },
  { estado: "justificado", corto: "J", etiqueta: "Justificado" },
];

function etiquetaEstado(estado: EstadoAsistencia | null): string {
  return ESTADOS.find((item) => item.estado === estado)?.etiqueta ?? "Sin cargar";
}

function firmaDe(filas: readonly FilaDePase[]): string {
  return filas.map((fila) => `${fila.personaId}:${fila.estado ?? ""}:${fila.nota}`).join("\n");
}

/**
 * Pase de asistencia de una sesión (#132). Los jugadores son el plantel.
 * Una suspendida no se edita. Un año pasado se ve y no se guarda.
 */
export function PaseDeAsistencia({
  volverHref,
  divisionNombre,
  anio,
  fecha,
  horaInicio,
  horaFin,
  lugarTexto,
  filas,
  soloLectura,
  suspendida,
  motivoSuspension,
  guardar,
  insignias = {},
  clubSlug = "",
}: {
  insignias?: Record<string, InsigniaLesion>;
  clubSlug?: string;
  volverHref: string;
  divisionNombre: string;
  anio: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  lugarTexto: string;
  filas: readonly FilaDePase[];
  soloLectura: boolean;
  suspendida: boolean;
  motivoSuspension: string | null;
  guardar: (
    marcas: readonly { personaId: string; estado: EstadoAsistencia; nota: string }[],
  ) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const firmaServidor = firmaDe(filas);
  const [firmaVista, setFirmaVista] = useState(firmaServidor);
  const [borrador, setBorrador] = useState<FilaDePase[]>(() => filas.map((fila) => ({ ...fila })));
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();

  if (firmaVista !== firmaServidor) {
    setFirmaVista(firmaServidor);
    setBorrador(filas.map((fila) => ({ ...fila })));
  }

  const aviso = suspendida ? textoAvisoSesionSuspendida(motivoSuspension) : null;
  const editable = !soloLectura && !aviso;
  const conteos = textoConteos(conteosDe(borrador));

  function elegir(personaId: string, estado: EstadoAsistencia) {
    setBorrador((actual) =>
      actual.map((fila) => {
        if (fila.personaId !== personaId) return fila;
        if (fila.estado === estado) {
          return {
            ...fila,
            estado: null,
            presencia: null,
            participacion: null,
            justificada: null,
          };
        }
        const campos = desdeEstadoLegacy(estado);
        return { ...fila, estado, ...campos };
      }),
    );
    setMensaje(null);
    setError(null);
  }

  function anotar(personaId: string, nota: string) {
    setBorrador((actual) =>
      actual.map((fila) => (fila.personaId === personaId ? { ...fila, nota } : fila)),
    );
    setMensaje(null);
    setError(null);
  }

  function guardarBorrador() {
    if (!editable || guardando) return;
    const marcas = borrador.flatMap((fila) =>
      fila.estado ? [{ personaId: fila.personaId, estado: fila.estado, nota: fila.nota }] : [],
    );
    startGuardar(async () => {
      const resultado = await guardar(marcas);
      if (!resultado.ok) {
        setError(resultado.error);
        setMensaje(null);
        return;
      }
      setError(null);
      setMensaje(MENSAJE_ASISTENCIA_GUARDADA);
      router.refresh();
    });
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link href={volverHref} className="text-sm text-muted-foreground hover:text-foreground">
        ← Sesiones · {divisionNombre} {anio}
      </Link>
      <div className="rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">
            {textoFechaSesion(fecha)} · {textoHorario(horaInicio, horaFin)} · {lugarTexto}
          </h2>
          <p>{conteos}</p>
          {editable && borrador.length > 0 ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setBorrador((actual) => marcarTodosPresente(actual));
                  setMensaje(null);
                  setError(null);
                }}
              >
                Marcar todos presente
              </Button>
            </div>
          ) : null}
        </div>

        {aviso ? (
          <p className="px-4 py-6 text-sm" role="status">
            {aviso}
          </p>
        ) : borrador.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Todavía no hay jugadores en el plantel.
          </p>
        ) : (
          <ul className="flex flex-col px-4">
            {borrador.map((fila) => (
              <li
                key={fila.personaId}
                className="grid gap-2 border-b border-border py-3 last:border-b-0 sm:grid-cols-[minmax(0,1.1fr)_auto_minmax(0,1fr)] sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{fila.nombre}</p>
                    {insignias[fila.personaId] ? (
                      <InsigniaDeLesion
                        insignia={insignias[fila.personaId]}
                        personaId={fila.personaId}
                        clubSlug={clubSlug}
                        nombre={fila.nombre}
                      />
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {fila.estado === null ? (
                      <span className="text-xs text-muted-foreground">Sin cargar</span>
                    ) : null}
                    {fila.enConflicto ? <Badge variant="outline">En conflicto</Badge> : null}
                  </div>
                </div>
                {editable ? (
                  <div
                    role="group"
                    aria-label={`Asistencia de ${fila.nombre}`}
                    className="grid grid-cols-3 gap-2 sm:w-44"
                  >
                    {ESTADOS.map((item) => {
                      const activo = fila.estado === item.estado;
                      return (
                        <button
                          key={item.estado}
                          type="button"
                          aria-pressed={activo}
                          aria-label={`${item.etiqueta}, ${fila.nombre}`}
                          onClick={() => elegir(fila.personaId, item.estado)}
                          className={
                            activo
                              ? "h-11 rounded-md bg-foreground text-sm font-medium text-background"
                              : "h-11 rounded-md border border-border text-sm"
                          }
                        >
                          {item.corto}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm">{etiquetaEstado(fila.estado)}</p>
                )}
                {editable ? (
                  <Input
                    aria-label={`Nota de ${fila.nombre}`}
                    value={fila.nota}
                    maxLength={200}
                    placeholder="Nota opcional"
                    onChange={(evento) => anotar(fila.personaId, evento.target.value)}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">{fila.nota}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        {editable ? (
          <div className="flex flex-col items-end gap-2 border-t border-border px-4 py-3">
            {mensaje ? (
              <p className="w-full text-sm" role="status">
                {mensaje}
              </p>
            ) : null}
            {error ? (
              <p className="w-full text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="button" disabled={guardando} onClick={guardarBorrador}>
              {guardando ? "Guardando…" : "Guardar asistencia"}
            </Button>
          </div>
        ) : null}
      </div>
      {editable && borrador.length > 0 ? (
        <p className="text-xs text-muted-foreground">P Presente · A Ausente · J Justificado</p>
      ) : null}
    </section>
  );
}
