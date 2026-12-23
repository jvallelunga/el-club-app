"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ETIQUETAS_ESTADO_LESION, ETIQUETAS_ZONA_CUERPO, type EstadoOperativo } from "@/dominio/lesiones";
import { coincideBusqueda } from "@/dominio/busqueda";
import { BarraDeLista, FiltroDeLista, VacioDeLista } from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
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
  const [busqueda, setBusqueda] = useState("");
  const [accion, setAccion] = useState<{ personaId: string; lesionId?: string; modo?: ModoEvolucion } | null>(null);

  const opciones = useMemo(() => opcionesDeFiltroLesionados(lesionados), [lesionados]);
  const divisiones = opciones.divisionesAnio.filter((d) => !deporteId || d.deporteId === deporteId);
  const visibles = useMemo(
    () =>
      (
        filtrarLesionados(lesionados, {
          deporteId: deporteId || null,
          divisionAnioId: divisionAnioId || null,
          estado: estado || null,
        }) as LesionadoEnLista[]
      ).filter((l) => coincideBusqueda(busqueda, [l.apellido, l.nombre])),
    [lesionados, busqueda, deporteId, divisionAnioId, estado],
  );

  return (
    <SeccionDePanel>
      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre o apellido">
        <FiltroDeLista
          etiqueta="Deporte"
          valor={deporteId}
          onCambiar={(valor) => {
            setDeporteId(valor);
            setDivisionAnioId("");
          }}
        >
          <option value="">Todos</option>
          {opciones.deportes.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nombre}
            </option>
          ))}
        </FiltroDeLista>
        <FiltroDeLista etiqueta="División-año" valor={divisionAnioId} onCambiar={setDivisionAnioId}>
          <option value="">Todas</option>
          {divisiones.map((d) => (
            <option key={d.id} value={d.id}>
              {d.divisionNombre} {d.anio}
              {opciones.deportes.length > 1 ? ` · ${d.deporteNombre}` : ""}
            </option>
          ))}
        </FiltroDeLista>
        <FiltroDeLista
          etiqueta="Estado"
          valor={estado}
          onCambiar={(valor) => setEstado(valor as EstadoOperativo | "")}
        >
          <option value="">Todos</option>
          <option value="reposo_total">{ETIQUETAS_ESTADO_LESION.reposo_total}</option>
          <option value="diferenciado">{ETIQUETAS_ESTADO_LESION.diferenciado}</option>
        </FiltroDeLista>
      </BarraDeLista>

      {visibles.length === 0 ? (
        <VacioDeLista>
          {lesionados.length === 0 ? "No hay jugadores con lesiones activas." : "Ningún lesionado coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((l) => {
            const principal = [...l.lesiones].sort((a, b) =>
              a.estado === b.estado ? b.fechaInicio.localeCompare(a.fechaInicio) : a.estado === "reposo_total" ? -1 : 1,
            )[0];
            const abierto = accion?.personaId === l.personaId;
            return (
              <li key={l.personaId} className="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
                <div className="relative flex items-center justify-between gap-2">
                  <Link
                    href={`/c/${clubSlug}/lesiones/${l.personaId}`}
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-md outline-none after:absolute after:-inset-3 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                  >
                    <span className="w-full font-medium">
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
                      className="relative z-10"
                      aria-label={`Acciones de ${l.apellido}, ${l.nombre}`}
                      onClick={() => setAccion(abierto ? null : { personaId: l.personaId })}
                    >
                      ⋯
                    </Button>
                  ) : null}
                </div>
                {l.puedeGestionar && abierto ? (
                  <div className="flex flex-col gap-3 border-t border-border pt-3">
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
    </SeccionDePanel>
  );
}
