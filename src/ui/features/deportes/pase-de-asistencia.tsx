"use client";

import type { InsigniaLesion } from "@/dominio/insignias-lesion";
import { InsigniaDeLesion } from "@/ui/features/lesiones/insignia-lesion";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ETIQUETAS_PARTICIPACION,
  MENSAJE_ASISTENCIA_GUARDADA,
  PARTICIPACIONES,
  aplicarPresencia,
  cambiarJustificada,
  cambiarParticipacion,
  conteosDe,
  marcarTodosPresente,
  textoAvisoSesionSuspendida,
  textoConteos,
  type FilaDePase,
  type MarcaParaGuardar,
  type Participacion,
  type Presencia,
} from "@/dominio/asistencia";
import { textoHorario } from "@/dominio/esquema-semanal";
import type { ResultadoSimple } from "@/dominio/resultado";
import { textoFechaSesion } from "@/dominio/sesion-entrenamiento";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

const BOTON_BASE = "h-10 rounded-md px-3 text-sm";
const BOTON_ACTIVO = `${BOTON_BASE} bg-foreground font-medium text-background`;
const BOTON_PRESENTE = `${BOTON_BASE} bg-primary font-medium text-primary-foreground`;
const BOTON_INACTIVO = `${BOTON_BASE} border border-border`;

function firmaDe(filas: readonly FilaDePase[]): string {
  return filas
    .map(
      (fila) =>
        `${fila.personaId}:${fila.presencia ?? ""}:${fila.participacion ?? ""}:${fila.justificada ?? ""}:${fila.nota}`,
    )
    .join("\n");
}

function etiquetaPresencia(fila: FilaDePase): string {
  if (fila.presencia === "presente") {
    return `Presente · ${ETIQUETAS_PARTICIPACION[fila.participacion ?? "normal"]}`;
  }
  if (fila.presencia === "ausente") {
    return fila.justificada ? "Ausente · Justificado" : "Ausente · Sin justificar";
  }
  return "Sin cargar";
}

function Chip({
  activo,
  acento = false,
  label,
  onClick,
  ariaLabel,
}: {
  activo: boolean;
  acento?: boolean;
  label: string;
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      aria-label={ariaLabel}
      onClick={onClick}
      className={
        activo ? (acento ? BOTON_PRESENTE : BOTON_ACTIVO) : BOTON_INACTIVO
      }
    >
      {label}
    </button>
  );
}

