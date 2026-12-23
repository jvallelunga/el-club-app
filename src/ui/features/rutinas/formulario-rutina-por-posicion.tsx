"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContenidoParaPlan, FilaPlanInput } from "@/dominio/plan-del-dia";
import type { ResultadoConId } from "@/dominio/resultado";
import {
  alcanzarJugadoresPorPosiciones,
  type DivisionParaArmarRutinaPorPosicion,
  type JugadorParaArmarRutinaPorPosicion,
  type PosicionParaArmarRutina,
} from "@/dominio/rutina-por-posicion-de-juego";
import { Casilla } from "@/ui/compartidos/casilla";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import {
  CuerpoPlanCampos,
  filaVacia,
} from "@/ui/features/planes/cuerpo-plan-campos";

export function FormularioRutinaPorPosicion({
  slug,
  divisiones,
  posiciones,
  jugadores,
  contenidos,
  guardar,
}: {
  slug: string;
  divisiones: readonly DivisionParaArmarRutinaPorPosicion[];
  posiciones: readonly PosicionParaArmarRutina[];
  jugadores: readonly JugadorParaArmarRutinaPorPosicion[];
  contenidos: readonly ContenidoParaPlan[];
  guardar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const router = useRouter();
  const [divisionesElegidas, setDivisionesElegidas] = useState<string[]>([]);
  const [posicionesElegidas, setPosicionesElegidas] = useState<string[]>([]);
  const [objetivos, setObjetivos] = useState<string[]>([""]);
  const [filas, setFilas] = useState<FilaPlanInput[]>([filaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const divisionesDetalle = useMemo(
    () => divisiones.filter((d) => divisionesElegidas.includes(d.divisionAnioId)),
    [divisiones, divisionesElegidas],
  );
  const deporteId = divisionesDetalle[0]?.deporteId ?? null;
  const deportesMezclados = new Set(divisionesDetalle.map((d) => d.deporteId)).size > 1;
  const posicionesDelDeporte = useMemo(
    () => (deporteId ? posiciones.filter((p) => p.deporteId === deporteId) : []),
    [posiciones, deporteId],
  );

  const alcance = useMemo(() => {
    if (divisionesDetalle.length === 0 || posicionesElegidas.length === 0 || deportesMezclados) {
      return null;
    }
    return alcanzarJugadoresPorPosiciones({
      divisiones: divisionesDetalle.map((d) => ({
        divisionAnioId: d.divisionAnioId,
        deporteId: d.deporteId,
        nombre: d.nombre,
      })),
      posicionesIds: posicionesElegidas,
      plantel: jugadores,
    });
  }, [divisionesDetalle, posicionesElegidas, jugadores, deportesMezclados]);

  function toggleDivision(id: string) {
    const siguiente = divisionesElegidas.includes(id)
      ? divisionesElegidas.filter((item) => item !== id)
      : [...divisionesElegidas, id];
    const deportes = new Set(
      divisiones
        .filter((d) => siguiente.includes(d.divisionAnioId))
        .map((d) => d.deporteId),
    );
    setDivisionesElegidas(siguiente);
    if (deportes.size !== 1) setPosicionesElegidas([]);
  }

  function togglePosicion(id: string) {
    setPosicionesElegidas((actual) =>
      actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id],
    );
  }

  function enviar(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.push(`/c/${slug}/entrenamiento/rutinas/${resultado.id}`);
      router.refresh();
    });
  }

  return (
    <form id="formulario-rutina-posicion" action={enviar} className="flex w-full flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Divisiones</legend>
        <p className="text-sm text-muted-foreground">
          La rutina puede abarcar varias divisiones del mismo deporte, como M17 y
          M19 juntas. Las posiciones de juego son de ese deporte.
        </p>
        {divisionesElegidas.map((id) => (
          <input key={id} type="hidden" name="divisionAnioId" value={id} />
        ))}
        {divisiones.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay divisiones del año en curso que puedas gestionar.
          </p>
        ) : (
          divisiones.map((division) => (
            <div key={division.divisionAnioId} className="rounded-md border border-border px-3 py-2">
              <label className="flex items-center gap-2 text-sm">
                <Casilla
                  checked={divisionesElegidas.includes(division.divisionAnioId)}
                  onChange={() => toggleDivision(division.divisionAnioId)}
                />
                {division.nombre}
                <span className="text-muted-foreground">{division.deporteNombre}</span>
              </label>
            </div>
          ))
        )}
        {deportesMezclados ? (
          <p className="text-sm text-destructive" role="status">
            Las divisiones de la rutina tienen que ser del mismo deporte.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Posiciones de juego</legend>
        <p className="text-sm text-muted-foreground">
          Elegí una posición de juego o varias, en este momento. No se usan
          grupos de posiciones.
        </p>
        {posicionesElegidas.map((id) => (
          <input key={id} type="hidden" name="posicionId" value={id} />
        ))}
        {!deporteId ? (
          <p className="text-sm text-muted-foreground">Elegí al menos una división.</p>
        ) : posicionesDelDeporte.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ese deporte todavía no tiene posiciones de juego.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {posicionesDelDeporte.map((posicion) => (
              <div key={posicion.id} className="rounded-md border border-border px-3 py-2">
                <label className="flex items-center gap-2 text-sm">
                  <Casilla
                    checked={posicionesElegidas.includes(posicion.id)}
                    onChange={() => togglePosicion(posicion.id)}
                  />
                  {posicion.nombre}
                </label>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg uppercase">A quiénes les llega</h2>
        {!alcance ? (
          <p className="text-sm text-muted-foreground">
            Cuando elijas divisiones y posiciones de juego, vas a ver a qué
            jugadores del plantel actual les llega.
          </p>
        ) : !alcance.ok ? (
          <p className="text-sm text-destructive" role="status">
            {alcance.error}
          </p>
        ) : (
          <ul className="flex flex-col gap-1 rounded-md border border-border bg-card px-3 py-2 text-sm">
            {alcance.jugadores.map((jugador) => (
              <li key={`${jugador.personaId}:${jugador.divisionAnioId}`}>
                {jugador.nombre}
                <span className="text-muted-foreground"> · {jugador.divisionNombre}</span>
                <span className="text-muted-foreground">
                  {" "}
                  ·{" "}
                  {jugador.posicionesQueCorresponden
                    .map(
                      (id) =>
                        posicionesDelDeporte.find((p) => p.id === id)?.nombre ??
                        "Posición de juego",
                    )
                    .join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CuerpoPlanCampos
        objetivos={objetivos}
        filas={filas}
        contenidos={contenidos}
        onObjetivos={setObjetivos}
        onFilas={setFilas}
        etiquetaObjetivos="Objetivos"
      />

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <BotoneraDeFormulario
        formId="formulario-rutina-posicion"
        cancelarHref={`/c/${slug}/entrenamiento/rutinas`}
        etiqueta="Guardar rutina"
        pendiente={pendiente}
      />
    </form>
  );
}
