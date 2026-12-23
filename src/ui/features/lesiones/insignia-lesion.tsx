"use client";

import Link from "next/link";
import { useState } from "react";
import { ETIQUETAS_BADGE_OPERATIVO, type InsigniaLesion } from "@/dominio/insignias-lesion";
import { ETIQUETAS_ESTADO_LESION, ETIQUETAS_ZONA_CUERPO } from "@/dominio/lesiones";
import { fechaCorta } from "@/dominio/personas";
import { rutaPersonas } from "@/dominio/vista-personas";
import { Badge } from "@/ui/nativos/badge";

/**
 * Badge operativo (Reposo / Diferenciado). Informativo. Sin `detalle` (sin
 * `lesiones.ver`) es solo una etiqueta; con detalle abre un resumen y el acceso
 * a la pestaña Lesiones de la ficha.
 */
export function InsigniaDeLesion({
  insignia,
  personaId,
  clubSlug,
  nombre,
}: {
  insignia: InsigniaLesion;
  personaId: string;
  clubSlug: string;
  nombre: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const variante = insignia.estado === "reposo_total" ? "destructive" : "secondary";
  const etiqueta = ETIQUETAS_BADGE_OPERATIVO[insignia.estado];
  if (insignia.detalle === null) {
    return <Badge variant={variante}>{etiqueta}</Badge>;
  }
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-expanded={abierto}
        aria-label={`Lesión de ${nombre}: ${etiqueta}. Ver resumen`}
        onClick={() => setAbierto((v) => !v)}
      >
        <Badge variant={variante}>{etiqueta}</Badge>
      </button>
      {abierto ? (
        <div className="absolute left-0 z-30 mt-1 flex w-64 flex-col gap-2 rounded-lg border border-border bg-card p-3 text-xs shadow-md">
          <p className="font-medium">{nombre} · Lesión activa</p>
          {insignia.detalle.map((d, i) => (
            <div key={i} className="flex flex-col gap-1">
              <span className="font-medium">{ETIQUETAS_ESTADO_LESION[d.estado]}</span>
              <span>
                {ETIQUETAS_ZONA_CUERPO[d.zonaCuerpo]} · {d.descripcion}
              </span>
              <span className="text-muted-foreground">
                Desde {fechaCorta(d.fechaInicio)}
                {d.fechaEstimadaAlta ? ` · Vuelta est. ${fechaCorta(d.fechaEstimadaAlta)}` : ""}
              </span>
            </div>
          ))}
          <Link
            href={rutaPersonas(clubSlug, { personaId, seccion: "Lesiones" })}
            className="text-enlace underline-offset-4 hover:underline"
          >
            Ver en ficha de Persona
          </Link>
        </div>
      ) : null}
    </span>
  );
}