/**
 * Pase de asistencia de una sesión (#151 / #132). Presente / Ausente con
 * participación o justificación. Badge de lesión a la fecha de la sesión.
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
  guardar: (marcas: readonly MarcaParaGuardar[]) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const firmaServidor = firmaDe(filas);
  const [firmaVista, setFirmaVista] = useState(firmaServidor);
  const [borrador, setBorrador] = useState<FilaDePase[]>(() => filas.map((fila) => ({ ...fila })));
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();

  const { hayCambios, marcarGuardado } = useCambios(borrador, { activo: !soloLectura && !suspendida });

  if (firmaVista !== firmaServidor) {
    setFirmaVista(firmaServidor);
    marcarGuardado(filas);
    setBorrador(filas.map((fila) => ({ ...fila })));
  }

  const aviso = suspendida ? textoAvisoSesionSuspendida(motivoSuspension) : null;
  const editable = !soloLectura && !aviso;
  const conteos = textoConteos(conteosDe(borrador));

  function lesionDe(personaId: string) {
    return insignias[personaId]?.estado ?? null;
  }

  function elegirPresencia(personaId: string, presencia: Presencia) {
    setBorrador((actual) =>
      actual.map((fila) =>
        fila.personaId === personaId
          ? aplicarPresencia(fila, presencia, lesionDe(personaId))
          : fila,
      ),
    );
    setMensaje(null);
    setError(null);
  }

  function elegirParticipacion(personaId: string, participacion: Participacion) {
    setBorrador((actual) =>
      actual.map((fila) =>
        fila.personaId === personaId ? cambiarParticipacion(fila, participacion) : fila,
      ),
    );
    setMensaje(null);
    setError(null);
  }

  function elegirJustificada(personaId: string, justificada: boolean) {
    setBorrador((actual) =>
      actual.map((fila) =>
        fila.personaId === personaId ? cambiarJustificada(fila, justificada) : fila,
      ),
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
      fila.presencia
        ? [
            {
              personaId: fila.personaId,
              presencia: fila.presencia,
              participacion: fila.participacion,
              justificada: fila.justificada,
              nota: fila.nota,
            },
          ]
        : [],
    );
    startGuardar(async () => {
      const resultado = await guardar(marcas);
      if (!resultado.ok) {
        setError(resultado.error);
        setMensaje(null);
        return;
      }
      marcarGuardado();
      setError(null);
      setMensaje(MENSAJE_ASISTENCIA_GUARDADA);
      router.refresh();
    });
  }

  return (
    <SeccionDePanel>
      <Link href={volverHref} className="text-sm text-muted-foreground hover:text-foreground">
        ← Sesiones · {divisionNombre} {anio}
      </Link>
      <div className="rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-3">
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Pase de asistencia
          </p>
          <h2 className="font-display text-3xl uppercase tracking-tight md:text-4xl">
            {divisionNombre} {anio} · {textoFechaSesion(fecha)}
          </h2>
          <p className="text-sm text-muted-foreground">
            {textoHorario(horaInicio, horaFin)}
            {lugarTexto ? ` · ${lugarTexto}` : ""}
          </p>
          <p className="text-sm">{conteos}</p>
          {editable && borrador.length > 0 ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const lesiones: Record<string, ReturnType<typeof lesionDe>> = {};
                  for (const fila of borrador) lesiones[fila.personaId] = lesionDe(fila.personaId);
                  setBorrador((actual) => marcarTodosPresente(actual, lesiones));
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
            {borrador.map((fila) => {
              const insignia = insignias[fila.personaId];
              return (
                <li
                  key={fila.personaId}
                  className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{fila.nombre}</p>
                    {insignia ? (
                      <InsigniaDeLesion
                        insignia={insignia}
                        personaId={fila.personaId}
                        clubSlug={clubSlug}
                        nombre={fila.nombre}
                      />
                    ) : null}
                    {fila.enConflicto ? <Badge variant="outline">En conflicto</Badge> : null}
                    {fila.presencia === null ? (
                      <span className="text-xs text-muted-foreground">Sin cargar</span>
                    ) : null}
                  </div>

                  {editable ? (
                    <>
                      <div
                        role="group"
                        aria-label={`Presencia de ${fila.nombre}`}
                        className="flex flex-wrap gap-2"
                      >
                        <Chip
                          activo={fila.presencia === "presente"}
                          acento
                          label="Presente"
                          ariaLabel={`Presente, ${fila.nombre}`}
                          onClick={() => elegirPresencia(fila.personaId, "presente")}
                        />
                        <Chip
                          activo={fila.presencia === "ausente"}
                          label="Ausente"
                          ariaLabel={`Ausente, ${fila.nombre}`}
                          onClick={() => elegirPresencia(fila.personaId, "ausente")}
                        />
                      </div>
                      {fila.presencia === "presente" ? (
                        <div
                          role="group"
                          aria-label={`Participación de ${fila.nombre}`}
                          className="flex flex-wrap gap-2"
                        >
                          {PARTICIPACIONES.map((participacion) => (
                            <Chip
                              key={participacion}
                              activo={fila.participacion === participacion}
                              label={ETIQUETAS_PARTICIPACION[participacion]}
                              ariaLabel={`${ETIQUETAS_PARTICIPACION[participacion]}, ${fila.nombre}`}
                              onClick={() => elegirParticipacion(fila.personaId, participacion)}
                            />
                          ))}
                        </div>
                      ) : null}
                      {fila.presencia === "ausente" ? (
                        <div
                          role="group"
                          aria-label={`Justificación de ${fila.nombre}`}
                          className="flex flex-wrap gap-2"
                        >
                          <Chip
                            activo={fila.justificada === true}
                            label="Justificado"
                            ariaLabel={`Justificado, ${fila.nombre}`}
                            onClick={() => elegirJustificada(fila.personaId, true)}
                          />
                          <Chip
                            activo={fila.justificada === false}
                            label="Sin justificar"
                            ariaLabel={`Sin justificar, ${fila.nombre}`}
                            onClick={() => elegirJustificada(fila.personaId, false)}
                          />
                        </div>
                      ) : null}
                      {fila.presencia !== null ? (
                        <Input
                          aria-label={`Nota de ${fila.nombre}`}
                          value={fila.nota}
                          maxLength={200}
                          placeholder="Nota opcional"
                          onChange={(evento) => anotar(fila.personaId, evento.target.value)}
                        />
                      ) : null}
                    </>
                  ) : (
                    <div className="flex flex-col gap-1 text-sm">
                      <p>{etiquetaPresencia(fila)}</p>
                      {fila.nota ? (
                        <p className="text-muted-foreground">Nota: {fila.nota}</p>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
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
            <Button type="button" disabled={guardando || !hayCambios} onClick={guardarBorrador}>
              {guardando ? "Guardando…" : "Guardar asistencia"}
            </Button>
          </div>
        ) : null}
      </div>
    </SeccionDePanel>
  );
}
