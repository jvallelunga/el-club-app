"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ETIQUETAS_ESTADO_LESION, ETIQUETAS_ZONA_CUERPO, type EstadoOperativo } from "@/dominio/lesiones";
import {
  filtrarLesionados,
  opcionesDeFiltroLesionados,
  type LesionadoActivo,
} from "@/dominio/lesionados";
import { fechaCorta } from "@/dominio/personas";
import type { ResultadoSimple } from "@/dominio/resultado";
import { Button } from "@/ui/nativos/button";
import { BadgeEstadoLesion } from "./badge-estado-lesion";
import {
  ETIQUETA_MODO_EVOLUCION,
  FormularioEvolucion,
  type ModoEvolucion,
} from "./formularios-lesion";

export type LesionadoEnLista = LesionadoActivo & { puedeGestionar: boolean };

const SELECT = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

export function LesionadosActivos({
  lesionados,
  clubSlug,
  evolucionar,
}: {
  lesionados: LesionadoEnLista[];
  clubSlug: string;
  evolucionar: (personaId: string, lesionId: string, formData: FormData) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [deporteId, setDeporteId] = useState("");
  const [divisionAnioId, setDivisionAnioId] = useState("");
  const [estado, setEstado] = useState<EstadoOperativo | "">("");
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [accion, setAccion] = useState<{ personaId: string; lesionId?: string; modo?: ModoEvolucion } | null>(null);

  const opciones = useMemo(() => opcionesDeFiltroLesionados(lesionados), [lesionados]);
  const divisiones = opciones.divisionesAnio.filter((d) => !deporteId || d.deporteId === deporteId);
  const visibles = useMemo(
    () =>
      filtrarLesionados(lesionados, {
        deporteId: deporteId || null,
        divisionAnioId: divisionAnioId || null,
        estado: estado || null,
      }) as LesionadoEnLista[],
    [lesionados, deporteId, divisionAnioId, estado],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="sm:hidden">
        <Button type="button" variant="outline" size="sm" onClick={() => setFiltrosAbiertos((v) => !v)}>
          Filtrar
        </Button>
      </div>
      <div className={`${filtrosAbiertos ? "flex" : "hidden"} flex-wrap items-end gap-3 sm:flex`}>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Deporte
          <select
            className={SELECT}
            value={deporteId}
            onChange={(e) => {
              setDeporteId(e.target.value);
              setDivisionAnioId("");
            }}
          >
            <option value="">Todos</option>
            {opciones.deportes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          División-año
          <select className={SELECT} value={divisionAnioId} onChange={(e) => setDivisionAnioId(e.target.value)}>
            <option value="">Todas</option>
            {divisiones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.divisionNombre} {d.anio}
                {opciones.deportes.length > 1 ? ` · ${d.deporteNombre}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Estado
          <select className={SELECT} value={estado} onChange={(e) => setEstado(e.target.value as EstadoOperativo | "")}>
            <option value="">Todos</option>
            <option value="reposo_total">{ETIQUETAS_ESTADO_LESION.reposo_total}</option>
            <option value="diferenciado">{ETIQUETAS_ESTADO_LESION.diferenciado}</option>
          </select>
        </label>
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {lesionados.length === 0 ? "No hay jugadores con lesiones activas." : "Ningún lesionado coincide con los filtros."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visibles.map((l) => {
            const principal = [...l.lesiones].sort((a, b) =>
              a.estado === b.estado ? b.fechaInicio.localeCompare(a.fechaInicio) : a.estado === "reposo_total" ? -1 : 1,
            )[0];
            const abierto = accion?.personaId === l.personaId;
            return (
              <li key={l.personaId} className="rounded-xl border border-border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/c/${clubSlug}/lesiones/${l.personaId}`}
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 hover:underline"
                  >
                    <span className="text-sm font-medium">
                      {l.apellido}, {l.nombre}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {l.divisionesAnio.map((d) => `${d.divisionNombre} ${d.anio}`).join(", ") || "Sin plantel"}
                    </span>
                    <BadgeEstadoLesion estado={l.estado} />
                    <span className="text-xs text-muted-foreground">
                      {ETIQUETAS_ZONA_CUERPO[principal.zonaCuerpo]} · {fechaCorta(principal.fechaInicio)}
                      {l.lesiones.length > 1 ? ` · ${l.lesiones.length} lesiones` : ""}
                    </span>
                  </Link>
                  {l.puedeGestionar ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Acciones de ${l.apellido}, ${l.nombre}`}
                      onClick={() => setAccion(abierto ? null : { personaId: l.personaId })}
                    >
                      ⋯
                    </Button>
                  ) : null}
                </div>
                {l.puedeGestionar && abierto ? (
                  <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                    {l.lesiones.map((les) => (
                      <div key={les.lesionId} className="flex flex-col gap-2">
                        <p className="text-xs text-muted-foreground">
                          {ETIQUETAS_ZONA_CUERPO[les.zonaCuerpo]} · {les.descripcion} (
                          {ETIQUETAS_ESTADO_LESION[les.estado]})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(["nota", "estado", "alta"] as const).map((modo) => (
                            <Button
                              key={modo}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setAccion({ personaId: l.personaId, lesionId: les.lesionId, modo })}
                            >
                              {ETIQUETA_MODO_EVOLUCION[modo]}
                            </Button>
                          ))}
                        </div>
                        {accion?.lesionId === les.lesionId && accion.modo ? (
                          <FormularioEvolucion
                            key={accion.modo}
                            modo={accion.modo}
                            estadoActual={les.estado}
                            onCancelar={() => setAccion({ personaId: l.personaId })}
                            onGuardar={async (fd) => {
                              const r = await evolucionar(l.personaId, les.lesionId, fd);
                              if (r.ok) {
                                setAccion(null);
                                router.refresh();
                              }
                              return r;
                            }}
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
