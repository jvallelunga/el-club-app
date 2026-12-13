"use client";

import { useState } from "react";
import { ETIQUETAS_ESTADO_LESION, ETIQUETAS_ZONA_CUERPO } from "@/dominio/lesiones";
import {
  duracionEnDias,
  fechaHoraCorta,
  separarLesionesDeLaFicha,
  textoDuracion,
} from "@/dominio/lesionados";
import { fechaCorta } from "@/dominio/personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { LesionConEvolucion } from "@/datos/lesiones";
import { Button } from "@/ui/nativos/button";
import { BadgeEstadoLesion } from "./badge-estado-lesion";
import {
  ETIQUETA_MODO_EVOLUCION,
  FormularioEvolucion,
  FormularioNuevaLesion,
  type ModoEvolucion,
} from "./formularios-lesion";

export type AccionesLesiones = {
  cargar: (formData: FormData) => Promise<ResultadoConId>;
  evolucionar: (lesionId: string, formData: FormData) => Promise<ResultadoSimple>;
};

/**
 * Sección «Lesiones» de la ficha de la Persona. Quien la muestra ya verificó
 * `lesiones.ver`; las acciones de escritura solo aparecen con `puedeGestionar`
 * (y el backend las rechaza igual sin `lesiones.gestionar`).
 */
export function SeccionLesiones({
  lesiones,
  puedeGestionar,
  nombrePersona,
  acciones,
  onCambio,
}: {
  lesiones: LesionConEvolucion[];
  puedeGestionar: boolean;
  nombrePersona?: string;
  acciones: AccionesLesiones;
  onCambio: () => void;
}) {
  const [nueva, setNueva] = useState(false);
  const [abierta, setAbierta] = useState<{ id: string; modo: ModoEvolucion } | null>(null);
  const [evolucionVisible, setEvolucionVisible] = useState<Set<string>>(new Set());
  const { activas, cerradas } = separarLesionesDeLaFicha(lesiones);

  function alternarEvolucion(id: string) {
    setEvolucionVisible((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });
  }

  return (
    <section className="flex flex-col gap-4" aria-label="Lesiones">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Lesiones activas ({activas.length})
        </h3>
        {puedeGestionar ? (
          <Button type="button" size="sm" onClick={() => setNueva((v) => !v)}>
            {nueva ? "Cerrar" : "+ Nueva lesión"}
          </Button>
        ) : null}
      </div>

      {puedeGestionar && nueva ? (
        <FormularioNuevaLesion
          nombrePersona={nombrePersona}
          onCancelar={() => setNueva(false)}
          onGuardar={async (fd) => {
            const r = await acciones.cargar(fd);
            if (r.ok) {
              setNueva(false);
              onCambio();
            }
            return r;
          }}
        />
      ) : null}

      {lesiones.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin lesiones registradas.</p>
      ) : null}

      {activas.map((l) => (
        <article key={l.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <BadgeEstadoLesion estado={l.estado} />
            <span className="text-sm font-medium">
              {ETIQUETAS_ZONA_CUERPO[l.zonaCuerpo]} · {l.descripcion}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Inicio {fechaCorta(l.fechaInicio)} · Vuelta estimada{" "}
            {l.fechaEstimadaAlta ? fechaCorta(l.fechaEstimadaAlta) : "—"}
          </p>
          {puedeGestionar ? (
            <div className="flex flex-wrap gap-2">
              {(["nota", "estado", "alta"] as const).map((modo) => (
                <Button
                  key={modo}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAbierta(abierta?.id === l.id && abierta.modo === modo ? null : { id: l.id, modo })}
                >
                  {ETIQUETA_MODO_EVOLUCION[modo]}
                </Button>
              ))}
            </div>
          ) : null}
          {puedeGestionar && abierta?.id === l.id ? (
            <FormularioEvolucion
              key={abierta.modo}
              modo={abierta.modo}
              estadoActual={l.estado}
              onCancelar={() => setAbierta(null)}
              onGuardar={async (fd) => {
                const r = await acciones.evolucionar(l.id, fd);
                if (r.ok) {
                  setAbierta(null);
                  onCambio();
                }
                return r;
              }}
            />
          ) : null}
          <button
            type="button"
            className="w-fit text-xs text-muted-foreground hover:underline"
            aria-expanded={evolucionVisible.has(l.id)}
            onClick={() => alternarEvolucion(l.id)}
          >
            {evolucionVisible.has(l.id) ? "▾" : "▸"} Evolución ({l.evolucion.length})
          </button>
          {evolucionVisible.has(l.id) ? <TimelineEvolucion lesion={l} /> : null}
        </article>
      ))}

      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Historial de lesiones cerradas
      </h3>
      {cerradas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay lesiones cerradas.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {cerradas.map((l) => (
            <li key={l.id} className="flex flex-col gap-1 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span>
                  {ETIQUETAS_ZONA_CUERPO[l.zonaCuerpo]} · {l.descripcion}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {fechaCorta(l.fechaInicio)} → {l.fechaAltaReal ? fechaCorta(l.fechaAltaReal) : "—"}
                  {l.fechaAltaReal ? ` · ${textoDuracion(duracionEnDias(l.fechaInicio, l.fechaAltaReal))}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="w-fit text-xs text-muted-foreground hover:underline"
                aria-expanded={evolucionVisible.has(l.id)}
                onClick={() => alternarEvolucion(l.id)}
              >
                {evolucionVisible.has(l.id) ? "▾" : "▸"} Evolución ({l.evolucion.length})
              </button>
              {evolucionVisible.has(l.id) ? <TimelineEvolucion lesion={l} /> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TimelineEvolucion({ lesion }: { lesion: LesionConEvolucion }) {
  return (
    <ol className="relative ml-2 border-l border-border pl-4">
      {lesion.evolucion.map((e, i) => (
        <li key={`${e.fechaHora}-${i}`} className="relative mb-2 text-xs last:mb-0">
          <span className="absolute -left-[1.35rem] top-1 size-2 rounded-full bg-foreground" />
          <span className="tabular-nums text-muted-foreground">{fechaHoraCorta(e.fechaHora)}</span>{" "}
          <span className="font-medium">{e.autorNombre ?? "—"}</span>{" "}
          {e.estadoNuevo
            ? e.estadoAnterior
              ? `cambió a ${ETIQUETAS_ESTADO_LESION[e.estadoNuevo]}`
              : `creó · ${ETIQUETAS_ESTADO_LESION[e.estadoNuevo]}`
            : null}
          {e.nota ? <span>{e.estadoNuevo ? " · " : ""}nota: {e.nota}</span> : null}
        </li>
      ))}
    </ol>
  );
}
